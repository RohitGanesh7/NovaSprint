# app/__init__.py
"""
Novasprint Backend Application
Agile Project Management System
"""

__version__ = "2.0.0"
__title__ = "Novasprint - Agile Management System"
__description__ = "A secure, role-based project management system built with FastAPI"

from .database import engine, SessionLocal, get_db, Base

__all__ = [
    "engine",
    "SessionLocal",
    "get_db",
    "Base",
]