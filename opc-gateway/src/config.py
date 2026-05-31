import os
from dotenv import load_dotenv
from pydantic_settings import BaseSettings

load_dotenv()


class Settings(BaseSettings):
    opc_server_url: str = os.getenv("OPC_SERVER_URL", "opc.tcp://localhost:4840")
    opc_username: str = os.getenv("OPC_USERNAME", "admin")
    opc_password: str = os.getenv("OPC_PASSWORD", "password")
    gateway_host: str = os.getenv("GATEWAY_HOST", "0.0.0.0")
    gateway_port: int = int(os.getenv("GATEWAY_PORT", "8001"))
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    postgres_url: str = os.getenv("POSTGRES_URL", "postgresql://admin:password@localhost:5432/scada")
    ws_port: int = int(os.getenv("WS_PORT", "8765"))
    simulation_mode: bool = os.getenv("SIMULATION_MODE", "true").lower() == "true"

    class Config:
        env_file = ".env"


settings = Settings()
