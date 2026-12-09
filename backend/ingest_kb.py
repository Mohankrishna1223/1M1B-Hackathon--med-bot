import os
import uuid

from dotenv import load_dotenv
from pinecone import Pinecone
from pypdf import PdfReader
import voyageai

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))

KB_DIR = os.path.join(os.path.dirname(__file__), "..", "knowledge_base")


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 150):
    chunks = []
    start = 0
    text = text.strip()
    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap
    return [c.strip() for c in chunks if c.strip()]


def main():
    voyage_key = os.getenv("voyage_apikey") or os.getenv("VOYAGE_API_KEY")
    pinecone_key = os.getenv("PINECONE_API_KEY")
    index_name = os.getenv("PINECONE_INDEX_NAME", "medicare-rag-index")
    model = os.getenv("VOYAGE_EMBEDDING_MODEL", "voyage-3")

    if not voyage_key or not pinecone_key or pinecone_key == "your_pinecone_api_key_here":
        print("Error: Ensure voyage_apikey and PINECONE_API_KEY are set in .env")
        return

    voyage_client = voyageai.Client(api_key=voyage_key)
    pc = Pinecone(api_key=pinecone_key)
    index = pc.Index(index_name)

    for filename in os.listdir(KB_DIR):
        filepath = os.path.join(KB_DIR, filename)
        if not os.path.isfile(filepath):
            continue

        if filename.lower().endswith(".pdf"):
            reader = PdfReader(filepath)
            text = "\n".join(page.extract_text() or "" for page in reader.pages)
        elif filename.lower().endswith((".txt", ".md")):
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()
        else:
            continue

        chunks = chunk_text(text)
        if not chunks:
            continue

        embed_result = voyage_client.embed(chunks, model=model, input_type="document")
        vectors = [
            {
                "id": f"{filename}-{uuid.uuid4().hex[:8]}-{i}",
                "values": emb,
                "metadata": {"text": chunk, "source": filename},
            }
            for i, (chunk, emb) in enumerate(zip(chunks, embed_result.embeddings))
        ]
        index.upsert(vectors=vectors)
        print(f"Ingested {len(vectors)} chunks from {filename}")


if __name__ == "__main__":
    main()
