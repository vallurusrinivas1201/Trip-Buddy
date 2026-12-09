from typing import List, Dict, Any, Optional
from app.schemas.rag import RetrievedDocument
from app.rag.vector_store import VectorStore
from app.core.logging import logger

class TravelRetriever:
    """
    RAG Retriever with query rewriting, pgvector search, deduplication,
    and source citation provenance formatting.
    """

    @classmethod
    def rewrite_query(
        cls, 
        destination: str, 
        interests: List[str], 
        food_preferences: List[str],
        special_instruction: str = ""
    ) -> str:
        """
        Rewrites conversational or form inputs into an information-dense query
        optimized for vector similarity retrieval.
        """
        parts = [f"Best attractions, activities, and dining in {destination}"]
        if interests:
            parts.append(" ".join(interests))
        if food_preferences:
            parts.append(" ".join(food_preferences))
        if special_instruction:
            parts.append(special_instruction)
        return " ".join(parts)

    @classmethod
    def retrieve_grounded_context(
        cls,
        destination: str,
        query: str,
        top_k: int = 5,
        threshold: float = 0.2
    ) -> List[RetrievedDocument]:
        """
        Retrieves and deduplicates relevant documents from vector store.
        """
        raw_docs = VectorStore.similarity_search(
            query=query,
            destination=destination,
            top_k=top_k * 2, # Fetch extra for deduplication
            threshold=threshold
        )

        # Deduplicate by document title / URL
        seen_titles = set()
        deduped: List[RetrievedDocument] = []
        for doc in raw_docs:
            if doc.title not in seen_titles:
                seen_titles.add(doc.title)
                deduped.append(doc)
            if len(deduped) >= top_k:
                break

        return deduped

    @classmethod
    def format_context_for_prompt(cls, documents: List[RetrievedDocument]) -> str:
        """
        Formats retrieved documents into a grounded context block for Gemini.
        """
        if not documents:
            return "No verified external knowledge retrieved for this destination. Rely on conservative, verified facts."

        context_blocks = []
        for idx, doc in enumerate(documents, start=1):
            context_blocks.append(
                f"[Source {idx}]: {doc.title} ({doc.source_url})\n"
                f"Destination: {doc.destination} | Category: {doc.category}\n"
                f"Content: {doc.chunk_text}\n"
            )
        return "\n".join(context_blocks)
