from fastapi import Header, HTTPException, status
from app.database.postgres_db import database
import app.services.chat_service as chat_service
import app.utils.storage_manager as storage_manager
import app.services.document_service as document_service

def get_db():
    """
    Dependency returning DatabaseManager singleton.
    """
    return database

def get_chat_service():
    """
    Dependency returning chat service wrapper module.
    """
    return chat_service

def get_storage_manager():
    """
    Dependency returning StorageManager wrapper module.
    """
    return storage_manager

def get_document_service():
    """
    Dependency returning document service wrapper module.
    """
    return document_service

def get_backend_service():
    """
    Dependency returning RAG backend modules.
    """
    import app.rag.backend as backend
    return backend

def verify_conversation_ownership(conversation_id: int, x_user_id: int = Header(..., alias="X-User-Id")):
    """
    FastAPI dependency validating conversation existence and verifying ownership.
    """
    conv = chat_service.get_conversation(conversation_id)
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found"
        )

    user_convs = chat_service.get_all_conversations(x_user_id)
    if not any(c["id"] == conversation_id for c in user_convs):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User does not own conversation"
        )
    return conv
