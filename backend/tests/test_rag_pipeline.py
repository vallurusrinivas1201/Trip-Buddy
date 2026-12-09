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


def test_live_genai_client_embedding_and_strict_errors(monkeypatch):
    from app.rag import embeddings
    from app.core.config import settings

    calls = []

    class FakeEmbeddingObj:
        def __init__(self, values):
            self.values = values

    class FakeResponse:
        def __init__(self, values):
            self.embeddings = [FakeEmbeddingObj(values)]

    class FakeModels:
        def embed_content(self, *, model, contents, config):
            calls.append((model, contents, config.task_type, config.output_dimensionality))
            return FakeResponse([0.01] * 768)

    class FakeClient:
        def __init__(self, api_key):
            self.api_key = api_key
            self.models = FakeModels()

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(embeddings, "_HAS_GENAI", True)
    monkeypatch.setattr(embeddings.genai, "Client", FakeClient)

    doc_vec = get_embedding("Charminar heritage tour", strict=True)
    assert len(doc_vec) == 768
    assert calls[-1][2] == "RETRIEVAL_DOCUMENT"
    assert calls[-1][3] == 768

    q_vec, is_live = get_query_embedding_with_status("Charminar heritage")
    assert len(q_vec) == 768
    assert is_live is True
    assert calls[-1][2] == "RETRIEVAL_QUERY"

    # Strict mode raises when embedding dimension is wrong
    class BadDimModels:
        def embed_content(self, *, model, contents, config):
            return FakeResponse([0.1] * 128)

    class BadDimClient:
        def __init__(self, api_key):
            self.models = BadDimModels()

    monkeypatch.setattr(embeddings.genai, "Client", BadDimClient)
    with pytest.raises(RuntimeError, match="dimension mismatch"):
        get_embedding("Charminar", strict=True)


def test_ingest_documents_aborts_before_modifying_db_when_preflight_fails(monkeypatch):
    import scripts.ingest_documents as ingest_mod
    from app.core.config import settings

    db_calls = []

    class GuardSupabase:
        def table(self, name):
            db_calls.append(name)
            raise AssertionError("Database should not be queried or deleted if preflight embedding fails!")

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-fake-key")
    monkeypatch.setattr(ingest_mod, "get_supabase_admin_client", lambda: GuardSupabase())
    monkeypatch.setattr(ingest_mod, "get_embedding", lambda text, strict=False: (_ for _ in ()).throw(RuntimeError("API down")))

    with pytest.raises(SystemExit) as exc_info:
        ingest_mod.ingest_all_documents()

    assert exc_info.value.code == 1
    assert db_calls == []
