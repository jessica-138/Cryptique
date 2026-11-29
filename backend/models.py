# Defines what ur DATABASE TABLES look like

from sqlalchemy import String, Boolean, Integer, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column
from database import Base

# DB model for users
class User(Base):
    __tablename__ = "users"

    # mapped_column - datatype and constraints are given
    id: Mapped[int] = mapped_column(primary_key=True)

    email: Mapped[str] = mapped_column(
        String(255), unique=True, index=True
    )

    password_hash: Mapped[str] = mapped_column(String(255))
    
    vault_setup_complete: Mapped[bool] = mapped_column(
        Boolean, default=False
    )

#DB model for sessions
class UserSession(Base):
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(primary_key=True)

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True
    )

    token_hash: Mapped[str] = mapped_column(
        String(64),
        unique=True,
        index=True
    )

    expires_at: Mapped[int] = mapped_column(Integer, nullable = False)

# Vault database model
class Vault(Base):
    __tablename__ = "vaults"

    id: Mapped[int] = mapped_column(primary_key=True)

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        unique=True,
        index=True
    )

    salt: Mapped[str] = mapped_column(Text)
    nonce: Mapped[str] = mapped_column(Text)
    ciphertext: Mapped[str] = mapped_column(Text)
    kdf_params: Mapped[str] = mapped_column(Text)