import os
import io
import uuid
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from pinecone import Pinecone
from pydantic import BaseModel
from pypdf import PdfReader
import voyageai

from agents.document_ocr import extract_prescription
from agents.order_delivery import create_order, get_order_status
from agents.pharmacy_discovery import discover_pharmacies
from agents.prescription_validation import validate_prescription
from agents.supervisor import get_thread_state, run_supervisor
from services.supabase_client import (
    list_documents_metadata,
    save_document_metadata,
    upload_document_to_storage,
)

# Load environment variables from root .env
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
VOYAGE_API_KEY = os.getenv("voyage_apikey") or os.getenv("VOYAGE_API_KEY")
VOYAGE_EMBEDDING_MODEL = os.getenv("VOYAGE_EMBEDDING_MODEL", "voyage-3")
PINECONE_API_KEY = os.getenv("PINECONE_API_KEY")
PINECONE_INDEX_NAME = os.getenv("PINECONE_INDEX_NAME", "medicare-rag-index")
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*").split(",")

app = FastAPI(title="Juno Medicare RAG Backend", version="1.0.0")

allowed_origins = [origin.strip() for origin in CORS_ORIGINS if origin.strip()]
if "*" in allowed_origins:
    allowed_origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False if "*" in allowed_origins else True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_clients():
    if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY is not configured in .env")
    if not VOYAGE_API_KEY:
        raise HTTPException(status_code=500, detail="voyage_apikey is not configured in .env")
    if not PINECONE_API_KEY or PINECONE_API_KEY == "your_pinecone_api_key_here":
        raise HTTPException(status_code=500, detail="PINECONE_API_KEY is not configured in .env")

    gemini_client = genai.Client(api_key=GEMINI_API_KEY)
    voyage_client = voyageai.Client(api_key=VOYAGE_API_KEY)
    pc = Pinecone(api_key=PINECONE_API_KEY)
    index = pc.Index(PINECONE_INDEX_NAME)
    return gemini_client, voyage_client, index


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 150) -> List[str]:
    chunks = []
    start = 0
    text = text.strip()
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap
    return [c.strip() for c in chunks if c.strip()]


class ChatRequest(BaseModel):
    query: str
    top_k: Optional[int] = 5


class ChatResponse(BaseModel):
    answer: str
    sources: List[str]


class OrchestrateRequest(BaseModel):
    query: str
    sector: Optional[str] = "healthcare"
    thread_id: Optional[str] = "default"


class ValidatePrescriptionRequest(BaseModel):
    medicines: List[dict]
    patient_age: Optional[int] = None
    allergies: Optional[List[str]] = None
    conditions: Optional[List[str]] = None


class PharmacySearchRequest(BaseModel):
    medicines: List[str]
    pincode: Optional[str] = None
    max_distance_km: Optional[float] = 10.0


class OrderRequest(BaseModel):
    pharmacy_id: str
    pharmacy_name: str
    medicines: List[dict]
    patient_name: str
    delivery_address: str
    human_approved: bool = False


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Juno Medicare RAG Backend"}


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")

    gemini_client, voyage_client, index = get_clients()

    contexts = []
    sources = []
    try:
        # 1. Embed the user query using Voyage AI
        embed_result = voyage_client.embed(
            [request.query],
            model=VOYAGE_EMBEDDING_MODEL,
            input_type="query",
        )
        query_vector = embed_result.embeddings[0]

        # 2. Query Pinecone for relevant Medicare context
        search_results = index.query(
            vector=query_vector,
            top_k=request.top_k,
            include_metadata=True,
        )

        for match in search_results.get("matches", []):
            metadata = match.get("metadata", {})
            text = metadata.get("text", "")
            source = metadata.get("source", "unknown")
            if text:
                contexts.append(text)
            if source not in sources:
                sources.append(source)
    except Exception:
        # Fallback to direct Gemini response if Pinecone/Voyage fails
        pass

    context_block = "\n\n---\n\n".join(contexts) if contexts else "No relevant Medicare documents found."

    # 3. Generate answer using Gemini
    prompt = (
        "You are Juno, a helpful and accurate Medicare assistant. "
        "Answer the user's question using ONLY the provided Medicare context below. "
        "If the answer is not in the context, clearly say you don't have that information in the current Medicare knowledge base.\n\n"
        f"Context:\n{context_block}\n\n"
        f"User Question: {request.query}\n\n"
        "Answer:"
    )

    response = gemini_client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
    )

    return ChatResponse(answer=response.text, sources=sources)


