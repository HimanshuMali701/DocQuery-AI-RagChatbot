from typing import List, Dict, Any, Optional
from app.database.postgres_db import database

# Cache embedding model and LLM at module level to avoid reloading on every request
_embedding_model = None
_llm = None

def get_embedding_model():
    global _embedding_model
    if _embedding_model is None:
        from app.rag.backend import create_embedding_model
        _embedding_model = create_embedding_model()
    return _embedding_model

def get_llm():
    global _llm
    if _llm is None:
        from app.rag.backend import initialize_llm
        _llm = initialize_llm()
    return _llm


def create_conversation(user_id: int, title: str = "New Chat") -> int:
    """
    Create a new conversation for a user.
    """
    return database.create_conversation(title=title, user_id=user_id)


def get_conversation(conversation_id: int) -> Optional[Dict[str, Any]]:
    """
    Retrieve details of a specific conversation.
    """
    row = database.get_conversation(conversation_id)
    if row:
        return dict(row)
    return None


def get_all_conversations(user_id: int) -> List[Dict[str, Any]]:
    """
    Retrieve all conversations for a user.
    """
    rows = database.get_all_conversations(user_id)
    return [dict(row) for row in rows]


def update_conversation_title(conversation_id: int, new_title: str) -> None:
    """
    Update the title of a conversation.
    """
    database.update_conversation_title(conversation_id, new_title)


def delete_conversation(conversation_id: int) -> None:
    """
    Delete conversation metadata, messages, documents, and local vector storage files.
    """
    import app.utils.storage_manager as storage_manager
    # 1. Fetch documents to get user_id (needed for storage directory)
    docs = database.get_documents_by_conversation(conversation_id)
    if docs:
        user_id = docs[0]["user_id"]
        # Delete storage folder
        storage_manager.delete_conversation_storage(user_id, conversation_id)

    # 2. Delete database records (handles cascade deletion for messages/documents)
    database.delete_conversation(conversation_id)


def get_chat_history(conversation_id: int) -> List[Dict[str, str]]:
    """
    Load message history for a conversation.
    """
    return database.load_chat_history(conversation_id)


def clear_chat_history(conversation_id: int) -> None:
    """
    Clear all messages within a conversation.
    """
    database.clear_chat_history(conversation_id)


def ask_question(conversation_id: int, user_id: int, question: str) -> Dict[str, Any]:
    """
    Query the conversation's knowledge base using RAG.
    If no documents exist for the conversation, returns a message instructing user to upload files.
    """
    # 1. Check if documents exist in this conversation
    docs = database.get_documents_by_conversation(conversation_id)
    if not docs:
        return {
            "question": question,
            "answer": "No knowledge base found. Please upload PDF documents first to start chatting.",
            "sources": "No source information available.",
            "retrieved_documents": []
        }

    # 2. Initialize RAG dependencies
    from app.rag.backend import (
        load_vector_store,
        create_retriever,
        ConversationMemory,
        RAGPipeline,
        RAGLogger,
        generate_chat_title
    )
    embedding_model = get_embedding_model()
    llm = get_llm()

    # 3. Load vector store and setup retriever
    vector_store = load_vector_store(embedding_model, user_id=user_id, conversation_id=conversation_id)
    retriever = create_retriever(vector_store)

    # 4. Load history into Memory object
    memory = ConversationMemory()
    db_history = database.load_chat_history(conversation_id)
    for msg in db_history:
        memory.add_message(msg["role"], msg["content"])

    # 5. Initialize and run pipeline
    pipeline = RAGPipeline(
        retriever=retriever,
        llm=llm,
        memory=memory,
        logger=RAGLogger(),
        database=database,
        conversation_id=conversation_id
    )

    response = pipeline.ask(question)

    # 6. Check if title generation is needed (if current title is default "New Chat")
    conv = database.get_conversation(conversation_id)
    if conv and conv["title"] == "New Chat":
        try:
            new_title = generate_chat_title(llm, question)
            if new_title:
                database.update_conversation_title(conversation_id, new_title)
        except Exception:
            pass

    return response
