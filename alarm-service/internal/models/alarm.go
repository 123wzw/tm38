package models

import (
	"time"
)

type AlarmSeverity string

const (
	SeverityWarning  AlarmSeverity = "warning"
	SeverityLow      AlarmSeverity = "low"
	SeverityMedium   AlarmSeverity = "medium"
	SeverityHigh     AlarmSeverity = "high"
	SeverityCritical AlarmSeverity = "critical"
)

type AlarmStatus string

const (
	StatusActive    AlarmStatus = "active"
	StatusAck       AlarmStatus = "acknowledged"
	StatusCleared   AlarmStatus = "cleared"
)

type AlarmRule struct {
	ID               uint         `gorm:"primaryKey" json:"id"`
	Name             string       `gorm:"size:100;not null" json:"name"`
	Description      string       `gorm:"size:500" json:"description"`
	Expression       string       `gorm:"size:1000;not null" json:"expression"`
	Severity         AlarmSeverity `gorm:"size:20;not null" json:"severity"`
	Enabled          bool         `gorm:"default:true" json:"enabled"`
	Tag              string       `gorm:"size:100;not null" json:"tag"`
	Operator         string       `gorm:"size:10;not null" json:"operator"`
	Threshold        float64      `gorm:"not null" json:"threshold"`
	Tag2             string       `gorm:"size:100" json:"tag2,omitempty"`
	Operator2        string       `gorm:"size:10" json:"operator2,omitempty"`
	Threshold2       float64      `json:"threshold2,omitempty"`
	LogicOp          string       `gorm:"size:5" json:"logic_op,omitempty"`
	DurationMs       int64        `gorm:"default:0" json:"duration_ms"`
	TrendType        string       `gorm:"size:20;default:''" json:"trend_type"`
	TrendWindowMs    int64        `gorm:"default:0" json:"trend_window_ms"`
	TrendMinPoints   int          `gorm:"default:3" json:"trend_min_points"`
	DebounceMs       int64        `gorm:"default:0" json:"debounce_ms"`
	FlapCount        int          `gorm:"default:0" json:"flap_count"`
	FlapWindowMs     int64        `gorm:"default:0" json:"flap_window_ms"`
	CreatedAt        time.Time    `json:"created_at"`
	UpdatedAt        time.Time    `json:"updated_at"`
}

type Alarm struct {
	ID          uint        `gorm:"primaryKey" json:"id"`
	RuleID      uint        `gorm:"not null;index" json:"rule_id"`
	RuleName    string      `gorm:"size:100;not null" json:"rule_name"`
	Severity    AlarmSeverity `gorm:"size:20;not null;index" json:"severity"`
	Status      AlarmStatus `gorm:"size:20;not null;index" json:"status"`
	Message     string      `gorm:"size:500;not null" json:"message"`
	Tag         string      `gorm:"size:100;not null" json:"tag"`
	Value       float64     `gorm:"not null" json:"value"`
	Threshold   float64     `gorm:"not null" json:"threshold"`
	DeviceID    string      `gorm:"size:100;index" json:"device_id"`
	AckBy       string      `gorm:"size:100" json:"ack_by,omitempty"`
	AckAt       *time.Time  `json:"ack_at,omitempty"`
	AckNote     string      `gorm:"size:500" json:"ack_note,omitempty"`
	ClearedAt   *time.Time  `json:"cleared_at,omitempty"`
	ClearedBy   string      `gorm:"size:100" json:"cleared_by,omitempty"`
	CreatedAt   time.Time   `json:"created_at"`
	UpdatedAt   time.Time   `json:"updated_at"`
}

type AlarmHistory struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	AlarmID   uint      `gorm:"not null;index" json:"alarm_id"`
	Action    string    `gorm:"size:50;not null" json:"action"`
	User      string    `gorm:"size:100" json:"user,omitempty"`
	Note      string    `gorm:"size:500" json:"note,omitempty"`
	OldStatus AlarmStatus `gorm:"size:20" json:"old_status,omitempty"`
	NewStatus AlarmStatus `gorm:"size:20" json:"new_status,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}
