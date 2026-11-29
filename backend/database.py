from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

#setting up connection to SQLite
DATABASE_URL = "sqlite:///./password_manager.db"     # backend/password_manager.db is my SQLite Database

# Whenever your application needs to execute a query, SQLAlchemy uses the engine to communicate with SQLite.
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
)

# sessionmaker creates a factory that can produce database sessions.
# SessionLocal is not itself a session. It's a session creator.
SessionLocal = sessionmaker(bind=engine)   

# Base - parent class for our database models
class Base(DeclarativeBase):
    pass
