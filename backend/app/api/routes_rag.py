from fastapi import APIRouter, Depends
from app.api.deps import get_current_user
from app.schemas.auth import UserClaims
from app.schemas.rag import RAGQueryRequest, RAGQueryResponse
from app.rag.vector_store import VectorStore

router = APIRouter(prefix="/rag", tags=["RAG & Knowledge"])

@router.post("/search", response_model=RAGQueryResponse)
async def search_travel_knowledge(
    req: RAGQueryRequest,
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Directly query the Supabase pgvector travel knowledge base.
    """
    results = VectorStore.similarity_search(
        query=req.query,
        destination=req.destination,
        category=req.category,
        top_k=req.top_k,
        threshold=req.threshold
    )
    return RAGQueryResponse(
        query=req.query,
        results=results,
        total_found=len(results)
    )
