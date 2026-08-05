from fastapi import APIRouter, HTTPException, status
from app.schemas.auth import SignupRequest, SignupResponse, LoginRequest, LoginResponse
import app.services.auth_service as auth_service

router = APIRouter()

@router.post("/signup", response_model=SignupResponse, status_code=status.HTTP_201_CREATED)
def signup(req: SignupRequest):
    """
    Create a new user account with name, email, and password.
    """
    success, message = auth_service.register_user(
        name=req.name,
        email=req.email,
        password=req.password
    )
    if not success:
        if "Email already registered" in message:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=message
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=message
            )
    return SignupResponse(success=True, message=message)

@router.post("/login", response_model=LoginResponse)
def login(req: LoginRequest):
    """
    Authenticate an existing user with email and password.
    """
    success, result = auth_service.login_user(
        email=req.email,
        password=req.password
    )
    if not success:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=result
        )

    return LoginResponse(
        user_id=result["id"],
        name=result["name"],
        email=result["email"],
        success=True
    )
