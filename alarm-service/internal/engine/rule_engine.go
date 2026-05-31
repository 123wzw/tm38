package engine

import (
	"encoding/json"
	"log"
	"math"
	"strings"
	"sync"
	"time"

	"alarm-service/internal/database"
	"alarm-service/internal/models"
)

type TagValue struct {
	Tag       string  `json:"tag"`
	Value     float64 `json:"value"`
	DeviceID  string  `json:"device_id"`
	Unit      string  `json:"unit"`
	Timestamp int64   `json:"timestamp"`
}

type HistoryPoint struct {
	Timestamp int64
	Value     float64
}

type RuleState struct {
	conditionMet      bool
	conditionMetSince int64
	lastTriggered     int64
	lastCleared       int64
	flapTimestamps    []int64
	flapSuppressed    bool
	flapSuppressedUntil int64
}

type RuleEngine struct {
	tagValues    map[string]TagValue
	tagHistory   map[string][]HistoryPoint
	tagMutex     sync.RWMutex
	alarmMutex   sync.Mutex
	activeAlarms map[string]uint
	ruleStates   map[string]*RuleState
	historyMaxLen int
}

var Engine = &RuleEngine{
	tagValues:     make(map[string]TagValue),
	tagHistory:    make(map[string][]HistoryPoint),
	activeAlarms:  make(map[string]uint),
	ruleStates:    make(map[string]*RuleState),
	historyMaxLen: 600,
}

func (e *RuleEngine) UpdateValues(values []TagValue) {
	e.tagMutex.Lock()
	defer e.tagMutex.Unlock()

	now := time.Now().UnixMilli()
	for _, v := range values {
		e.tagValues[v.Tag] = v
		e.tagHistory[v.Tag] = append(e.tagHistory[v.Tag], HistoryPoint{
			Timestamp: v.Timestamp,
			Value:     v.Value,
		})
		if len(e.tagHistory[v.Tag]) > e.historyMaxLen {
			e.tagHistory[v.Tag] = e.tagHistory[v.Tag][len(e.tagHistory[v.Tag])-e.historyMaxLen:]
		}
	}
	_ = now
}

func (e *RuleEngine) EvaluateRules() {
	e.tagMutex.RLock()
	defer e.tagMutex.RUnlock()

	var rules []models.AlarmRule
	database.DB.Where("enabled = ?", true).Find(&rules)

	for _, rule := range rules {
		e.evaluateRule(rule)
	}
}

func (e *RuleEngine) evaluateRule(rule models.AlarmRule) {
	val1, ok1 := e.tagValues[rule.Tag]
	if !ok1 {
		return
	}

	alarmKey := e.getAlarmKey(rule)
	state := e.getOrCreateRuleState(alarmKey)
	now := time.Now().UnixMilli()

	cond1 := evaluateCondition(val1.Value, rule.Operator, rule.Threshold)

	var cond2 = true
	if rule.Tag2 != "" {
		val2, ok2 := e.tagValues[rule.Tag2]
		if !ok2 {
			return
		}
		cond2 = evaluateCondition(val2.Value, rule.Operator2, rule.Threshold2)
	}

	result := false
	if rule.LogicOp == "AND" {
		result = cond1 && cond2
	} else if rule.LogicOp == "OR" {
		result = cond1 || cond2
	} else {
		result = cond1
	}

	if result && rule.DurationMs > 0 {
		if !state.conditionMet {
			state.conditionMet = true
			state.conditionMetSince = now
			return
		}
		if now-state.conditionMetSince < rule.DurationMs {
			return
		}
	} else if !result {
		state.conditionMet = false
		state.conditionMetSince = 0
	}

	if result && rule.TrendType != "" && rule.TrendWindowMs > 0 {
		trendOK := e.evaluateTrend(rule.Tag, rule.TrendType, rule.TrendWindowMs, rule.TrendMinPoints)
		if !trendOK {
			return
		}
	}

	if result && rule.DebounceMs > 0 {
		if now-state.lastTriggered < rule.DebounceMs {
			return
		}
	}

	if rule.FlapCount > 0 && rule.FlapWindowMs > 0 {
		if e.checkFlapSuppression(alarmKey, state, rule, now) {
			if !state.flapSuppressed {
				log.Printf("ALARM FLAP SUPPRESSION: %s - Too many state changes, suppressing for %dms",
					rule.Name, rule.FlapWindowMs)
			}
			state.flapSuppressed = true
			state.flapSuppressedUntil = now + rule.FlapWindowMs
			return
		}
		if state.flapSuppressed && now < state.flapSuppressedUntil {
			return
		}
		state.flapSuppressed = false
	}

	if result {
		e.triggerAlarm(rule, val1, alarmKey, now)
	} else {
		e.clearAlarm(rule, alarmKey, now)
	}
}

