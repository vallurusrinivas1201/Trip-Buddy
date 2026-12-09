"""
CLI Ingestion Script: Seeds travel documents and generates Gemini vector embeddings
into Supabase PostgreSQL pgvector table `travel_embeddings`.

Model: models/gemini-embedding-001 (768 dimensions)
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

    # Pre-flight verification BEFORE making any changes to travel_embeddings
    print("[*] Running pre-flight embedding health check...")
    try:
        probe_vec = get_embedding("Trip Buddy pre-flight embedding verification", strict=True)
        if len(probe_vec) != EMBEDDING_DIMENSION:
            raise ValueError(f"Expected {EMBEDDING_DIMENSION} dimensions, got {len(probe_vec)}")
        print(f"[+] Pre-flight embedding succeeded ({len(probe_vec)} dimensions).")
    except Exception as e:
        print(f"[-] ERROR: Pre-flight embedding generation failed: {e}")
        print("    Aborting ingestion without modifying existing travel_embeddings data.")
        sys.exit(1)

    # Fetch existing travel_documents to resolve foreign key IDs
    existing_docs_res = supabase.table("travel_documents").select("id, title").execute()
    title_to_id = {r["title"].lower().strip(): r["id"] for r in (existing_docs_res.data or [])}

    print(f"[+] Ingesting {len(SEED_DOCUMENTS)} core travel documents safely...")

    total_chunks = 0
    failed_chunks = 0

    for idx, doc in enumerate(SEED_DOCUMENTS, 1):
        norm_title = doc["title"].lower().strip()
        doc_id = title_to_id.get(norm_title)

        if not doc_id:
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
                failed_chunks += 1
                continue

        # Generate and validate all chunk vectors for this document BEFORE touching existing DB rows
        chunks = chunk_text(doc["chunk_text"], chunk_size=500, overlap=100)
        prepared_records = []
        doc_failed = False

        for chunk_idx, chunk in enumerate(chunks):
            try:
                embedding = get_embedding(chunk, strict=True)
                if len(embedding) != EMBEDDING_DIMENSION:
                    raise ValueError(f"Expected {EMBEDDING_DIMENSION} dimensions, got {len(embedding)}")

                prepared_records.append({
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
                })
                time.sleep(0.1)
            except Exception as e:
                logger.error(f"Error embedding chunk for '{doc['title']}': {e}")
                print(f"        [!] Embedding error on chunk {chunk_idx + 1} of '{doc['title']}': {e}")
                failed_chunks += 1
                doc_failed = True
                break

        if doc_failed or not prepared_records:
            print(f"    [{idx}/{len(SEED_DOCUMENTS)}] Skipped replacing '{doc['title']}' (existing data preserved)")
            continue

        # Safe replace: fetch old IDs -> insert new verified records -> delete only old IDs
        try:
            old_res = supabase.table("travel_embeddings").select("id").eq("document_id", doc_id).execute()
            old_ids = [r["id"] for r in (old_res.data or []) if r.get("id")]

            supabase.table("travel_embeddings").insert(prepared_records).execute()

            if old_ids:
                supabase.table("travel_embeddings").delete().in_("id", old_ids).execute()

            total_chunks += len(prepared_records)
            print(f"    [{idx}/{len(SEED_DOCUMENTS)}] Ingested '{doc['title']}' ({len(prepared_records)} chunks embedded)")
        except Exception as e:
            logger.error(f"Database error storing embeddings for '{doc['title']}': {e}")
            print(f"    [-] Database error for '{doc['title']}': {e}")
            failed_chunks += len(prepared_records)

    print("====================================================================")
    if total_chunks == 0 or failed_chunks > 0:
        print(f"[-] Ingestion finished with errors!")
        print(f"    Total chunks embedded into pgvector: {total_chunks}")
        print(f"    Failed chunks: {failed_chunks}")
        print("====================================================================")
        sys.exit(1)

    print(f"[+] Ingestion complete!")
    print(f"    Total chunks embedded into pgvector: {total_chunks}")
    print(f"    Failed chunks: {failed_chunks}")
    print("====================================================================")


if __name__ == "__main__":
    ingest_all_documents()
