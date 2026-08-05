from pydantic import BaseModel, EmailStr, Field
from typing import Optional

class SignupRequest(BaseModel):
    name: str = Field(..., min_length=1, description="Name must not be empty")
    email: EmailStr = Field(..., description="Valid email address")
    password: str = Field(..., min_length=8, description="Password must be at least 8 characters long")

class SignupResponse(BaseModel):
    success: bool
    message: str

class LoginRequest(BaseModel):
    email: EmailStr = Field(..., description="Valid email address")
    password: str = Field(..., min_length=1, description="Password must not be empty")

class LoginResponse(BaseModel):
    user_id: int
    name: str
    email: str
    success: bool

    class Config:
        from_attributes = True
