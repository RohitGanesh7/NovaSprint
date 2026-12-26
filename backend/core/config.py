# core/config.py
import os
from typing import List
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # App
    APP_NAME: str = "Novasprint - Agile Management System"
    VERSION: str = "2.0.0"
    DEBUG: bool = False
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL")
 
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    
    # CORS
    # ALLOWED_ORIGINS: List[str] = [
    #     # "http://localhost:5173",
    #     "http://localhost:3000",
    #     # "https://avarta.techoptima.ai"
    # ]
    # CORS

    ALLOWED_ORIGINS: List[str] = [

         "http://localhost:3000",

        #"http://192.168.1.171:3000",

        # "https://avarta.techoptima.ai"

    ]
 
    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"

settings = Settings()