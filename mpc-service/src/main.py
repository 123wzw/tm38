from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .api import router
from .mpc_controller import mpc_controller


@asynccontextmanager
async def lifespan(app: FastAPI):
    print(f"MPC Service starting on port {settings.mpc_port}")
    print(f"Prediction horizon: {settings.prediction_horizon}")
    print(f"Sampling time: {settings.sampling_time}s")
    print(f"Optimizer: {settings.optimizer}")
    yield
    print("MPC Service shutting down")


app = FastAPI(
    title="SCADA MPC Service",
    description="Model Predictive Control service for industrial SCADA system",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "src.main:app",
        host=settings.mpc_host,
        port=settings.mpc_port,
        reload=True,
    )
