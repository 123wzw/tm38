import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .node_mapping import initialize_node_mappings
from .opc_client import opc_client
from .api import router as opc_router
from .websocket_server import start_websocket_server


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_node_mappings()

    await opc_client.connect()

    ws_task = asyncio.create_task(start_websocket_server())

    yield

    ws_task.cancel()
    await opc_client.disconnect()


app = FastAPI(
    title="OPC UA Gateway API",
    description="SCADA System OPC UA Gateway - Converts OPC UA to REST/WebSocket",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(opc_router)


@app.get("/")
async def root():
    return {
        "name": "OPC UA Gateway",
        "version": "1.0.0",
        "status": "running",
        "simulation_mode": settings.simulation_mode,
        "ws_endpoint": f"ws://{settings.gateway_host}:{settings.ws_port}"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "src.main:app",
        host=settings.gateway_host,
        port=settings.gateway_port,
        reload=True
    )
