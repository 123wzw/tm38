package wsclient

import (
	"log"
	"net/url"
	"os"
	"time"

	"github.com/gorilla/websocket"
	"alarm-service/internal/engine"
)

func StartOPCWebSocketClient() {
	wsURL := os.Getenv("OPC_GATEWAY_WS")
	if wsURL == "" {
		wsURL = "ws://localhost:8765"
	}

	u, err := url.Parse(wsURL)
	if err != nil {
		log.Printf("Invalid WebSocket URL: %v", err)
		return
	}

	for {
		log.Printf("Connecting to OPC Gateway WebSocket: %s", u.String())
		c, _, err := websocket.DefaultDialer.Dial(u.String(), nil)
		if err != nil {
			log.Printf("WebSocket dial error: %v, retrying in 5s...", err)
			time.Sleep(5 * time.Second)
			continue
		}

		log.Println("Connected to OPC Gateway WebSocket")

		go func() {
			time.Sleep(2 * time.Second)
			c.WriteMessage(websocket.TextMessage, []byte(`{"type":"ping"}`))
		}()

		for {
			_, message, err := c.ReadMessage()
			if err != nil {
				log.Printf("WebSocket read error: %v", err)
				break
			}
			engine.Engine.ProcessWebSocketMessage(message)
		}

		c.Close()
		log.Println("Disconnected from OPC Gateway, reconnecting in 5s...")
		time.Sleep(5 * time.Second)
	}
}
