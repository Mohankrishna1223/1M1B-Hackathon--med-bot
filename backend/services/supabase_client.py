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
