from fastapi import APIRouter, Depends, Header, HTTPException, status
from typing import List
from app.schemas.chat import MessageResponse
import app.services.chat_service as chat_service
from app.api.deps import verify_conversation_ownership

router = APIRouter()

@router.get("/{conversation_id}", response_model=List[MessageResponse])
def get_message_history(
    conversation_id: int,
    x_user_id: int = Header(..., alias="X-User-Id"),
    conv = Depends(verify_conversation_ownership)
):
    """
    Retrieve the complete chat history for a conversation ordered by timestamp.
    """
    try:
        history = chat_service.get_chat_history(conversation_id)
        return [
            MessageResponse(
                role=msg["role"],
                content=msg["content"]
            ) for msg in history
        ]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch history: {str(e)}"
        )

@router.delete("/{conversation_id}")
def clear_message_history(
    conversation_id: int,
    x_user_id: int = Header(..., alias="X-User-Id"),
    conv = Depends(verify_conversation_ownership)
):
    """
    Delete all chat messages belonging to a conversation.
    """
    try:
        chat_service.clear_chat_history(conversation_id)
        return {"message": "Chat history cleared successfully"}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to clear history: {str(e)}"
        )
