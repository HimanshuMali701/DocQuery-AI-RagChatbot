from app.auth.auth import register_user as register_user_logic, login_user as login_user_logic

def register_user(name: str, email: str, password: str):
    """
    Service wrapper for registering a new user.
    """
    return register_user_logic(name, email, password)

def login_user(email: str, password: str):
    """
    Service wrapper for authenticating a user.
    """
    return login_user_logic(email, password)
