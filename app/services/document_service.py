import shutil
from pathlib import Path
from typing import List, Any, Dict
from fastapi import UploadFile

from app.database.postgres_db import database
import app.utils.storage_manager as storage_manager
from app.services.chat_service import get_embedding_model

def get_documents(conversation_id: int) -> List[Dict[str, Any]]:
    """
    Retrieve all documents associated with a conversation.
    """
    return database.get_documents_by_conversation(conversation_id)


def delete_document(document_id: int) -> None:
    """
    Delete a document record from the database.
    """
    database.delete_document(document_id)


def upload_and_process_documents(user_id: int, conversation_id: int, files: List[UploadFile]) -> List[Dict[str, Any]]:
    """
    Saves PDF files to the conversation folder, generates FAISS index,
    saves the vectorstore, and updates the database records.
    """
    # 1. Clean up existing files & database records for this conversation
    storage_manager.delete_uploaded_pdfs(user_id, conversation_id)
    storage_manager.delete_vectorstore(user_id, conversation_id)
    database.delete_conversation_documents(conversation_id)

    # Ensure directories exist
    storage_manager.create_folders(user_id, conversation_id)
    uploads_dir = storage_manager.get_uploads_dir(user_id, conversation_id)

    saved_paths = []
    # 2. Save new files
    for file in files:
        file_path = uploads_dir / file.filename
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        saved_paths.append(file_path)

    # Convert paths to string for backend.py
    pdf_paths = [str(p) for p in saved_paths]

    # 3. Process RAG ingestion
    from app.rag.backend import (
        load_documents,
        chunk_documents,
        build_vector_store,
        save_vector_store
    )
    documents = load_documents(pdf_paths)
    chunks = chunk_documents(documents)

    embedding_model = get_embedding_model()
    vector_store = build_vector_store(chunks, embedding_model)

    # 4. Save Vector store to disk
    save_vector_store(vector_store, user_id=user_id, conversation_id=conversation_id)
    vectorstore_path = storage_manager.get_vectorstore_dir(user_id, conversation_id)

    # 5. Insert records in database
    added_docs = []
    for saved_path, file in zip(saved_paths, files):
        doc_id = database.add_document(
            user_id=user_id,
            conversation_id=conversation_id,
            original_filename=file.filename,
            stored_filename=file.filename,
            file_path=str(saved_path),
            vectorstore_path=str(vectorstore_path)
        )
        added_docs.append({
            "id": doc_id,
            "original_filename": file.filename,
            "stored_filename": file.filename,
            "file_path": str(saved_path),
            "vectorstore_path": str(vectorstore_path)
        })

    return added_docs