@app.post("/ingest")
async def ingest_document(file: UploadFile = File(...)):
    _, voyage_client, index = get_clients()
    content = await file.read()

    if file.filename.lower().endswith(".pdf"):
        reader = PdfReader(io.BytesIO(content))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    elif file.filename.lower().endswith((".txt", ".md")):
        text = content.decode("utf-8", errors="ignore")
    else:
        raise HTTPException(status_code=400, detail="Only .pdf, .txt, and .md files are supported.")

    chunks = chunk_text(text)
    if not chunks:
        raise HTTPException(status_code=400, detail="No text could be extracted from the file.")

    # Embed chunks with Voyage AI
    embed_result = voyage_client.embed(
        chunks,
        model=VOYAGE_EMBEDDING_MODEL,
        input_type="document",
    )

    vectors = []
    for i, (chunk, embedding) in enumerate(zip(chunks, embed_result.embeddings)):
        vectors.append({
            "id": f"{file.filename}-{uuid.uuid4().hex[:8]}-{i}",
            "values": embedding,
            "metadata": {
                "text": chunk,
                "source": file.filename,
            },
        })

    # Upsert in batches of 100
    batch_size = 100
    for i in range(0, len(vectors), batch_size):
        index.upsert(vectors=vectors[i : i + batch_size])

    storage_path = None
    try:
        storage_path = upload_document_to_storage(
            file_bytes=content,
            filename=file.filename,
            content_type=file.content_type or "application/octet-stream",
        )
        if storage_path:
            save_document_metadata(
                file_name=file.filename,
                mime_type=file.content_type or "application/octet-stream",
                storage_path=storage_path,
                document_type="knowledge_base",
                extracted_data={"chunks_ingested": len(chunks)},
            )
    except Exception:
        pass

    return {
        "status": "success",
        "filename": file.filename,
        "chunks_ingested": len(chunks),
        "storage_path": storage_path,
    }


@app.post("/orchestrate")
def orchestrate(request: OrchestrateRequest):
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty.")
    result = run_supervisor(
        query=request.query,
        sector=request.sector or "healthcare",
        thread_id=request.thread_id or "default",
    )
    return result


@app.get("/state/{thread_id}")
def read_thread_state(thread_id: str):
    state = get_thread_state(thread_id)
    if not state:
        raise HTTPException(status_code=404, detail="No saved state found for this thread_id.")
    return state


@app.post("/ocr")
async def ocr_prescription(file: UploadFile = File(...)):
    allowed_types = {
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp",
        "application/pdf",
    }
    content_type = (file.content_type or "").lower()
    if content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Upload PNG, JPG, WEBP, or PDF.",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    return extract_prescription(file_bytes=file_bytes, mime_type=content_type)


@app.get("/documents")
def get_documents(limit: int = 50):
    return {"documents": list_documents_metadata(limit=limit)}


@app.post("/validate-prescription")
def validate_prescription_endpoint(request: ValidatePrescriptionRequest):
    if not request.medicines:
        raise HTTPException(status_code=400, detail="Medicines list cannot be empty.")
    return validate_prescription(
        medicines=request.medicines,
        patient_age=request.patient_age,
        allergies=request.allergies,
        conditions=request.conditions,
    )


@app.post("/pharmacies/search")
def search_pharmacies(request: PharmacySearchRequest):
    if not request.medicines:
        raise HTTPException(status_code=400, detail="Medicines list cannot be empty.")
    return discover_pharmacies(
        medicines=request.medicines,
        pincode=request.pincode,
        max_distance_km=request.max_distance_km or 10.0,
    )


@app.post("/orders")
def place_order(request: OrderRequest):
    if not request.medicines:
        raise HTTPException(status_code=400, detail="Medicines list cannot be empty.")
    return create_order(
        pharmacy_id=request.pharmacy_id,
        pharmacy_name=request.pharmacy_name,
        medicines=request.medicines,
        patient_name=request.patient_name,
        delivery_address=request.delivery_address,
        human_approved=request.human_approved,
    )


@app.get("/orders/{order_id}")
def read_order(order_id: str):
    order = get_order_status(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    return order


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("main:app", host=host, port=port, reload=True)
