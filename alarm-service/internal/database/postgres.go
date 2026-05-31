package database

import (
	"fmt"
	"log"
	"os"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"alarm-service/internal/models"
)

var DB *gorm.DB

func InitDB() {
	host := os.Getenv("POSTGRES_HOST")
	port := os.Getenv("POSTGRES_PORT")
	user := os.Getenv("POSTGRES_USER")
	password := os.Getenv("POSTGRES_PASSWORD")
	dbname := os.Getenv("POSTGRES_DB")

	dsn := fmt.Sprintf("host=%s port=%s user=%s password=%s dbname=%s sslmode=disable",
		host, port, user, password, dbname)

	var err error
	DB, err = gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}

	err = DB.AutoMigrate(&models.AlarmRule{}, &models.Alarm{}, &models.AlarmHistory{})
	if err != nil {
		log.Fatalf("Failed to migrate database: %v", err)
	}

	seedDefaultRules()

	log.Println("Database connected and migrated successfully")
}

func seedDefaultRules() {
	var count int64
	DB.Model(&models.AlarmRule{}).Count(&count)
	if count > 0 {
		return
	}

	rules := []models.AlarmRule{
		{
			Name:        "反应釜高温告警",
			Description: "反应釜温度超过150°C",
			Expression:  "reactor1.temperature > 150",
			Severity:    models.SeverityHigh,
			Enabled:     true,
			Tag:         "reactor1.temperature",
			Operator:    ">",
			Threshold:   150.0,
		},
		{
			Name:        "反应釜高压告警",
			Description: "反应釜压力超过2MPa",
			Expression:  "reactor1.pressure > 2",
			Severity:    models.SeverityHigh,
			Enabled:     true,
			Tag:         "reactor1.pressure",
			Operator:    ">",
			Threshold:   2.0,
		},
		{
			Name:        "反应釜高温高压联动告警",
			Description: "温度>150°C 且 压力>2MPa，持续3秒触发",
			Expression:  "reactor1.temperature > 150 AND reactor1.pressure > 2",
			Severity:    models.SeverityCritical,
			Enabled:     true,
			Tag:         "reactor1.temperature",
			Operator:    ">",
			Threshold:   150.0,
			Tag2:        "reactor1.pressure",
			Operator2:   ">",
			Threshold2:  2.0,
			LogicOp:     "AND",
			DurationMs:  3000,
			FlapCount:   5,
			FlapWindowMs: 60000,
		},
		{
			Name:        "液位过高告警",
			Description: "反应釜液位超过90%，持续5秒触发",
			Expression:  "reactor1.level > 90",
			Severity:    models.SeverityMedium,
			Enabled:     true,
			Tag:         "reactor1.level",
			Operator:    ">",
			Threshold:   90.0,
			DurationMs:  5000,
			DebounceMs:  10000,
		},
		{
			Name:        "液位过低告警",
			Description: "反应釜液位低于10%，持续5秒触发",
			Expression:  "reactor1.level < 10",
			Severity:    models.SeverityMedium,
			Enabled:     true,
			Tag:         "reactor1.level",
			Operator:    "<",
			Threshold:   10.0,
			DurationMs:  5000,
			DebounceMs:  10000,
		},
		{
			Name:        "泵功率异常",
			Description: "泵功率超过10kW",
			Expression:  "pump.power > 10",
			Severity:    models.SeverityWarning,
			Enabled:     true,
			Tag:         "pump.power",
			Operator:    ">",
			Threshold:   10.0,
		},
		{
			Name:        "换热器出口温度过高",
			Description: "换热器出口温度超过120°C",
			Expression:  "heat_exchanger.outlet_temp > 120",
			Severity:    models.SeverityWarning,
			Enabled:     true,
			Tag:         "heat_exchanger.outlet_temp",
			Operator:    ">",
			Threshold:   120.0,
		},
		{
			Name:        "温度持续上升告警",
			Description: "反应釜温度在过去5分钟内持续上升",
			Expression:  "reactor1.temperature trend rising 5min",
			Severity:    models.SeverityHigh,
			Enabled:     true,
			Tag:         "reactor1.temperature",
			Operator:    ">",
			Threshold:   80.0,
			TrendType:   "rising",
			TrendWindowMs: 300000,
			TrendMinPoints: 10,
			DebounceMs:  30000,
			FlapCount:   3,
			FlapWindowMs: 300000,
		},
	}

	for _, rule := range rules {
		DB.Create(&rule)
	}

	log.Println("Default alarm rules seeded with enhanced features")
}
