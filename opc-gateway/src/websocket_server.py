import asyncio
import json
import websockets
from typing import Set
from .opc_client import opc_client
from .config import settings

connected_clients: Set[websockets.WebSocketServerProtocol] = set()


async def broadcast_data(data):
    if connected_clients:
        message = json.dumps({
            "type": "data_update",
            "data": data
        })
        await asyncio.gather(
            *[client.send(message) for client in connected_clients],
            return_exceptions=True
        )


async def handle_client(websocket):
    print(f"New WebSocket connection from {websocket.remote_address}")
    connected_clients.add(websocket)

    try:
        initial_data = await opc_client.read_all_values()
        await websocket.send(json.dumps({
            "type": "initial_data",
            "data": initial_data
        }))

        async for message in websocket:
            try:
                data = json.loads(message)
                msg_type = data.get("type")

                if msg_type == "ping":
                    await websocket.send(json.dumps({"type": "pong"}))
                elif msg_type == "write":
                    tag = data.get("tag")
                    value = data.get("value")
                    success = await opc_client.write_value(tag, value)
                    await websocket.send(json.dumps({
                        "type": "write_response",
                        "tag": tag,
                        "success": success
                    }))
                elif msg_type == "read":
                    tag = data.get("tag")
                    result = await opc_client.read_value(tag)
                    await websocket.send(json.dumps({
                        "type": "read_response",
                        "data": result
                    }))

            except json.JSONDecodeError:
                print("Invalid JSON received")

    except websockets.exceptions.ConnectionClosed:
        print(f"WebSocket connection closed: {websocket.remote_address}")
    finally:
        connected_clients.remove(websocket)


async def data_broadcast_callback(data):
    await broadcast_data(data)


async def start_websocket_server():
    opc_client.register_callback(data_broadcast_callback)

    async with websockets.serve(handle_client, settings.gateway_host, settings.ws_port):
        print(f"WebSocket server started on port {settings.ws_port}")
        await asyncio.Future()
