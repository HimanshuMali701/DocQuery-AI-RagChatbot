# DocQuery AI – RAG-Based Document Chatbot

DocQuery AI is a multi-user, Retrieval-Augmented Generation (RAG) chatbot that allows users to upload PDF documents and interactively ask questions about their content. The system parses the uploaded documents, generates dense vector representations, stores them in a conversation-specific index, and queries them using a large language model to provide answers with source citations.

---

## 1. Key Features

* **PDF Ingestion & Processing:** Extract text from uploaded PDF files, partition it into chunks, and extract relevant metadata.
* **Semantic Vector Search:** Generate high-quality embeddings and index the document chunks in a localized FAISS vector store.
* **RAG-based Question Answering:** Leverage context retrieval and historical chat memory to generate relevant, accurate answers using an LLM.
* **Conversation-Isolated Knowledge Bases:** Each chat session manages its own distinct knowledge base and index, segregated by user and conversation.
* **Multi-User Authentication:** Secure user signup and login flow to manage isolated chat sessions.
* **Source Citations:** Every answer references the source document name and specific page numbers matching the retrieved context.
* **AI-Generated Chat Titles:** Automatically names new chat sessions based on the user's initial query.

---

## 2. Tech Stack

| Component | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, TypeScript, TanStack Start/Router, Axios, TailwindCSS (v4), Radix UI, Lucide React |
| **Backend** | FastAPI, Python (3.12), LangChain, PyMuPDF, Uvicorn |
| **LLM & Embeddings** | Groq / Llama (llama-3.3-70b-versatile), BAAI BGE Embeddings (`BAAI/bge-base-en-v1.5` via Hugging Face) |
| **Vector Database** | FAISS (`faiss-cpu`) |
| **Database** | PostgreSQL (Supabase) |
| **Deployment** | Vercel (Frontend), Railway (Backend) |

---

## 3. How It Works

```mermaid
graph TD
    User([User]) -->|Ask Question / Upload PDF| FE[React Frontend]
    FE -->|API Request / Multipart Upload| BE[FastAPI Backend]
    
    subgraph Document Ingestion
        BE -->|Extract PDF text| PDF[PDF Processing]
        PDF -->|Split text into chunks| Chunk[Chunking]
        Chunk -->|Generate vectors| Embed[Embeddings BAAI BGE]
        Embed -->|Store index files| FAISS[FAISS Vector Store]
    end
    
    subgraph Retrieval & Generation
        BE -->|Retrieve relevant chunks| FAISS
        FAISS -->|Top-K context chunks| Context[Context Retrieval]
        Context -->|Context + History + Question| LLM[LLM Groq / Llama 3.3]
        LLM -->|Generate response| BE
    end
    
    BE -->|Answer + Sources| FE
    FE -->|Render response + Citations| User
```

---

## 4. Project Structure

```text
.
├── app/                  # FastAPI backend source code
│   ├── api/              # API router and endpoints (auth, chat, documents, etc.)
│   ├── database/         # PostgreSQL database manager (Supabase connection)
│   ├── models/           # Database tables and models
│   ├── schemas/          # Pydantic schemas for validation
│   ├── services/         # Business logic layer (auth, chat, documents services)
│   └── rag/              # RAG pipeline logic (FAISS index loader, LLM query)
├── client/               # React frontend source code (Vite + TanStack start)
│   ├── public/           # Static assets
│   └── src/              # App views, layouts, router paths, UI components
├── faiss_index/          # Local FAISS vector index files (generated at runtime)
├── storage/              # Document mapping records (generated at runtime)
├── uploaded_pdfs/        # Temporary storage for uploaded PDF files
├── requirements.txt      # Backend Python dependencies
├── runtime.txt           # Python version runtime definition
└── README.md             # Project documentation
```

---

## 5. Setup & Installation

### Backend Setup

1. **Navigate to the root directory and create a virtual environment:**
   ```bash
   python -m venv .venv
   ```

2. **Activate the virtual environment:**
   * **Windows (PowerShell):**
     ```powershell
     .venv\Scripts\Activate.ps1
     ```
   * **macOS / Linux:**
     ```bash
     source .venv/bin/activate
     ```

3. **Install the dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables:**
   Create a `.env` file in the root directory (see **Environment Variables** section below).

5. **Start the FastAPI development server:**
   ```bash
   uvicorn app.main:app --reload
   ```
   The backend will be available at `http://localhost:8000`.

### Frontend Setup

1. **Navigate to the client directory:**
   ```bash
   cd client
   ```

2. **Install npm dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file in the `client/` directory (see **Environment Variables** section below).

4. **Start the frontend development server:**
   ```bash
   npm run dev
   ```
   The application will be accessible at `http://localhost:8080`.

---

## 6. Environment Variables

### Backend (`.env` in root)

```env
GROQ_API_KEY=your_groq_api_key_placeholder
HF_TOKEN=your_huggingface_token_placeholder
DATABASE_URL=postgresql://postgres:password@host:port/postgres
```

### Frontend (`.env` in `client/`)

```env
VITE_API_URL=http://localhost:8000
```

---

## 7. Live Demo

* **Frontend:** [https://doc-query-ai-rag-chatbot-lemon.vercel.app/](https://doc-query-ai-rag-chatbot-lemon.vercel.app/)
* **Backend:** [https://docquery-ai-ragchatbot-production.up.railway.app/](https://docquery-ai-ragchatbot-production.up.railway.app/)
* **API Documentation:** [https://docquery-ai-ragchatbot-production.up.railway.app/docs](https://docquery-ai-ragchatbot-production.up.railway.app/docs)

---

## 8. Future Improvements

* **Hybrid Search Integration:** Combine dense semantic vector retrieval (FAISS) with sparse lexical search (BM25) for improved accuracy.
* **Additional File Formats:** Expand document parsing to support Markdown, DOCX, TXT, and Excel files.
* **WebSocket Streaming:** Move query execution status and streamed answer chunks to persistent WebSocket connections.
* **Enhanced Security:** Implement JSON Web Tokens (JWT) with secure HTTP-only cookies and token rotation.


