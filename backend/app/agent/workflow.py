from typing import TypedDict, List, Dict, Any, Optional
from langgraph.graph import StateGraph, END
from app.schemas.itinerary import ItineraryContent
from app.schemas.rag import RetrievedDocument
from app.rag.retriever import TravelRetriever
from app.services.gemini_service import GeminiTravelService
from app.core.logging import logger

class AgentState(TypedDict):
    user_id: str
    trip_id: str
    destination: str
    starting_point: Optional[str]
    start_date: str
    end_date: str
    duration_days: int
    budget: float
    currency: str
    travel_style: Optional[str]
    preferred_transportation: Optional[str]
    travelers: List[Dict[str, Any]]
    user_preferences: Dict[str, Any]
    query_instruction: str
    retrieved_docs: List[RetrievedDocument]
    itinerary: Optional[ItineraryContent]
    error: Optional[str]

def load_context_node(state: AgentState) -> Dict[str, Any]:
    start_pt = f" from {state.get('starting_point')}" if state.get('starting_point') else ""
    logger.info(f"LangGraph: Loading context for trip {state['trip_id']} to {state['destination']}{start_pt}")
    return {}

def rag_retrieval_node(state: AgentState) -> Dict[str, Any]:
    logger.info(f"LangGraph: Performing grounded RAG vector search for {state['destination']}")
    all_interests = []
    all_foods = []
    for t in state.get("travelers", []):
        all_interests.extend(t.get("interests", []))
        all_foods.extend(t.get("food_preferences", []))

    user_prefs = state.get("user_preferences") or {}
    priorities = user_prefs.get("travel_experience_priorities") or []
    if priorities:
        all_interests.extend(priorities)

    special_instructions = []
    if state.get("query_instruction"):
        special_instructions.append(state["query_instruction"])

    if state.get("starting_point"):
        special_instructions.append(f"starting point: {state['starting_point']}")

    trip_transport = state.get("preferred_transportation")
    if trip_transport and trip_transport.lower() != "no preference":
        special_instructions.append(f"preferred transit: {trip_transport}")
    else:
        transport = user_prefs.get("preferred_transportation") or []
        valid_transports = [t for t in transport if t.lower() != "no preference"]
        if valid_transports:
            special_instructions.append(f"preferred transit: {', '.join(valid_transports)}")

    special_instruction_str = " ".join(special_instructions).strip()

    query = TravelRetriever.rewrite_query(
        destination=state["destination"],
        interests=list(set(all_interests)),
        food_preferences=list(set(all_foods)),
        special_instruction=special_instruction_str
    )

    docs = TravelRetriever.retrieve_grounded_context(
        destination=state["destination"],
        query=query,
        top_k=5,
        threshold=0.2
    )
    return {"retrieved_docs": docs}

def generate_itinerary_node(state: AgentState) -> Dict[str, Any]:
    logger.info("LangGraph: Synthesizing multi-traveler preferences and generating grounded itinerary")
    itinerary = GeminiTravelService.generate_itinerary(
        destination=state["destination"],
        start_date=state["start_date"],
        end_date=state["end_date"],
        duration_days=state["duration_days"],
        budget=state["budget"],
        travelers=state["travelers"],
        starting_point=state.get("starting_point"),
        preferred_transportation=state.get("preferred_transportation"),
        travel_style=state.get("travel_style"),
        user_preferences=state.get("user_preferences"),
        retrieved_docs=state.get("retrieved_docs", [])
    )
    return {"itinerary": itinerary}

def create_travel_agent_workflow():
    workflow = StateGraph(AgentState)

    workflow.add_node("load_context", load_context_node)
    workflow.add_node("rag_retrieval", rag_retrieval_node)
    workflow.add_node("generate_itinerary", generate_itinerary_node)

    workflow.set_entry_point("load_context")
    workflow.add_edge("load_context", "rag_retrieval")
    workflow.add_edge("rag_retrieval", "generate_itinerary")
    workflow.add_edge("generate_itinerary", END)

    return workflow.compile()

travel_agent_app = create_travel_agent_workflow()
