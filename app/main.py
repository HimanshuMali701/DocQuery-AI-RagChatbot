from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from app.api.router import api_router
from app.database.postgres_db import database
from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Perform database initialization on startup
    print("FastAPI RAG Backend starting up...")
    database.initialize_database()
    yield
    print("FastAPI RAG Backend shutting down...")

app = FastAPI(
    title="DocQuery AI API",
    description="Backend API for the DocQuery RAG chatbot application.",
    version="1.0.0",
    lifespan=lifespan
)

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    return JSONResponse(
        status_code=400,
        content={"detail": exc.errors()}
    )

# CORS middleware for potential frontend client connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include combined API routers under /api
app.include_router(api_router, prefix="/api")

@app.get("/")
def read_root():
    return {
        "app": "DocQuery AI API",
        "status": "healthy",
        "docs_url": "/docs"
    }
