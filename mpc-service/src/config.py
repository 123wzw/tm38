from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    simulation_mode: bool = True
    opc_gateway_url: str = "http://localhost:8000"
    mpc_host: str = "0.0.0.0"
    mpc_port: int = 8004
    prediction_horizon: int = 10
    sampling_time: float = 1.0
    optimizer: str = "ipopt"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