func (e *RuleEngine) evaluateTrend(tag, trendType string, windowMs int64, minPoints int) bool {
	history := e.tagHistory[tag]
	if len(history) < minPoints {
		return false
	}

	now := time.Now().UnixMilli()
	threshold := now - windowMs

	var windowPoints []HistoryPoint
	for i := len(history) - 1; i >= 0; i-- {
		if history[i].Timestamp >= threshold {
			windowPoints = append([]HistoryPoint{history[i]}, windowPoints...)
		} else {
			break
		}
	}

	if len(windowPoints) < minPoints {
		return false
	}

	switch trendType {
	case "rising":
		return e.isRising(windowPoints)
	case "falling":
		return e.isFalling(windowPoints)
	case "rising_strict":
		return e.isRisingStrict(windowPoints)
	case "falling_strict":
		return e.isFallingStrict(windowPoints)
	case "avg_rising":
		return e.isAverageRising(windowPoints)
	case "avg_falling":
		return e.isAverageFalling(windowPoints)
	default:
		return true
	}
}

func (e *RuleEngine) isRising(points []HistoryPoint) bool {
	if len(points) < 2 {
		return false
	}
	risingCount := 0
	for i := 1; i < len(points); i++ {
		if points[i].Value >= points[i-1].Value {
			risingCount++
		}
	}
	return risingCount >= len(points)*2/3
}

func (e *RuleEngine) isRisingStrict(points []HistoryPoint) bool {
	if len(points) < 2 {
		return false
	}
	for i := 1; i < len(points); i++ {
		if points[i].Value <= points[i-1].Value {
			return false
		}
	}
	return true
}

func (e *RuleEngine) isFalling(points []HistoryPoint) bool {
	if len(points) < 2 {
		return false
	}
	fallingCount := 0
	for i := 1; i < len(points); i++ {
		if points[i].Value <= points[i-1].Value {
			fallingCount++
		}
	}
	return fallingCount >= len(points)*2/3
}

func (e *RuleEngine) isFallingStrict(points []HistoryPoint) bool {
	if len(points) < 2 {
		return false
	}
	for i := 1; i < len(points); i++ {
		if points[i].Value >= points[i-1].Value {
			return false
		}
	}
	return true
}

func (e *RuleEngine) isAverageRising(points []HistoryPoint) bool {
	if len(points) < 4 {
		return false
	}
	mid := len(points) / 2
	firstHalf := points[:mid]
	secondHalf := points[mid:]

	firstAvg := e.average(firstHalf)
	secondAvg := e.average(secondHalf)

	return secondAvg > firstAvg
}

func (e *RuleEngine) isAverageFalling(points []HistoryPoint) bool {
	if len(points) < 4 {
		return false
	}
	mid := len(points) / 2
	firstHalf := points[:mid]
	secondHalf := points[mid:]

	firstAvg := e.average(firstHalf)
	secondAvg := e.average(secondHalf)

	return secondAvg < firstAvg
}

func (e *RuleEngine) average(points []HistoryPoint) float64 {
	if len(points) == 0 {
		return 0
	}
	sum := 0.0
	for _, p := range points {
		sum += p.Value
	}
	return sum / float64(len(points))
}

func (e *RuleEngine) checkFlapSuppression(alarmKey string, state *RuleState, rule models.AlarmRule, now int64) bool {
	threshold := now - rule.FlapWindowMs

	validTimestamps := make([]int64, 0)
	for _, ts := range state.flapTimestamps {
		if ts >= threshold {
			validTimestamps = append(validTimestamps, ts)
		}
	}
	state.flapTimestamps = validTimestamps

	return len(state.flapTimestamps) >= rule.FlapCount
}

func (e *RuleEngine) getOrCreateRuleState(alarmKey string) *RuleState {
	e.alarmMutex.Lock()
	defer e.alarmMutex.Unlock()

	state, exists := e.ruleStates[alarmKey]
	if !exists {
		state = &RuleState{
			flapTimestamps: make([]int64, 0),
		}
		e.ruleStates[alarmKey] = state
	}
	return state
}

func evaluateCondition(value float64, operator string, threshold float64) bool {
	switch operator {
	case ">":
		return value > threshold
	case ">=":
		return value >= threshold
	case "<":
		return value < threshold
	case "<=":
		return value <= threshold
	case "==":
		return math.Abs(value-threshold) < 0.0001
	case "!=":
		return math.Abs(value-threshold) >= 0.0001
	default:
		return false
	}
}

func (e *RuleEngine) getAlarmKey(rule models.AlarmRule) string {
	return strings.ReplaceAll(rule.Expression, " ", "_")
}

