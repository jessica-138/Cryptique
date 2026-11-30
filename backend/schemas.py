#Defines the data REACT is allowed to send

from pydantic import BaseModel, EmailStr

# When you create a class that inherits from BaseModel, Pydantic automatically:
# - Checks whether the incoming data has the correct fields.
# - Validates the data types.
# - Rejects invalid data.
# - Converts valid data into a Python object.

# UserCreate - defines the REGISTRATION data structure, BaseModel - does validation
class UserCreate(BaseModel):      # BaseModel - data validator , UserCreate is the function that inherits from BaseModel 
    email:EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class VaultCreate(BaseModel):
    salt: str
    nonce: str
    ciphertext: str
    kdf_params: dict

class VaultUpdate(BaseModel):
    nonce: str
    ciphertext: str