package main

import (
	"log"
	"os"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"alarm-service/internal/api"
	"alarm-service/internal/database"
	"alarm-service/internal/wsclient"
)

func main() {
	err := godotenv.Load()
	if err != nil {
		log.Println("Warning: No .env file found")
	}

	database.InitDB()

	go wsclient.StartOPCWebSocketClient()

	r := gin.Default()

	r.Use(func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	})

	api.SetupRoutes(r)

	port := os.Getenv("ALARM_SERVICE_PORT")
	if port == "" {
		port = "8003"
	}

	log.Printf("Alarm Service starting on port %s", port)
	log.Fatal(r.Run(":" + port))
}
