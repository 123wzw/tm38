package api

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"alarm-service/internal/database"
	"alarm-service/internal/engine"
	"alarm-service/internal/models"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

var wsClients = make(map[*websocket.Conn]bool)

func SetupRoutes(r *gin.Engine) {
	api := r.Group("/api/v1")
	{
		api.GET("/health", HealthCheck)

		alarms := api.Group("/alarms")
		{
			alarms.GET("", GetAlarms)
			alarms.GET("/:id", GetAlarm)
			alarms.POST("/:id/acknowledge", AcknowledgeAlarm)
			alarms.GET("/active", GetActiveAlarms)
			alarms.GET("/history/:id", GetAlarmHistory)
		}

		rules := api.Group("/rules")
		{
			rules.GET("", GetRules)
			rules.GET("/:id", GetRule)
			rules.POST("", CreateRule)
			rules.PUT("/:id", UpdateRule)
			rules.DELETE("/:id", DeleteRule)
			rules.POST("/:id/toggle", ToggleRule)
		}

		api.GET("/ws", WebSocketHandler)

		stats := api.Group("/stats")
		{
			stats.GET("/engine", GetEngineStats)
		}
	}
}

func HealthCheck(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"status": "ok", "service": "alarm"})
}

func GetAlarms(c *gin.Context) {
	status := c.Query("status")
	severity := c.Query("severity")
	limit := c.DefaultQuery("limit", "100")
	offset := c.DefaultQuery("offset", "0")

	query := database.DB.Model(&models.Alarm{}).Order("created_at DESC")

	if status != "" {
		query = query.Where("status = ?", status)
	}
	if severity != "" {
		query = query.Where("severity = ?", severity)
	}

	var total int64
	query.Count(&total)

	var alarms []models.Alarm
	query.Limit(parseInt(limit)).Offset(parseInt(offset)).Find(&alarms)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    alarms,
		"total":   total,
	})
}

func GetAlarm(c *gin.Context) {
	id := c.Param("id")
	var alarm models.Alarm
	if err := database.DB.First(&alarm, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "error": "Alarm not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": alarm})
}

func AcknowledgeAlarm(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		User string `json:"user" binding:"required"`
		Note string `json:"note"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "error": err.Error()})
		return
	}

	alarmID, _ := strconv.ParseUint(id, 10, 32)
	err := engine.Engine.AcknowledgeAlarm(uint(alarmID), req.User, req.Note)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "error": err.Error()})
		return
	}

	broadcastUpdate()

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Alarm acknowledged"})
}

func GetActiveAlarms(c *gin.Context) {
	var alarms []models.Alarm
	database.DB.Where("status IN ?", []string{"active", "acknowledged"}).
		Order("severity DESC, created_at DESC").
		Find(&alarms)

	counts := make(map[string]int64)
	database.DB.Model(&models.Alarm{}).Where("status = ?", "active").Count(&counts["active"])
	database.DB.Model(&models.Alarm{}).Where("status = ?", "acknowledged").Count(&counts["acknowledged"])
	database.DB.Model(&models.Alarm{}).Where("severity = ? AND status = ?", "critical", "active").Count(&counts["critical"])
	database.DB.Model(&models.Alarm{}).Where("severity = ? AND status = ?", "high", "active").Count(&counts["high"])

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    alarms,
		"counts":  counts,
	})
}

func GetAlarmHistory(c *gin.Context) {
	id := c.Param("id")
	var history []models.AlarmHistory
	database.DB.Where("alarm_id = ?", id).Order("created_at DESC").Find(&history)
	c.JSON(http.StatusOK, gin.H{"success": true, "data": history})
}

func GetRules(c *gin.Context) {
	var rules []models.AlarmRule
	database.DB.Order("created_at DESC").Find(&rules)
	c.JSON(http.StatusOK, gin.H{"success": true, "data": rules})
}

func GetRule(c *gin.Context) {
	id := c.Param("id")
	var rule models.AlarmRule
	if err := database.DB.First(&rule, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "error": "Rule not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": rule})
}

func CreateRule(c *gin.Context) {
	var rule models.AlarmRule
	if err := c.ShouldBindJSON(&rule); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "error": err.Error()})
		return
	}
	rule.CreatedAt = time.Now()
	rule.UpdatedAt = time.Now()
	database.DB.Create(&rule)
	c.JSON(http.StatusCreated, gin.H{"success": true, "data": rule})
}

func UpdateRule(c *gin.Context) {
	id := c.Param("id")
	var rule models.AlarmRule
	if err := database.DB.First(&rule, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "error": "Rule not found"})
		return
	}

	if err := c.ShouldBindJSON(&rule); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "error": err.Error()})
		return
	}
	rule.UpdatedAt = time.Now()
	database.DB.Save(&rule)
	c.JSON(http.StatusOK, gin.H{"success": true, "data": rule})
}

func DeleteRule(c *gin.Context) {
	id := c.Param("id")
	result := database.DB.Delete(&models.AlarmRule{}, id)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "error": result.Error.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true})
}

func ToggleRule(c *gin.Context) {
	id := c.Param("id")
	var rule models.AlarmRule
	if err := database.DB.First(&rule, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "error": "Rule not found"})
		return
	}
	rule.Enabled = !rule.Enabled
	rule.UpdatedAt = time.Now()
	database.DB.Save(&rule)
	c.JSON(http.StatusOK, gin.H{"success": true, "data": rule})
}

func WebSocketHandler(c *gin.Context) {
	ws, err := upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}
	defer ws.Close()

	wsClients[ws] = true
	defer delete(wsClients, ws)

	for {
		_, _, err := ws.ReadMessage()
		if err != nil {
			break
		}
	}
}

func broadcastUpdate() {
	var alarms []models.Alarm
	database.DB.Where("status IN ?", []string{"active", "acknowledged"}).
		Order("severity DESC, created_at DESC").
		Find(&alarms)

	msg := gin.H{
		"type": "alarms_update",
		"data": alarms,
	}

	for client := range wsClients {
		err := client.WriteJSON(msg)
		if err != nil {
			client.Close()
			delete(wsClients, client)
		}
	}
}

func BroadcastAlarmUpdate() {
	broadcastUpdate()
}

func parseInt(s string) int {
	i, _ := strconv.Atoi(s)
	return i
}

func GetEngineStats(c *gin.Context) {
	stats := engine.Engine.GetEngineStats()
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    stats,
	})
}
