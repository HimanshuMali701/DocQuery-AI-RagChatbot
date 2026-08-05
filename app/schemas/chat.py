from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class ConversationCreate(BaseModel):
    user_id: int
    title: Optional[str] = None

class ConversationUpdate(BaseModel):
    title: str = Field(..., min_length=1, description="New title of the conversation")

class ConversationResponse(BaseModel):
    conversation_id: int
    title: str
    created_at: datetime

    class Config:
        from_attributes = True

class ConversationListResponse(BaseModel):
    conversations: List[ConversationResponse]

class MessageResponse(BaseModel):
    role: str
    content: str
    timestamp: Optional[datetime] = None

    class Config:
        from_attributes = True

class QueryRequest(BaseModel):
    question: str

class QueryResponse(BaseModel):
    question: str
    answer: str
    sources: str

class ChatRequest(BaseModel):
    conversation_id: int
    question: str = Field(..., min_length=1, description="Question must not be empty")

class SourceResponse(BaseModel):
    document: str
    page: int

class ChatResponse(BaseModel):
    answer: str
    sources: List[SourceResponse]
    response_time: float
    conversation_title: str

class StreamingResponse(BaseModel):
    token: str
