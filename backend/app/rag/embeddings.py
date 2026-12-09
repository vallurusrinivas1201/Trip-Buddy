import re
import hashlib
import math
import warnings
from typing import List, Tuple
from app.core.config import settings
from app.core.logging import logger

warnings.filterwarnings("ignore", category=FutureWarning, module="google.generativeai")

try:
    from google import genai
    _HAS_GENAI = True
except ImportError:
    _HAS_GENAI = False

EMBEDDING_DIMENSION = 768
DEFAULT_EMBEDDING_MODEL = "models/gemini-embedding-001"

def _resolve_embedding_model() -> str:
    """
    Resolves the active embedding model, automatically migrating any
    legacy 'text-embedding-004' reference to 'models/gemini-embedding-001'.
    """
    configured = settings.GEMINI_EMBEDDING_MODEL or DEFAULT_EMBEDDING_MODEL
    if "text-embedding-004" in configured:
        return DEFAULT_EMBEDDING_MODEL
    return configured

def clean_text(text: str) -> str:
    """
    Cleans raw text for embedding and chunking.
    """
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def chunk_text(text: str, chunk_size: int = 500, overlap: int = 100) -> List[str]:
    """
    Splits text into overlapping chunks.
    """
    cleaned = clean_text(text)
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks = []
    start = 0
    while start < len(cleaned):
        end = start + chunk_size
        chunk = cleaned[start:end]
        chunks.append(chunk)
        start += (chunk_size - overlap)
    return chunks

def generate_deterministic_embedding(text: str, dimension: int = EMBEDDING_DIMENSION) -> List[float]:
    """
    Deterministic pseudo-embedding for testing or offline mode.
    Maintains unit norm (cosine length = 1.0) and exact 768 dimensions.
    """
    seed_hash = hashlib.sha256(text.encode("utf-8")).digest()
    vec = []
    for i in range(dimension):
        byte_val = seed_hash[i % len(seed_hash)]
        # Generate pseudo float between -1.0 and 1.0
        val = (byte_val / 127.5) - 1.0 + (math.sin(i + (byte_val / 10.0)) * 0.1)
        vec.append(val)

    # Normalize vector to unit length
    norm = math.sqrt(sum(x * x for x in vec))
    if norm > 0:
        vec = [x / norm for x in vec]
    return vec

def get_embedding(text: str, strict: bool = False) -> List[float]:
    """
    Generates a 768-dimensional embedding using Google Gemini gemini-embedding-001.
    Uses output_dimensionality=768 to match the Supabase pgvector column specification.
    
    If strict=True, raises RuntimeError on failure instead of falling back.
    """
    cleaned = clean_text(text)
    model_name = _resolve_embedding_model()

    if settings.GEMINI_API_KEY and _HAS_GENAI:
        try:
            genai.configure(api_key=settings.GEMINI_API_KEY)
            result = genai.embed_content(
                model=model_name,
                content=cleaned,
                task_type="retrieval_document",
                output_dimensionality=EMBEDDING_DIMENSION
            )
            embedding = result.get("embedding")
            if embedding and len(embedding) == EMBEDDING_DIMENSION:
                return embedding
            elif embedding:
                logger.warning(
                    f"Gemini embedding dimension mismatch: got {len(embedding)}, expected {EMBEDDING_DIMENSION}."
                )
                if len(embedding) > EMBEDDING_DIMENSION:
                    return embedding[:EMBEDDING_DIMENSION]
        except Exception as e:
            err_str = str(e)
            logger.warning(f"Gemini API embedding call failed ({model_name}): {err_str}.")
            if strict:
                raise RuntimeError(f"Gemini embedding generation failed: {err_str}") from e

    if strict and not settings.GEMINI_API_KEY:
        raise ValueError("GEMINI_API_KEY is not configured for strict embedding generation.")

    return generate_deterministic_embedding(cleaned, EMBEDDING_DIMENSION)

def get_query_embedding(query: str, strict: bool = False) -> List[float]:
    """
    Generates a 768-dimensional embedding for retrieval queries using
    task_type='retrieval_query' and output_dimensionality=768 with gemini-embedding-001.
    """
    cleaned = clean_text(query)
    model_name = _resolve_embedding_model()

    if settings.GEMINI_API_KEY and _HAS_GENAI:
        try:
            genai.configure(api_key=settings.GEMINI_API_KEY)
            result = genai.embed_content(
                model=model_name,
                content=cleaned,
                task_type="retrieval_query",
                output_dimensionality=EMBEDDING_DIMENSION
            )
            embedding = result.get("embedding")
            if embedding and len(embedding) == EMBEDDING_DIMENSION:
                return embedding
            elif embedding:
                logger.warning(
                    f"Gemini query embedding dimension mismatch: got {len(embedding)}, expected {EMBEDDING_DIMENSION}."
                )
                if len(embedding) > EMBEDDING_DIMENSION:
                    return embedding[:EMBEDDING_DIMENSION]
        except Exception as e:
            err_str = str(e)
            logger.warning(f"Gemini query embedding call failed ({model_name}): {err_str}.")
            if strict:
                raise RuntimeError(f"Gemini query embedding generation failed: {err_str}") from e

    if strict and not settings.GEMINI_API_KEY:
        raise ValueError("GEMINI_API_KEY is not configured for strict embedding generation.")

    return generate_deterministic_embedding(cleaned, EMBEDDING_DIMENSION)

def get_query_embedding_with_status(query: str) -> Tuple[List[float], bool]:
    """
    Generates embedding and returns (embedding, is_live_model) to indicate
    whether the embedding was generated by the live model or the fallback generator.
    """
    cleaned = clean_text(query)
    model_name = _resolve_embedding_model()

    if settings.GEMINI_API_KEY and _HAS_GENAI:
        try:
            genai.configure(api_key=settings.GEMINI_API_KEY)
            result = genai.embed_content(
                model=model_name,
                content=cleaned,
                task_type="retrieval_query",
                output_dimensionality=EMBEDDING_DIMENSION
            )
            embedding = result.get("embedding")
            if embedding and len(embedding) == EMBEDDING_DIMENSION:
                return embedding, True
            elif embedding and len(embedding) > EMBEDDING_DIMENSION:
                return embedding[:EMBEDDING_DIMENSION], True
        except Exception as e:
            logger.warning(f"Gemini live query embedding call failed ({model_name}): {e}. Using fallback.")

    return generate_deterministic_embedding(cleaned, EMBEDDING_DIMENSION), False
