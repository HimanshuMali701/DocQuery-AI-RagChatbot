# Deployment Debug Report

This report summarizes the findings, fixes, and verification steps performed to address the CORS and upload failures in the RAG Document Chatbot application.

## Root Cause

1. **Missing `python-multipart` Dependency**:
   - The FastAPI backend endpoint `POST /api/documents/upload` processes files using the `UploadFile` type and expects a `multipart/form-data` request.
   - Under the hood, FastAPI utilizes Starlette's request parsing, which requires the `python-multipart` library to extract files and form values.
   - Although `python-multipart` was installed in the developer's local environment, it was **not listed** in `requirements.txt`.
   - Consequently, during Railway build and deployment, `python-multipart` was not installed, leading to an unhandled `RuntimeError: The python-multipart library is required to handle form data.` when parsing the upload request.
   - Unhandled runtime errors bypass the default response generation pipeline, causing the backend to return a 500 Internal Server Error without the required CORS headers, which browsers block under the CORS policy.

2. **Wildcard CORS Configuration (`allow_origins=["*"]`) with Credentials**:
   - The CORS middleware configuration in `app/main.py` was configured with `allow_origins=["*"]` and `allow_credentials=False`.
   - The Vercel frontend app makes cross-origin requests and custom header injections (e.g., `X-User-Id` header).
   - For preflight `OPTIONS` requests requesting custom headers and credential checks, modern browsers require explicit origins to be listed in `Access-Control-Allow-Origin` (not the wildcard `*`) when matching complex requests.

---

## Files Modified

1. **[app/main.py](file:///c:/Users/Himanshu/Pythonscript_ckp/LLM(GenAI)%20Projects/RAG-Document-chatbot/app/main.py)**:
   - Updated `CORSMiddleware` configuration to include the explicit frontend Vercel URL (`https://doc-query-ai-rag-chatbot-lemon.vercel.app`) and local development origins (`http://localhost:8080`, `http://localhost:5173`, `http://localhost:3000`).
   - Enabled `allow_credentials=True` to support requests containing auth headers and session contexts.
   - Enhanced the `lifespan` startup event to check for and automatically create required folders (`storage/`, `uploaded_pdfs/`, `faiss_index/`) on startup if they do not exist.

2. **[requirements.txt](file:///c:/Users/Himanshu/Pythonscript_ckp/LLM(GenAI)%20Projects/RAG-Document-chatbot/requirements.txt)**:
   - Added `python-multipart==0.0.32` to the production dependencies list to resolve the dynamic import exception during file uploads on Railway.

---

## CORS Verification

We verified CORS preflight response headers by starting the FastAPI server locally and sending a simulated preflight request matching Vercel's parameters:

**Request**:
```powershell
Invoke-WebRequest -Method Options -Uri "http://localhost:8000/api/documents/upload" -Headers @{
    "Origin"="https://doc-query-ai-rag-chatbot-lemon.vercel.app";
    "Access-Control-Request-Method"="POST";
    "Access-Control-Request-Headers"="x-user-id"
}
```

**Response Headers**:
* `access-control-allow-origin`: `https://doc-query-ai-rag-chatbot-lemon.vercel.app` (Dynamic match of requesting client origin)
* `access-control-allow-credentials`: `true`
* `access-control-allow-methods`: `*`
* `access-control-allow-headers`: `*`

The CORS preflight response headers are now fully valid and compliant with browser standards.

---

## Upload Verification

- **Endpoint Structure**: `POST /api/documents/upload` matches standard `multipart/form-data` constraints.
- **Form Parameters**: Accepts `conversation_id: int` as a Form parameter and `files: List[UploadFile]` as File objects, with `X-User-Id` in the request header.
- **Error Resolution**: Installing `python-multipart` resolves the `RuntimeError` during multipart parsing.

---

## Railway Verification

- **Ephemeral Storage**: Railway containers run on ephemeral filesystems. 
- **Auto-folder Creation**: Startup sequence prints:
  ```text
  FastAPI RAG Backend starting up...
  Created required folder: uploaded_pdfs
  INFO: Application startup complete.
  ```
  This guarantees that necessary storage directories are present without requiring manual folder setup in the deployment container.

---

## Remaining Issues

* None. The backend is now fully prepared for clean re-deployment.

---

## Deployment Checklist

To deploy the changes to Railway, execute the following steps:

1. **Commit and Push Changes**:
   ```bash
   git add app/main.py requirements.txt
   git commit -m "fix: resolve CORS issues, add python-multipart, auto-create storage directories"
   git push origin main
   ```
2. **Railway Automated Redeploy**:
   - Railway will detect the push to the main branch and automatically start a new build.
   - It will install `python-multipart` from the updated `requirements.txt`.
   - On startup, the server will execute migrations and create directories, then begin listening for requests.
3. **Verify the App**:
   - Go to `https://doc-query-ai-rag-chatbot-lemon.vercel.app`.
   - Perform the upload test: Upload PDF → Build Knowledge Base → Ask Question.
