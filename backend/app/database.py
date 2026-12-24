
import os

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

from app.models.base import Base

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing from the environment")

# Explicitly use Psycopg 3 with SQLAlchemy.
db_url = make_url(DATABASE_URL)

if db_url.drivername in ("postgres", "postgresql"):
    db_url = db_url.set(drivername="postgresql+psycopg")

DATABASE_URL = db_url.render_as_string(hide_password=False)

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    echo=False
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False
)


def test_database_connection():
    with engine.connect() as connection:
        result = connection.execute(text("SELECT 1"))
        return result.scalar() == 1


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
