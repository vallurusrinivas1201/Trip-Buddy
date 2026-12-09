import math
from typing import List, Optional
from app.schemas.rag import RetrievedDocument
from app.database.supabase_client import get_supabase_admin_client
from app.rag.embeddings import get_query_embedding_with_status, generate_deterministic_embedding
from app.rag.documents_data import SEED_DOCUMENTS
from app.core.logging import logger

def cosine_similarity(v1: List[float], v2: List[float]) -> float:
    dot = sum(a * b for a, b in zip(v1, v2))
    norm1 = math.sqrt(sum(a * a for a in v1))
    norm2 = math.sqrt(sum(b * b for b in v2))
    if norm1 == 0 or norm2 == 0:
        return 0.0
    return dot / (norm1 * norm2)

class VectorStore:
    """
    Manages vector similarity retrieval using Supabase pgvector RPC
    with seamless in-memory fallback.
    """

    @classmethod
    def similarity_search(
        cls,
        query: str,
        destination: Optional[str] = None,
        category: Optional[str] = None,
        top_k: int = 5,
        threshold: float = 0.1
    ) -> List[RetrievedDocument]:
        query_embedding, is_live_model = get_query_embedding_with_status(query)
        supabase = get_supabase_admin_client()

        # 1. Try Supabase pgvector RPC search if live model generated genuine embeddings
        if supabase and is_live_model:
            try:
                rpc_params = {
                    "query_embedding": query_embedding,
                    "match_threshold": threshold,
                    "match_count": top_k,
                    "filter_destination": destination.lower().strip() if destination else None,
                    "filter_category": category.lower().strip() if category else None
                }
                res = supabase.rpc("match_travel_embeddings", rpc_params).execute()
                if res.data and len(res.data) > 0:
                    documents = []
                    for row in res.data:
                        documents.append(RetrievedDocument(
                            id=row.get("id"),
                            title=row.get("title", "Travel Guide"),
                            source_url=row.get("source_url", "https://incredibleindia.gov.in"),
                            destination=row.get("destination", destination or "India"),
                            category=row.get("category", category or "general"),
                            chunk_text=row.get("chunk_text", ""),
                            similarity=round(float(row.get("similarity", 0.0)), 4),
                            metadata=row.get("metadata", {})
                        ))
                    logger.info(f"Retrieved {len(documents)} documents via Supabase pgvector RPC for query '{query}'.")
                    return documents
                else:
                    logger.info(
                        f"Supabase pgvector RPC returned 0 matches for query '{query}' (destination={destination}, threshold={threshold}). "
                        f"Falling back to in-memory grounded search."
                    )
            except Exception as e:
                logger.warning(f"Supabase pgvector RPC search failed: {str(e)}. Falling back to in-memory search.")
        elif not is_live_model:
            logger.info(
                f"Live embedding model unavailable for query '{query}'. Falling back to in-memory grounded search."
            )

        # 2. In-Memory Grounded Knowledge Base Fallback
        matched: List[RetrievedDocument] = []
        dest_norm = destination.lower().strip() if destination else None

        for doc in SEED_DOCUMENTS:
            if dest_norm and dest_norm not in doc["destination"].lower():
                continue
            if category and category.lower() != doc["category"].lower():
                continue

            doc_embedding = generate_deterministic_embedding(doc["chunk_text"])
            sim = cosine_similarity(query_embedding, doc_embedding)

            # Match keywords for higher relevance boost in offline/fallback mode
            q_lower = query.lower()
            matching_terms = [t for t in q_lower.split() if len(t) > 3 and t in doc["chunk_text"].lower()]
            if matching_terms:
                sim = min(1.0, sim + 0.4 + (0.05 * len(matching_terms)))

            if sim >= threshold:
                matched.append(RetrievedDocument(
                    title=doc["title"],
                    source_url=doc["source_url"],
                    destination=doc["destination"],
                    category=doc["category"],
                    chunk_text=doc["chunk_text"],
                    similarity=round(sim, 3),
                    metadata=doc.get("metadata", {})
                ))

        # Sort by similarity descending
        matched.sort(key=lambda d: d.similarity, reverse=True)
        return matched[:top_k]
