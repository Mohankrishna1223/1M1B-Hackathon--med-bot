import os
import uuid
from typing import Optional

from supabase import Client, create_client


def get_supabase_client() -> Optional[Client]:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SECRET_KEY")
    if not url or not key:
        return None
    return create_client(url, key)


def upload_document_to_storage(
    file_bytes: bytes,
    filename: str,
    content_type: str = "application/octet-stream",
    bucket: str = "documents",
) -> Optional[str]:
    """Uploads a document to Supabase Storage (S3-compatible) and returns the storage path."""
    client = get_supabase_client()
    if not client:
        return None

    storage_path = f"uploads/{uuid.uuid4().hex}_{filename}"
    client.storage.from_(bucket).upload(
        path=storage_path,
        file=file_bytes,
        file_options={"content-type": content_type},
    )
    return storage_path


def save_document_metadata(
    file_name: str,
    mime_type: str,
    storage_path: str,
    document_type: str = "knowledge_base",
    extracted_data: Optional[dict] = None,
    bucket: str = "documents",
) -> Optional[dict]:
    """Saves uploaded document metadata into Supabase `uploaded_documents` table."""
    client = get_supabase_client()
    if not client:
        return None

    payload = {
        "file_name": file_name,
        "mime_type": mime_type,
        "storage_bucket": bucket,
        "storage_path": storage_path,
        "document_type": document_type,
        "extracted_data": extracted_data or {},
    }
    res = client.table("uploaded_documents").insert(payload).execute()
    return res.data[0] if res.data else None


def list_documents_metadata(limit: int = 50) -> list:
    """Lists uploaded documents and their metadata from Supabase."""
    client = get_supabase_client()
    if not client:
        return []
    res = (
        client.table("uploaded_documents")
        .select("*")
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return res.data or []
