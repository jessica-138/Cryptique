# 🔐 Cryptique – Secure Password Manager

Cryptique is a client-side encrypted password manager that allows users to securely store and manage their credentials. It uses **Argon2id** for password hashing and key derivation, and **AES-256-GCM** for vault encryption.

The vault is encrypted and decrypted entirely in the browser, ensuring that the backend only stores encrypted data.

## ✨ Features

- User registration and authentication.
- Separate account password and master password.
- Client-side vault encryption and decryption.
- Secure password storage with AES-256-GCM.
- Argon2id-based key derivation.
- Add, view, edit, and delete saved credentials.
- Session management using HttpOnly cookies.

## 🛠️ Tech Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Python, FastAPI, Uvicorn |
| Database | PostgreSQL (Neon) |
| ORM | SQLAlchemy |
| Password Hashing | Argon2id (`argon2-cffi`) |
| Key Derivation | Argon2id (`hash-wasm`) |
| Encryption | AES-256-GCM |
| Cryptographic API | Web Crypto API |
| Authentication | HttpOnly Cookies |

## 🔒 How It Works

Cryptique uses two separate passwords:

**1. Account Password**
- Used for user authentication.
- Hashed using Argon2id on the backend.
- Never stored as plaintext.

**2. Master Password**
- Used to derive the vault encryption key.
- Argon2id derives a 256-bit key using a random 16-byte salt.
- AES-256-GCM encrypts and decrypts the vault.
- A fresh 12-byte nonce is generated for every encryption.

The backend stores the encrypted vault, salt, nonce, and KDF parameters. **The master password and encryption key never leave the browser.**

## 🏗️ Architecture

```text
          React Frontend
                |
       +--------+--------+
       |                 |
  Account Login     Master Password
       |                 |
  FastAPI Backend    Argon2id KDF
       |                 |
  Session Cookie     AES-256-GCM
       |                 |
       +--------+--------+
                |
          Encrypted Vault
                |
         PostgreSQL DB
```

## ⚙️ Getting Started

### Prerequisites
- Python 3.10+
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
cd YOUR_REPOSITORY
```

### 2. Backend setup

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

**Windows:**
```bash
venv\Scripts\activate
```

**Linux/macOS:**
```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file:

```env
DATABASE_URL=sqlite:///./password_manager.db
```

Start the backend:

```bash
python -m uvicorn main:app --reload
```

Backend runs at `http://localhost:8000`.

### 3. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file:

```env
VITE_API_URL=http://localhost:8000
```

Start the frontend:

```bash
npm run dev
```

Frontend runs at `http://localhost:5173`.

## 🌐 Deployment

Cryptique is deployed using:

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** Neon PostgreSQL

Production environment variables:

**Frontend:**
```env
VITE_API_URL=https://your-backend-url
```

**Backend:**
```env
DATABASE_URL=your_postgresql_connection_string
FRONTEND_ORIGIN=https://your-frontend-url
COOKIE_SECURE=true
COOKIE_SAMESITE=none
```

Never commit `.env` files or database credentials.

## 🛡️ Security Notes

- Vault contents are encrypted before being sent to the backend.
- The master password and encryption key are never transmitted to the server.
- AES-GCM provides confidentiality and integrity verification.
- Fresh nonces are generated for every encryption operation.
- Losing the master password currently means losing access to the vault.
- Client-side encryption does not protect against compromised devices or malicious JavaScript.

**Note:** Cryptique is a learning and portfolio project and has not undergone an independent security audit.