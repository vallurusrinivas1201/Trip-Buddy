import re
import time
import hashlib
import math
import warnings
from typing import List, Tuple, Optional
from app.core.config import settings
from app.core.logging import logger

warnings.filterwarnings("ignore", category=FutureWarning, module="google.generativeai")

try:
    from google import genai
    from google.genai import types
    _HAS_GENAI = True
except ImportError:
    genai = None  # type: ignore
    types = None  # type: ignore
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
    """Cleans raw text for embedding and chunking."""
    text = re.sub(r'\s+', ' ', text)
    return text.strip()


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 100) -> List[str]:
    """Splits text into overlapping chunks."""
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
        val = (byte_val / 127.5) - 1.0 + (math.sin(i + (byte_val / 10.0)) * 0.1)
        vec.append(val)

    norm = math.sqrt(sum(x * x for x in vec))
    if norm > 0:
        vec = [x / norm for x in vec]
    return vec


def _get_genai_client():
    """Creates a google-genai Client using the configured GEMINI_API_KEY."""
    if not _HAS_GENAI or genai is None:
        raise RuntimeError("google-genai SDK is not installed.")
    if not settings.GEMINI_API_KEY:
        raise ValueError("GEMINI_API_KEY is not configured.")
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def _validate_vector(values: Optional[List[float]]) -> List[float]:
    """Validates that the returned embedding has exact 768 finite numerical floats."""
    if not values or not isinstance(values, (list, tuple)):
        raise ValueError("Gemini API returned an empty or invalid embedding payload.")
    if len(values) != EMBEDDING_DIMENSION:
        raise ValueError(
            f"Gemini embedding dimension mismatch: got {len(values)}, expected {EMBEDDING_DIMENSION}."
        )
    validated: List[float] = []
    for val in values:
        fval = float(val)
        if not math.isfinite(fval):
            raise ValueError("Gemini embedding contains non-finite numerical values (NaN or Inf).")
        validated.append(fval)
    return validated


def _generate_live_embedding(cleaned_text: str, task_type: str) -> List[float]:
    """
    Calls the modern google.genai client API to generate a 768-d embedding vector
    with basic rate-limit retry handling.
    """
    model_name = _resolve_embedding_model()
    client = _get_genai_client()
    config = types.EmbedContentConfig(
        task_type=task_type,
        output_dimensionality=EMBEDDING_DIMENSION,
    )

    last_error: Optional[Exception] = None
    for attempt in range(2):
        try:
            result = client.models.embed_content(
                model=model_name,
                contents=cleaned_text,
                config=config,
            )
            embeddings = getattr(result, "embeddings", None)
            if not embeddings or len(embeddings) == 0:
                raise ValueError("Gemini API response contained no embeddings.")
            raw_values = getattr(embeddings[0], "values", None)
            return _validate_vector(raw_values)
        except Exception as e:
            last_error = e
            err_lower = str(e).lower()
            is_rate_limit = "429" in err_lower or "quota" in err_lower or "resource_exhausted" in err_lower
            if is_rate_limit and attempt == 0:
                logger.warning(f"Gemini embedding rate limit hit ({model_name}); retrying after brief pause...")
                time.sleep(1.5)
                continue
            break

    raise RuntimeError(f"Gemini embedding generation failed ({model_name}): {last_error}") from last_error


def get_embedding(text: str, strict: bool = False) -> List[float]:
    """
    Generates a 768-dimensional document embedding using Google Gemini gemini-embedding-001.
    If strict=True, raises on missing credentials or API failure instead of falling back.
    """
    cleaned = clean_text(text)

    if not settings.GEMINI_API_KEY:
        if strict:
            raise ValueError("GEMINI_API_KEY is not configured for strict embedding generation.")
        return generate_deterministic_embedding(cleaned, EMBEDDING_DIMENSION)

    if not _HAS_GENAI:
        if strict:
            raise RuntimeError("google-genai SDK is not installed for strict embedding generation.")
        return generate_deterministic_embedding(cleaned, EMBEDDING_DIMENSION)

    try:
        return _generate_live_embedding(cleaned, task_type="RETRIEVAL_DOCUMENT")
    except Exception as e:
        logger.warning(f"{str(e)}")
        if strict:
            raise
        return generate_deterministic_embedding(cleaned, EMBEDDING_DIMENSION)


def get_query_embedding(query: str, strict: bool = False) -> List[float]:
    """
    Generates a 768-dimensional embedding for retrieval queries using
    task_type='RETRIEVAL_QUERY' and output_dimensionality=768 with gemini-embedding-001.
    """
    vec, is_live = get_query_embedding_with_status(query)
    if strict and not is_live:
        raise RuntimeError("Live Gemini query embedding generation failed or API key is missing.")
    return vec


def get_query_embedding_with_status(query: str) -> Tuple[List[float], bool]:
    """
    Generates a query embedding and returns (embedding, is_live_model) to indicate
    whether the embedding came from the live Gemini model or offline fallback.
    """
    cleaned = clean_text(query)

    if settings.GEMINI_API_KEY and _HAS_GENAI:
        try:
            return _generate_live_embedding(cleaned, task_type="RETRIEVAL_QUERY"), True
        except Exception as e:
            logger.warning(f"Gemini live query embedding call failed: {e}. Using offline fallback.")

    return generate_deterministic_embedding(cleaned, EMBEDDING_DIMENSION), False
