import os
import uuid
from datetime import datetime, timedelta, timezone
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


def save_chat_turn(
    thread_id: str,
    user_message: str,
    assistant_message: str,
    sources: Optional[list] = None,
) -> None:
    """Updates session_context and stores 1 turn record in conversation_history."""
    client = get_supabase_client()
    if not client:
        return

    client.table("session_context").upsert(
        {
            "thread_id": thread_id,
            "state_payload": {
                "last_user_query": user_message,
                "last_assistant_response": assistant_message,
                "sources": sources or [],
            },
        },
        on_conflict="thread_id",
    ).execute()

    client.table("conversation_history").insert({
        "thread_id": thread_id,
        "user_query": user_message,
        "assistant_response": assistant_message,
        "sources": sources or [],
    }).execute()


def get_recent_history(thread_id: str, limit: int = 6) -> list:
    """Fetches the last `limit` turns from conversation_history for context window."""
    client = get_supabase_client()
    if not client:
        return []
    res = (
        client.table("conversation_history")
        .select("user_query, assistant_response")
        .eq("thread_id", thread_id)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    rows = res.data or []
    rows.reverse()
    return rows


def delete_chat_history(thread_id: str) -> dict:
    """Deletes conversation_history and session_context for a given thread_id."""
    client = get_supabase_client()
    if not client:
        return {"status": "skipped", "reason": "Supabase not configured"}

    client.table("conversation_history").delete().eq("thread_id", thread_id).execute()
    client.table("session_context").delete().eq("thread_id", thread_id).execute()
    return {"status": "deleted", "thread_id": thread_id}


def archive_expired_session_context(thread_id: str, threshold_minutes: int = 30) -> dict:
    """
    If session_context for `thread_id` is older than `threshold_minutes`,
    moves its context messages into `messages` and removes it from `session_context`.
    """
    client = get_supabase_client()
    if not client:
        return {"archived": False, "reason": "Supabase not configured"}

    res = client.table("session_context").select("*").eq("thread_id", thread_id).execute()
    if not res.data:
        return {"archived": False, "reason": "No active session_context"}

    session_row = res.data[0]
    updated_at_str = session_row.get("updated_at")
    if not updated_at_str:
        return {"archived": False, "reason": "Missing updated_at"}

    updated_at = datetime.fromisoformat(updated_at_str.replace("Z", "+00:00"))
    if datetime.now(timezone.utc) - updated_at < timedelta(minutes=threshold_minutes):
        return {"archived": False, "reason": "Session within threshold"}

    payload = session_row.get("state_payload") or {}
    conv_res = (
        client.table("conversations")
        .upsert({"thread_id": thread_id, "title": (payload.get("last_user_query") or "Archived")[:60]}, on_conflict="thread_id")
        .execute()
    )
    if conv_res.data:
        conv_id = conv_res.data[0]["id"]
        msgs = []
        if payload.get("last_user_query"):
            msgs.append({"conversation_id": conv_id, "role": "user", "content": payload["last_user_query"], "sources": []})
        if payload.get("last_assistant_response"):
            msgs.append({"conversation_id": conv_id, "role": "assistant", "content": payload["last_assistant_response"], "sources": payload.get("sources") or []})
        if msgs:
            client.table("messages").insert(msgs).execute()

    client.table("session_context").delete().eq("thread_id", thread_id).execute()
    return {"archived": True, "thread_id": thread_id}


def save_watchdog_log(
    method: str,
    path: str,
    status_code: int,
    duration_ms: float,
    client_ip: str = "unknown",
) -> None:
    """Stores a watchdog request log entry in Supabase `watchdog_logs`."""
    client = get_supabase_client()
    if not client:
        return
    client.table("watchdog_logs").insert({
        "method": method,
        "path": path,
        "status_code": status_code,
        "duration_ms": duration_ms,
        "client_ip": client_ip,
    }).execute()


def list_watchdog_logs(limit: int = 50) -> list:
    """Fetches recent watchdog request logs from Supabase."""
    client = get_supabase_client()
    if not client:
        return []
    res = (
        client.table("watchdog_logs")
        .select("*")
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    return res.data or []
