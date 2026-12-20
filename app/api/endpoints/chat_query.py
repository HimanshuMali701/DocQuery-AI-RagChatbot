import time
from fastapi import APIRouter, HTTPException, Header, Depends, status
from fastapi.responses import StreamingResponse
from app.schemas.chat import ChatRequest, ChatResponse, SourceResponse
import app.services.chat_service as chat_service
from app.database.postgres_db import database
from app.services.chat_service import get_embedding_model, get_llm

router = APIRouter()

@router.post("", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest, x_user_id: int = Header(..., alias="X-User-Id")):
    """
    Expose a synchronous endpoint for the RAG chatbot query pipeline.
    """
    # 1. Load conversation & verify ownership
    conv = chat_service.get_conversation(req.conversation_id)
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found"
        )

    user_convs = chat_service.get_all_conversations(x_user_id)
    if not any(c["id"] == req.conversation_id for c in user_convs):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User does not own conversation"
        )

    # 2. Validate empty question
    if not req.question.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Question must not be empty"
        )

    # 3. Validate Knowledge Base (documents exist)
    docs = database.get_documents_by_conversation(req.conversation_id)
    if not docs:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Knowledge Base missing for this conversation"
        )

    # 4. Load vector database & retriever
    from app.rag.backend import (
        load_vector_store,
        create_retriever,
        RAGPipeline,
        RAGLogger,
        ConversationMemory,
        generate_chat_title
    )
    try:
        embedding_model = get_embedding_model()
        vector_store = load_vector_store(embedding_model, user_id=x_user_id, conversation_id=req.conversation_id)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Retriever missing: Vector store index files not found."
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to load vector store: {str(e)}"
        )

    try:
        retriever = create_retriever(vector_store)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Retriever missing: {str(e)}"
        )

    # 5. Load LLM
    try:
        llm = get_llm()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"LLM initialization failure: {str(e)}"
        )

    # 6. Run pipeline and measure latency
    start_time = time.time()
    try:
        memory = ConversationMemory()
        db_history = database.load_chat_history(req.conversation_id)
        for msg in db_history:
            memory.add_message(msg["role"], msg["content"])

        pipeline = RAGPipeline(
            retriever=retriever,
            llm=llm,
            memory=memory,
            logger=RAGLogger(),
            database=database,
            conversation_id=req.conversation_id
        )

        response = pipeline.ask(req.question)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"LLM failure: {str(e)}"
        )
    elapsed_time = time.time() - start_time

    # 7. Generate AI title if first exchange
    conv_title = conv["title"]
    if conv_title == "New Chat":
        try:
            new_title = generate_chat_title(llm, req.question)
            if new_title:
                database.update_conversation_title(req.conversation_id, new_title)
                conv_title = new_title
        except Exception:
            pass

    # 8. Parse citations
    from app.rag.backend import collect_sources
    retrieved_docs = response["retrieved_documents"]
    sources_map = collect_sources(retrieved_docs)
    sources_list = []
    for doc_name, pages in sources_map.items():
        for p in sorted(pages):
            sources_list.append(SourceResponse(document=doc_name, page=p))

    return ChatResponse(
        answer=response["answer"],
        sources=sources_list,
        response_time=round(elapsed_time, 2),
        conversation_title=conv_title
    )


@router.post("/stream")
def chat_stream_endpoint(req: ChatRequest, x_user_id: int = Header(..., alias="X-User-Id")):
    """
    Expose a streaming endpoint for the RAG chatbot query pipeline.
    """
    # 1. Load conversation & verify ownership
    conv = chat_service.get_conversation(req.conversation_id)
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found"
        )

    user_convs = chat_service.get_all_conversations(x_user_id)
    if not any(c["id"] == req.conversation_id for c in user_convs):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User does not own conversation"
        )

    # 2. Validate empty question
    if not req.question.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Question must not be empty"
        )

    # 3. Validate Knowledge Base (documents exist)
    docs = database.get_documents_by_conversation(req.conversation_id)
    if not docs:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Knowledge Base missing for this conversation"
        )

    # 4. Load vector database & retriever
    from app.rag.backend import (
        load_vector_store,
        create_retriever,
        ConversationMemory,
        generate_chat_title
    )
    try:
        embedding_model = get_embedding_model()
        vector_store = load_vector_store(embedding_model, user_id=x_user_id, conversation_id=req.conversation_id)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Retriever missing: Vector store index files not found."
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to load vector store: {str(e)}"
        )

    try:
        retriever = create_retriever(vector_store)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Retriever missing: {str(e)}"
        )

    # 5. Load LLM
    try:
        llm = get_llm()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"LLM initialization failure: {str(e)}"
        )

    # 6. Retrieve relevant context & build prompt
    try:
        memory = ConversationMemory()
        db_history = database.load_chat_history(req.conversation_id)
        for msg in db_history:
            memory.add_message(msg["role"], msg["content"])

        from app.rag.backend import retrieve_context, format_context, build_prompt
        retrieved_docs = retrieve_context(retriever, req.question)
        context_str = format_context(retrieved_docs)
        history_list = memory.get_history(6) # MAX_HISTORY = 6

        prompt_str = build_prompt(context=context_str, history=history_list, question=req.question)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to prepare context or prompt: {str(e)}"
        )

    # 7. Token generator for StreamingResponse
    def token_generator():
        # First save user question to database
        database.save_message(req.conversation_id, "user", req.question)

        try:
            full_answer = ""
            for chunk in llm.stream(prompt_str):
                token = chunk.content
                full_answer += token
                yield token

            # Post-stream operations
            database.save_message(req.conversation_id, "assistant", full_answer)

            # Generate AI title if first exchange
            if conv["title"] == "New Chat":
                try:
                    new_title = generate_chat_title(llm, req.question)
                    if new_title:
                        database.update_conversation_title(req.conversation_id, new_title)
                except Exception:
                    pass
        except Exception as err:
            yield f"\n[STREAM ERROR: {str(err)}]"

    return StreamingResponse(token_generator(), media_type="text/event-stream")
