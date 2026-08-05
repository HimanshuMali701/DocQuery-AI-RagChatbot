import time
import os
from datetime import datetime
from fastapi import APIRouter, HTTPException, UploadFile, File, Form, Header, Depends, status
from typing import List
from app.schemas.document import (
    DocumentResponse,
    DocumentUploadResponse,
    KnowledgeBaseStatus,
    ReindexResponse
)
from app.api.deps import (
    get_db,
    get_storage_manager,
    get_document_service,
    get_backend_service,
    verify_conversation_ownership
)
import app.services.chat_service as chat_service

router = APIRouter()


def verify_upload_ownership(
    conversation_id: int = Form(...),
    x_user_id: int = Header(..., alias="X-User-Id")
):
    """
    Dependency verifying conversation existence and ownership for uploads.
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


@router.post("/upload", response_model=DocumentUploadResponse, status_code=status.HTTP_201_CREATED)
def upload_documents(
    conversation_id: int = Form(...),
    files: List[UploadFile] = File(...),
    x_user_id: int = Header(..., alias="X-User-Id"),
    doc_service = Depends(get_document_service),
    conv = Depends(verify_upload_ownership)
):
    """
    Upload one or more PDF documents, extract chunks, build embeddings, and save the FAISS vector index.
    """
    # 1. Validate files are provided
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No PDF uploaded"
        )

    # 2. Validate PDF types
    for file in files:
        if not file.filename.lower().endswith(".pdf"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid file type: File {file.filename} is not a PDF."
            )

    start_time = time.time()
    try:
        added_docs = doc_service.upload_and_process_documents(
            user_id=x_user_id,
            conversation_id=conversation_id,
            files=files
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Ingestion failure: {str(e)}"
        )
    elapsed_time = time.time() - start_time

    return DocumentUploadResponse(
        uploaded_files=[f.filename for f in files],
        knowledge_base_status="Ready",
        document_count=len(added_docs),
        processing_time=round(elapsed_time, 2)
    )


@router.get("/{conversation_id}", response_model=List[DocumentResponse])
def list_documents(
    conversation_id: int,
    x_user_id: int = Header(..., alias="X-User-Id"),
    doc_service = Depends(get_document_service),
    conv = Depends(verify_conversation_ownership)
):
    """
    List all uploaded documents associated with the conversation.
    """
    try:
        docs = doc_service.get_documents(conversation_id)
        results = []
        for doc in docs:
            size = 0
            if doc["file_path"] and os.path.exists(doc["file_path"]):
                size = os.path.getsize(doc["file_path"])
            results.append(
                DocumentResponse(
                    id=doc["id"],
                    filename=doc["original_filename"],
                    upload_time=doc["created_at"],
                    size=size,
                    status="Ready"
                )
            )
        return results
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database failure: {str(e)}"
        )


@router.delete("/{document_id}")
def delete_document(
    document_id: int,
    x_user_id: int = Header(..., alias="X-User-Id"),
    db = Depends(get_db),
    storage = Depends(get_storage_manager)
):
    """
    Delete a document record, physical file, and update vector indexes.
    """
    # 1. Fetch user's documents to find and verify ownership of this document
    try:
        user_docs = db.get_documents_by_user(x_user_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database failure: {str(e)}"
        )

    target_doc = None
    for doc in user_docs:
        if doc["id"] == document_id:
            target_doc = doc
            break

    if not target_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found or access denied"
        )

    conversation_id = target_doc["conversation_id"]
    file_path = target_doc["file_path"]

    # 2. Delete the physical PDF file
    if file_path and os.path.exists(file_path):
        try:
            os.remove(file_path)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Storage failure: Failed to delete physical file: {str(e)}"
            )

    # 3. Delete database record
    try:
        db.delete_document(document_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database failure: Failed to delete database record: {str(e)}"
        )

    # 4. Rebuild the vectorstore/knowledge base if remaining documents exist
    remaining_docs = db.get_documents_by_conversation(conversation_id)
    if remaining_docs:
        try:
            pdf_paths = [d["file_path"] for d in remaining_docs]
            from app.rag.backend import load_documents, chunk_documents, build_vector_store, save_vector_store
            from app.services.chat_service import get_embedding_model
            
            documents = load_documents(pdf_paths)
            chunks = chunk_documents(documents)
            embedding_model = get_embedding_model()
            vector_store = build_vector_store(chunks, embedding_model)
            save_vector_store(vector_store, user_id=x_user_id, conversation_id=conversation_id)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"FAISS failure: Failed to rebuild knowledge base: {str(e)}"
            )
    else:
        # Delete the empty vector store directory
        try:
            storage.delete_vectorstore(x_user_id, conversation_id)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Storage failure: Failed to delete empty vectorstore: {str(e)}"
            )

    return {"message": "Document deleted and knowledge base updated successfully."}


@router.post("/reindex/{conversation_id}", response_model=ReindexResponse)
def reindex_documents(
    conversation_id: int,
    x_user_id: int = Header(..., alias="X-User-Id"),
    db = Depends(get_db),
    conv = Depends(verify_conversation_ownership)
):
    """
    Rebuild the FAISS index for all existing documents in a conversation.
    """
    try:
        docs = db.get_documents_by_conversation(conversation_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database failure: {str(e)}"
        )

    if not docs:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Knowledge Base missing: No documents found to reindex."
        )

    start_time = time.time()
    try:
        pdf_paths = [d["file_path"] for d in docs]
        from app.rag.backend import load_documents, chunk_documents, build_vector_store, save_vector_store
        from app.services.chat_service import get_embedding_model

        documents = load_documents(pdf_paths)
        chunks = chunk_documents(documents)
        embedding_model = get_embedding_model()
        vector_store = build_vector_store(chunks, embedding_model)
        save_vector_store(vector_store, user_id=x_user_id, conversation_id=conversation_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Embedding or FAISS failure: {str(e)}"
        )
    elapsed_time = time.time() - start_time

    return ReindexResponse(
        processing_time=round(elapsed_time, 2),
        chunk_count=len(chunks),
        embedding_model="BAAI/bge-base-en-v1.5"
    )


@router.get("/status/{conversation_id}", response_model=KnowledgeBaseStatus)
def get_knowledge_base_status(
    conversation_id: int,
    x_user_id: int = Header(..., alias="X-User-Id"),
    db = Depends(get_db),
    storage = Depends(get_storage_manager),
    conv = Depends(verify_conversation_ownership)
):
    """
    Check status, count of files, and physical vector store availability.
    """
    try:
        docs = db.get_documents_by_conversation(conversation_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database failure: {str(e)}"
        )

    vs_dir = storage.get_vectorstore_dir(x_user_id, conversation_id)
    vectorstore_exists = (vs_dir / "index.faiss").exists()

    last_updated = None
    if docs:
        last_updated = max(doc["created_at"] for doc in docs)

    return KnowledgeBaseStatus(
        knowledge_base_exists=len(docs) > 0,
        document_count=len(docs),
        vectorstore_exists=vectorstore_exists,
        last_updated=last_updated
    )
