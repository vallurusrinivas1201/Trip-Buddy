import pytest
from app.rag.embeddings import (
    chunk_text,
    clean_text,
    generate_deterministic_embedding,
    get_embedding,
    get_query_embedding,
    get_query_embedding_with_status,
    _resolve_embedding_model,
    EMBEDDING_DIMENSION
)
from app.rag.retriever import TravelRetriever
from app.rag.vector_store import VectorStore

def test_chunking_and_text_cleaning():
    raw_text = "   Kerala   backwaters    offer wonderful houseboat   journeys.   "
    cleaned = clean_text(raw_text)
    assert cleaned == "Kerala backwaters offer wonderful houseboat journeys."

    long_text = "Word " * 200  # 1000 chars
    chunks = chunk_text(long_text, chunk_size=300, overlap=50)
    assert len(chunks) > 1
    for chunk in chunks:
        assert len(chunk) <= 300

def test_embedding_dimensions_match_pgvector():
    vec = generate_deterministic_embedding("Alleppey houseboat backwaters cruise")
    assert len(vec) == EMBEDDING_DIMENSION
    assert len(vec) == 768

def test_model_resolution_migrates_legacy():
    # If legacy text-embedding-004 is configured, it auto-migrates to gemini-embedding-001
    model = _resolve_embedding_model()
    assert "text-embedding-004" not in model
    assert "gemini-embedding-001" in model

def test_get_embedding_dimensions():
    # Both document and query embeddings must produce exactly 768 dimensions
    doc_vec = get_embedding("Kerala backwaters luxury houseboat cruise")
    assert len(doc_vec) == 768

    query_vec = get_query_embedding("houseboat cruise in backwaters")
    assert len(query_vec) == 768

def test_get_query_embedding_with_status():
    vec, is_live = get_query_embedding_with_status("historic monuments of Hyderabad")
    assert len(vec) == 768
    assert isinstance(is_live, bool)

def test_grounded_rag_retrieval_kerala():
    # Test vector search for Kerala
    docs = VectorStore.similarity_search(
        query="Alleppey houseboat backwaters Vembanad lake",
        destination="Kerala",
        top_k=3
    )

    assert len(docs) > 0
    assert any("Kerala" in d.destination for d in docs)
    # Check that verified provenance exists
    for doc in docs:
        assert doc.source_url.startswith("https://")
        assert doc.title != ""
        assert doc.similarity >= 0.0

def test_rag_retrieval_hyderabad():
    docs = VectorStore.similarity_search(
        query="Charminar and famous biryani",
        destination="Hyderabad",
        top_k=2
    )
    assert len(docs) > 0
    assert any("Hyderabad" in d.destination for d in docs)

def test_query_rewriting():
    query = TravelRetriever.rewrite_query(
        destination="Kerala",
        interests=["Nature", "Adventure"],
        food_preferences=["Vegetarian", "Local Food"],
        special_instruction="make it budget friendly"
    )
    assert "Kerala" in query
    assert "Nature" in query or "Adventure" in query
    assert "budget" in query