func (e *RuleEngine) triggerAlarm(rule models.AlarmRule, val TagValue, alarmKey string, now int64) {
	e.alarmMutex.Lock()
	defer e.alarmMutex.Unlock()

	if _, exists := e.activeAlarms[alarmKey]; exists {
		return
	}

	state := e.ruleStates[alarmKey]
	if state != nil {
		state.flapTimestamps = append(state.flapTimestamps, now)
		state.lastTriggered = now
	}

	alarm := models.Alarm{
		RuleID:     rule.ID,
		RuleName:   rule.Name,
		Severity:   rule.Severity,
		Status:     models.StatusActive,
		Message:    rule.Description,
		Tag:        rule.Tag,
		Value:      val.Value,
		Threshold:  rule.Threshold,
		DeviceID:   val.DeviceID,
		CreatedAt:  time.Now(),
		UpdatedAt:  time.Now(),
	}

	result := database.DB.Create(&alarm)
	if result.Error != nil {
		log.Printf("Error creating alarm: %v", result.Error)
		return
	}

	e.activeAlarms[alarmKey] = alarm.ID

	history := models.AlarmHistory{
		AlarmID:   alarm.ID,
		Action:    "triggered",
		NewStatus: models.StatusActive,
		CreatedAt: time.Now(),
	}
	database.DB.Create(&history)

	log.Printf("ALARM TRIGGERED: %s - %s (value: %.2f, threshold: %.2f, duration: %dms, trend: %s)",
		rule.Severity, rule.Name, val.Value, rule.Threshold, rule.DurationMs, rule.TrendType)
}

func (e *RuleEngine) clearAlarm(rule models.AlarmRule, alarmKey string, now int64) {
	e.alarmMutex.Lock()
	defer e.alarmMutex.Unlock()

	alarmID, exists := e.activeAlarms[alarmKey]
	if !exists {
		return
	}

	state := e.ruleStates[alarmKey]
	if state != nil {
		state.flapTimestamps = append(state.flapTimestamps, now)
		state.lastCleared = now
	}

	clearTime := time.Now()
	database.DB.Model(&models.Alarm{}).
		Where("id = ?", alarmID).
		Updates(map[string]interface{}{
			"status":      models.StatusCleared,
			"cleared_at":  clearTime,
			"cleared_by":  "system",
			"updated_at":  clearTime,
		})

	history := models.AlarmHistory{
		AlarmID:   alarmID,
		Action:    "cleared",
		OldStatus: models.StatusActive,
		NewStatus: models.StatusCleared,
		CreatedAt: clearTime,
	}
	database.DB.Create(&history)

	delete(e.activeAlarms, alarmKey)
	log.Printf("ALARM CLEARED: %s", rule.Name)
}

func (e *RuleEngine) AcknowledgeAlarm(alarmID uint, user, note string) error {
	e.alarmMutex.Lock()
	defer e.alarmMutex.Unlock()

	now := time.Now()
	var alarm models.Alarm
	if err := database.DB.First(&alarm, alarmID).Error; err != nil {
		return err
	}

	oldStatus := alarm.Status
	result := database.DB.Model(&alarm).Updates(map[string]interface{}{
		"status":     models.StatusAck,
		"ack_by":     user,
		"ack_at":     now,
		"ack_note":   note,
		"updated_at": now,
	})

	if result.Error != nil {
		return result.Error
	}

	history := models.AlarmHistory{
		AlarmID:   alarmID,
		Action:    "acknowledged",
		User:      user,
		Note:      note,
		OldStatus: oldStatus,
		NewStatus: models.StatusAck,
		CreatedAt: now,
	}
	database.DB.Create(&history)

	return nil
}

func (e *RuleEngine) ProcessWebSocketMessage(message []byte) {
	var msg struct {
		Type string            `json:"type"`
		Data []json.RawMessage `json:"data"`
	}

	if err := json.Unmarshal(message, &msg); err != nil {
		return
	}

	if msg.Type != "data_update" && msg.Type != "initial_data" {
		return
	}

	var values []TagValue
	for _, raw := range msg.Data {
		var v TagValue
		if err := json.Unmarshal(raw, &v); err == nil {
			values = append(values, v)
		}
	}

	if len(values) > 0 {
		e.UpdateValues(values)
		e.EvaluateRules()
	}
}

func (e *RuleEngine) GetEngineStats() map[string]interface{} {
	e.tagMutex.RLock()
	defer e.tagMutex.RUnlock()
	e.alarmMutex.Lock()
	defer e.alarmMutex.Unlock()

	histStats := make(map[string]int)
	for tag, hist := range e.tagHistory {
		histStats[tag] = len(hist)
	}

	return map[string]interface{}{
		"tracked_tags":      len(e.tagValues),
		"active_alarms":     len(e.activeAlarms),
		"rule_states":       len(e.ruleStates),
		"history_sizes":     histStats,
	}
}
