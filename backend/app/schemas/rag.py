from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class RetrievedDocument(BaseModel):
    id: Optional[str] = None
    title: str
    source_url: str
    destination: str
    category: str
    chunk_text: str
    similarity: float = 0.0
    metadata: Dict[str, Any] = {}

class RAGQueryRequest(BaseModel):
    query: str
    destination: Optional[str] = None
    category: Optional[str] = None
    top_k: int = 5
    threshold: float = 0.3

class RAGQueryResponse(BaseModel):
    query: str
    results: List[RetrievedDocument] = []
    total_found: int = 0
