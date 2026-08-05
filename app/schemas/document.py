from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class DocumentResponse(BaseModel):
    id: Optional[int] = None
    filename: str
    upload_time: datetime
    size: int
    status: str

    class Config:
        from_attributes = True

class DocumentListResponse(BaseModel):
    documents: List[DocumentResponse]

class DocumentUploadResponse(BaseModel):
    uploaded_files: List[str]
    knowledge_base_status: str
    document_count: int
    processing_time: float

class KnowledgeBaseStatus(BaseModel):
    knowledge_base_exists: bool
    document_count: int
    vectorstore_exists: bool
    last_updated: Optional[datetime] = None

class ReindexResponse(BaseModel):
    processing_time: float
    chunk_count: int
    embedding_model: str
