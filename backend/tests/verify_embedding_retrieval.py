import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.rag.vector_store import VectorStore
from app.rag.embeddings import get_embedding, get_query_embedding, EMBEDDING_DIMENSION

def verify_all():
    print("=" * 60)
    print("Trip Buddy RAG Vector Retrieval Verification")
    print("=" * 60)

    # 1. Dimension Verification
    doc_vec = get_embedding("Serene backwaters of Alleppey Kerala with houseboats")
    query_vec = get_query_embedding("houseboat cruise in backwaters")
    print(f"[+] Document embedding dimension: {len(doc_vec)} (Expected: {EMBEDDING_DIMENSION})")
    print(f"[+] Query embedding dimension: {len(query_vec)} (Expected: {EMBEDDING_DIMENSION})")
    assert len(doc_vec) == EMBEDDING_DIMENSION, f"Expected {EMBEDDING_DIMENSION}, got {len(doc_vec)}"
    assert len(query_vec) == EMBEDDING_DIMENSION, f"Expected {EMBEDDING_DIMENSION}, got {len(query_vec)}"

    # 2. Similarity Search Queries
    test_cases = [
        ("houseboat cruise in backwaters", "Kerala"),
        ("best beaches and Portuguese forts", "Goa"),
        ("Charminar and famous biryani", "Hyderabad"),
        ("toy train botanical gardens", "Ooty"),
        ("microbreweries and masala dosa", "Bengaluru")
    ]

    for q, dest in test_cases:
        results = VectorStore.similarity_search(query=q, destination=dest, top_k=2)
        print(f"\n--- Query: '{q}' | Destination Filter: '{dest}' ---")
        print(f"Results Count: {len(results)}")
        for idx, r in enumerate(results, 1):
            print(f"  {idx}. [{r.similarity:.4f}] {r.title} ({r.destination} - {r.category})")
            print(f"     Excerpt: {r.chunk_text[:100]}...")
            assert r.destination.lower() == dest.lower()

    print("\n" + "=" * 60)
    print("[+] All verification checks passed successfully!")
    print("=" * 60)

if __name__ == "__main__":
    verify_all()
