from sqlalchemy import create_engine, text
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from database import engine
ph = PasswordHasher()

email = input("Enter account email: ")
password = input("Enter account password: ")

with engine.connect() as conn:
    result = conn.execute(
        text("SELECT password_hash FROM users WHERE email = :email"),
        {"email": email}
    ).first()

if not result:
    print("Account not found")
else:
    try:
        ph.verify(result.password_hash, password)
        print("PASSWORD MATCHES")
    except VerifyMismatchError:
        print("PASSWORD DOES NOT MATCH")