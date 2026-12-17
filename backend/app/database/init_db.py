"""Helper script to apply MultiDecode schema when DATABASE_URL is configured."""

from __future__ import annotations

from dotenv import load_dotenv

from app.database.models import Base
from app.database.session import get_engine


def init_database() -> bool:
    load_dotenv()
    engine = get_engine()
    if engine is None:
        print("DATABASE_URL is not configured. Skipping table creation.")
        return False
    Base.metadata.create_all(bind=engine)
    print("MultiDecode PostgreSQL tables verified/created successfully.")
    return True


if __name__ == "__main__":
    init_database()
