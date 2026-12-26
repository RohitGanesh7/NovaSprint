from sqlalchemy import create_engine, event
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os
from dotenv import load_dotenv

load_dotenv()

SQLALCHEMY_DATABASE_URL = os.getenv("DATABASE_URL")
if SQLALCHEMY_DATABASE_URL and SQLALCHEMY_DATABASE_URL.startswith("postgres://"):
    SQLALCHEMY_DATABASE_URL = SQLALCHEMY_DATABASE_URL.replace("postgres://", "postgresql://", 1)

# Pool settings — tune these via .env for your deployment size
DB_POOL_SIZE     = int(os.getenv("DB_POOL_SIZE",     20))   # persistent connections always ready
DB_MAX_OVERFLOW  = int(os.getenv("DB_MAX_OVERFLOW",  30))   # extra connections allowed during spikes
DB_POOL_TIMEOUT  = int(os.getenv("DB_POOL_TIMEOUT",  30))   # seconds to wait for a free connection
DB_POOL_RECYCLE  = int(os.getenv("DB_POOL_RECYCLE",  1800)) # recycle connections every 30 min

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    pool_size=DB_POOL_SIZE,
    max_overflow=DB_MAX_OVERFLOW,
    pool_timeout=DB_POOL_TIMEOUT,
    pool_recycle=DB_POOL_RECYCLE,
    pool_pre_ping=True,                        # test each connection before use
    connect_args={"connect_timeout": 10},      # don't hang waiting to connect
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
