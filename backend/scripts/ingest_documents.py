"""
CLI Ingestion Script: Seeds travel documents and generates Gemini vector embeddings
into Supabase PostgreSQL pgvector table `travel_embeddings`.

Model: gemini-embedding-001 (768 dimensions)
Usage:
    python backend/scripts/ingest_documents.py
"""

import sys
import os
import time
from uuid import uuid4

# Ensure backend root is in PYTHONPATH
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.database.supabase_client import get_supabase_admin_client
from app.rag.documents_data import SEED_DOCUMENTS
from app.rag.embeddings import chunk_text, get_embedding, EMBEDDING_DIMENSION, _resolve_embedding_model
from app.core.config import settings
from app.core.logging import logger

def ingest_all_documents():
    print("====================================================================")
    print("Trip Buddy Knowledge Base Ingestion Engine")
    print("====================================================================")
    print(f"[*] Embedding Model: {_resolve_embedding_model()}")
    print(f"[*] Target Dimension: {EMBEDDING_DIMENSION}")

    supabase = get_supabase_admin_client()
    if not supabase:
        print("[-] Notice: Supabase credentials not found in environment.")
        print("    Documents are validated and available via built-in in-memory fallback.")
        print("    To ingest into Supabase cloud, configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.")
        return

    if not settings.GEMINI_API_KEY:
        print("[-] ERROR: GEMINI_API_KEY is not configured in backend/.env.")
        print("    Cannot generate genuine vector embeddings for pgvector.")
        sys.exit(1)

    print(f"[+] Connected to Supabase. Clearing existing embeddings to prevent model mixing...")
    try:
        # Delete existing embeddings to guarantee a fresh single-model index
        del_res = supabase.table("travel_embeddings").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        print(f"[+] Cleared existing travel_embeddings table.")
    except Exception as e:
        print(f"[!] Warning clearing travel_embeddings: {e}")

    # Fetch existing travel_documents to resolve foreign key IDs
    existing_docs_res = supabase.table("travel_documents").select("id, title").execute()
    title_to_id = {r["title"].lower().strip(): r["id"] for r in (existing_docs_res.data or [])}

    print(f"[+] Ingesting {len(SEED_DOCUMENTS)} core travel documents...")

    total_chunks = 0
    failed_chunks = 0

    for idx, doc in enumerate(SEED_DOCUMENTS, 1):
        norm_title = doc["title"].lower().strip()
        doc_id = title_to_id.get(norm_title)

        if not doc_id:
            # Document record does not exist in Supabase yet, insert it
            doc_id = str(uuid4())
            doc_record = {
                "id": doc_id,
                "title": doc["title"],
                "source_url": doc["source_url"],
                "destination": doc["destination"],
                "category": doc["category"],
                "metadata": doc.get("metadata", {})
            }
            try:
                supabase.table("travel_documents").insert(doc_record).execute()
                title_to_id[norm_title] = doc_id
            except Exception as e:
                logger.error(f"Error inserting document '{doc['title']}': {e}")
                print(f"    [-] Failed to insert document record: {doc['title']} ({e})")
                continue

        # Chunk and embed
        chunks = chunk_text(doc["chunk_text"], chunk_size=500, overlap=100)
        doc_chunk_count = 0

        for chunk_idx, chunk in enumerate(chunks):
            try:
                # Use strict=True to prevent inserting fallback vectors into Supabase
                embedding = get_embedding(chunk, strict=True)
                if len(embedding) != EMBEDDING_DIMENSION:
                    raise ValueError(f"Expected {EMBEDDING_DIMENSION} dimensions, got {len(embedding)}")

                embedding_record = {
                    "id": str(uuid4()),
                    "document_id": doc_id,
                    "chunk_text": chunk,
                    "embedding": embedding,
                    "metadata": {
                        "title": doc["title"],
                        "destination": doc["destination"],
                        "category": doc["category"],
                        "chunk_index": chunk_idx,
                        "source_url": doc["source_url"]
                    }
                }
                supabase.table("travel_embeddings").insert(embedding_record).execute()
                total_chunks += 1
                doc_chunk_count += 1
                # Small sleep to be courteous with rate limits
                time.sleep(0.1)
            except Exception as e:
                logger.error(f"Error embedding chunk for '{doc['title']}': {e}")
                print(f"        [!] Embedding error on chunk {chunk_idx + 1} of '{doc['title']}': {e}")
                failed_chunks += 1

        print(f"    [{idx}/{len(SEED_DOCUMENTS)}] Ingested '{doc['title']}' ({doc_chunk_count} chunks embedded)")

    print("====================================================================")
    print(f"[+] Ingestion complete!")
    print(f"    Total chunks embedded into pgvector: {total_chunks}")
    print(f"    Failed chunks: {failed_chunks}")
    print("====================================================================")

if __name__ == "__main__":
    ingest_all_documents()
