import os
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "lax")

from fastapi import FastAPI,  Depends, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from argon2 import PasswordHasher
from argon2.exceptions import HashingError, VerifyMismatchError, VerificationError

import secrets
import hashlib
import time
import json

from database import Base, engine, SessionLocal
import models
from models import User, UserSession, Vault
from schemas import UserCreate, UserLogin, VaultCreate, VaultUpdate

app = FastAPI()
ph = PasswordHasher()
Base.metadata.create_all(bind=engine)     # Base.metadata - contains information about your registered tables. create_all() checks the database. If the users table doesn't exist, SQLAlchemy creates it.

#backend is in port 8000, frontend is in port 5173. Browser needs permission to le t 
FRONTEND_ORIGIN = os.getenv(
    "FRONTEND_ORIGIN",
    "http://localhost:5173"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# helper to hash session token - Convert the token into bytes, hash it using SHA-256, and return the hash as a hexadecimal string.
def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()

@app.get("/")
def home():
    return {"message": "Password Manager API is running"}

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_current_user(
        request:Request,
        db: Session = Depends(get_db)
):
    token = request.cookies.get("session_token")
    if not token:
        raise HTTPException(
            status_code=401,
            detail="Not logged in"
        )

    session = db.query(models.UserSession).filter(
        models.UserSession.token_hash == hash_token(token)
    ).first()

    if not session:
        raise HTTPException(
            status_code=401,
            detail="Invalid session"
        )

    if session.expires_at < int(time.time()):
        db.delete(session)
        db.commit()

        raise HTTPException(
            status_code=401,
            detail="Session expired"
        )

    user = db.query(models.User).filter(
        models.User.id == session.user_id
    ).first()
    if not user:
        raise HTTPException(
            status_code = 401,
            detail = "User not found"
        )
    return user



# registration route
@app.post("/register") 
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code = 409,
            detail = "Email already registered"
        )
    
    password_hash = ph.hash(user_data.password)

    new_user = User(
        email = user_data.email,
        password_hash = password_hash
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return {"message": "Registration successful"}

#login route
@app.post("/login")
def login(user_data: UserLogin,
          response: Response,
          db: Session = Depends(get_db)):

    #find user by email
    user = db.query(models.User).filter(
        models.User.email == user_data.email
    ).first()

    #if email doesnt exist
    if not user:
        raise HTTPException(
            status_code = 401,
            detail = "Invalid email or password"
        )

    # verify entered password against stored hash
    try:
        ph.verify(user.password_hash, user_data.password)
    except (VerifyMismatchError, VerificationError):
        raise HTTPException(
            status_code = 401,
            detail = "Invalid email or password"
        )

    # create a random session token
    token = secrets.token_urlsafe(32)

     # Store only its hash in the database
    new_session = models.UserSession(
        user_id = user.id,
        token_hash = hash_token(token),
        expires_at = int(time.time()) + 7 * 24 * 60 * 60
    )

    db.add(new_session)
    db.commit()

    # Send the token to the browser as an HttpOnly cookie
    response.set_cookie(
        key="session_token",
        value=token,
        httponly=True,  # means JavaScript running in the browser cannot read this cookie using document.cookie.
        secure=COOKIE_SECURE,  # local development only; use True in HTTPS production
        samesite=COOKIE_SAMESITE,
        max_age=7 * 24 * 60 * 60,  # max 7 days expiry
        path="/"
    )

    return {"message": "Login successful"}

# works only if there is a current sctive session
@app.get("/me")
def get_me(
    user: models.User = Depends(get_current_user)
):
    return {
        "id": user.id,
        "email": user.email,
        "vault_setup_complete": user.vault_setup_complete
    }

# logout endpoint
@app.post("/logout")
def  logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    token = request.cookies.get("session_token")

    if token:
        session = db.query(models.UserSession).filter(
            models.UserSession.token_hash == hash_token(token)
        ).first()

        if session:
            db.delete(session)
            db.commit()

    response.delete_cookie(
    key="session_token",
    path="/",
    secure=COOKIE_SECURE,
    httponly=True,
    samesite=COOKIE_SAMESITE
    )

    return {"message": "Logged out"}

# POST /vault
@app.post("/vault")
def create_vault(
    vault_data: VaultCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Check if user already has a vault
    existing_vault = db.query(models.Vault).filter(
        models.Vault.user_id == current_user.id
    ).first()

    if existing_vault:
        raise HTTPException(
            status_code=409,
            detail="Vault already exists"
        )

    # Create vault record
    new_vault = models.Vault(
        user_id = current_user.id,
        salt = vault_data.salt,
        nonce = vault_data.nonce,
        ciphertext = vault_data.ciphertext,
        kdf_params = json.dumps(vault_data.kdf_params)
    ) 

    db.add(new_vault)

    current_user.vault_setup_complete = True

    db.commit()

    return {"message": "Vault created successfully"}

# GET /vault
@app.get("/vault")
def get_vault(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    vault = db.query(models.Vault).filter(
        models.Vault.user_id == current_user.id
    ).first()

    if not vault:
        raise HTTPException(
            status_code = 404,
            detail = "Vault not found"
        )

    return {
        "salt": vault.salt,
        "nonce": vault.nonce,
        "ciphertext": vault.ciphertext,
        "kdf_params": json.loads(vault.kdf_params)
    }

# neither GET/vault nor POST/vault endpoints receives the master password or excryption key

@app.put("/vault")
def update_vault(
    vault_data: VaultUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # find current user's vault (from the Vault table in the database)
    vault = db.query(Vault).filter(
        Vault.user_id == current_user.id
    ).first()

    if not vault:
        raise HTTPException(
            status_code = 404,
            detail = "Vault not found."
        )

    # Update encrypted data only  (only nonce and ciphertext changed when the vault was UPDATED)
    vault.nonce = vault_data.nonce
    vault.ciphertext = vault_data.ciphertext

    db.commit()

    return {"message" : "Vault updated successfully."}