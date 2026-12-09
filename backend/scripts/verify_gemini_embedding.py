"""
Safe standalone verification test for the Trip Buddy Gemini embedding service.
Uses one short sample text, verifies 768 finite numerical values from the live
configured Gemini model, and does not read or modify any Supabase data.

Usage:
    python backend/scripts/verify_gemini_embedding.py
"""

import math
import os
import sys

# Ensure backend root is in PYTHONPATH
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import settings
from app.rag.embeddings import EMBEDDING_DIMENSION, _resolve_embedding_model, get_embedding


def main() -> int:
    sample_text = "Alleppey backwaters in Kerala"
    model_name = _resolve_embedding_model()

    print(f"Model: {model_name}")
    print(f"Sample text: {sample_text!r}")

    if not settings.GEMINI_API_KEY:
        print("FAIL: GEMINI_API_KEY is not configured.")
        return 1

    try:
        embedding = get_embedding(sample_text, strict=True)
    except Exception as exc:
        print(f"FAIL: Embedding generation failed ({exc})")
        return 1

    if not isinstance(embedding, list):
        print(f"FAIL: Expected list of numbers, got {type(embedding).__name__}")
        return 1

    if len(embedding) != EMBEDDING_DIMENSION:
        print(f"FAIL: Expected {EMBEDDING_DIMENSION} values, got {len(embedding)}")
        return 1

    all_numeric = all(
        isinstance(val, (int, float)) and not isinstance(val, bool) and math.isfinite(float(val))
        for val in embedding
    )
    if not all_numeric:
        print("FAIL: Embedding contains non-numeric or non-finite values.")
        return 1

    print(f"PASS: Generated {len(embedding)} finite numerical values using {model_name}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
