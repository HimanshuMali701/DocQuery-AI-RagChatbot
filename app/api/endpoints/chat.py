from fastapi import APIRouter, HTTPException, Header, Depends, status
from typing import List
from app.schemas.chat import (
    ConversationCreate,
    ConversationUpdate,
    ConversationResponse,
    MessageResponse,
    QueryRequest,
    QueryResponse
)
import app.services.chat_service as chat_service

router = APIRouter()


def verify_conversation_owner(conversation_id: int, x_user_id: int = Header(..., alias="X-User-Id")):
    """
    Validate that the conversation exists and belongs to the requesting user.
    """
    try:
        conv = chat_service.get_conversation(conversation_id)
        if not conv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found"
            )

        # Retrieve the user's conversations to verify ownership
        user_convs = chat_service.get_all_conversations(x_user_id)
        if not any(c["id"] == conversation_id for c in user_convs):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User does not own conversation"
            )
        return conv
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected server error: {str(e)}"
        )


@router.get("/{user_id}", response_model=List[ConversationResponse])
def get_user_conversations(user_id: int, x_user_id: int = Header(..., alias="X-User-Id")):
    """
    Return all conversations belonging to a user.
    """
    if x_user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User does not own conversation"
        )
    try:
        convs = chat_service.get_all_conversations(user_id)
        return [
            ConversationResponse(
                conversation_id=c["id"],
                title=c["title"],
                created_at=c["created_at"]
            ) for c in convs
        ]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected server error: {str(e)}"
        )


@router.post("", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED)
def create_conversation(req: ConversationCreate, x_user_id: int = Header(..., alias="X-User-Id")):
    """
    Create a new conversation.
    """
    if req.user_id != x_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User does not own conversation"
        )
    try:
        title = req.title.strip() if req.title and req.title.strip() else "New Chat"
        conv_id = chat_service.create_conversation(user_id=req.user_id, title=title)
        conv = chat_service.get_conversation(conv_id)
        if not conv:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to retrieve newly created conversation."
            )
        return ConversationResponse(
            conversation_id=conv["id"],
            title=conv["title"],
            created_at=conv["created_at"]
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )


@router.put("/{conversation_id}", response_model=ConversationResponse)
def rename_conversation(
    conversation_id: int,
    req: ConversationUpdate,
    x_user_id: int = Header(..., alias="X-User-Id"),
    conv = Depends(verify_conversation_owner)
):
    """
    Rename an existing conversation.
    """
    try:
        chat_service.update_conversation_title(conversation_id, req.title)
        updated_conv = chat_service.get_conversation(conversation_id)
        return ConversationResponse(
            conversation_id=updated_conv["id"],
            title=updated_conv["title"],
            created_at=updated_conv["created_at"]
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected server error: {str(e)}"
        )


@router.delete("/{conversation_id}")
def delete_conversation(
    conversation_id: int,
    x_user_id: int = Header(..., alias="X-User-Id"),
    conv = Depends(verify_conversation_owner)
):
    """
    Delete a conversation and all its related content.
    """
    try:
        chat_service.delete_conversation(conversation_id)
        return {"message": "Conversation deleted successfully"}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected server error: {str(e)}"
        )


@router.get("/{conversation_id}/history", response_model=List[MessageResponse])
def get_history(
    conversation_id: int,
    x_user_id: int = Header(..., alias="X-User-Id"),
    conv = Depends(verify_conversation_owner)
):
    """
    Get all chat messages (history) for a conversation.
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
            detail=f"Unexpected server error: {str(e)}"
        )


@router.post("/{conversation_id}/clear")
def clear_history(
    conversation_id: int,
    x_user_id: int = Header(..., alias="X-User-Id"),
    conv = Depends(verify_conversation_owner)
):
    """
    Clear chat history messages for a conversation.
    """
    try:
        chat_service.clear_chat_history(conversation_id)
        return {"message": "Conversation chat history cleared successfully."}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected server error: {str(e)}"
        )


@router.post("/{conversation_id}/query", response_model=QueryResponse)
def query_chatbot(
    conversation_id: int,
    user_id: int,
    req: QueryRequest,
    x_user_id: int = Header(..., alias="X-User-Id"),
    conv = Depends(verify_conversation_owner)
):
    """
    Submit a user question to the RAG pipeline for the conversation.
    """
    if user_id != x_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User does not own conversation"
        )
    try:
        response = chat_service.ask_question(
            conversation_id=conversation_id,
            user_id=user_id,
            question=req.question
        )
        return QueryResponse(
            question=response["question"],
            answer=response["answer"],
            sources=response["sources"]
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"RAG execution failed: {str(e)}"
        )
