import re
import json
from fastapi import APIRouter, Depends, status
from typing import List, Dict, Any, Optional
from uuid import uuid4
from datetime import datetime
from app.api.deps import get_current_user, verify_trip_ownership
from app.schemas.auth import UserClaims
from app.schemas.companion import CompanionQueryRequest, CompanionResponse
from app.database.supabase_client import get_supabase_admin_client
from app.rag.retriever import TravelRetriever
from app.services.gemini_service import GeminiTravelService
from app.core.logging import logger

router = APIRouter(prefix="/trips/{trip_id}/companion", tags=["Trip Companion"])

def extract_clean_response_text(raw_text: str) -> str:
    """
    Safely un-wraps any accidental JSON string (e.g. {"response": "..."})
    or code fence blocks, returning clean, conversational Markdown text.
    """
    if not raw_text:
        return ""
    text = raw_text.strip()

    # Strip markdown code fences if wrapped in ```json ... ``` or ```markdown ... ```
    if text.startswith("```"):
        fence_match = re.search(r"```(?:json|markdown)?\s*(.*?)\s*```", text, re.DOTALL)
        if fence_match:
            candidate = fence_match.group(1).strip()
            # If the block was JSON inside the code fence, evaluate candidate
            if (candidate.startswith("{") and candidate.endswith("}")) or (candidate.startswith("[") and candidate.endswith("]")):
                text = candidate
            else:
                return candidate

    # Check for JSON object wrapper
    if text.startswith("{") and text.endswith("}"):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, dict):
                for key in ["response", "answer", "message", "content", "reply", "text"]:
                    if key in parsed and isinstance(parsed[key], str):
                        return parsed[key].strip()
        except Exception:
            pass

    return text

def calculate_trip_lifecycle(trip: dict) -> tuple[str, int, Optional[int]]:
    """
    Determines trip lifecycle stage (upcoming, ongoing, completed)
    and the current trip day based on real trip start and end dates.
    Returns: (lifecycle_stage, current_day, days_until_or_since)
    """
    start_str = trip.get("start_date")
    end_str = trip.get("end_date")
    duration = int(trip.get("duration_days") or 1)
    today = datetime.now().date()

    if not start_str:
        return ("planning", 1, None)

    try:
        start_date = datetime.fromisoformat(str(start_str).split("T")[0]).date()
        end_date = datetime.fromisoformat(str(end_str).split("T")[0]).date() if end_str else start_date

        if today < start_date:
            days_until = (start_date - today).days
            return ("upcoming", 1, days_until)
        elif start_date <= today <= end_date:
            active_day = min(duration, max(1, (today - start_date).days + 1))
            return ("ongoing", active_day, 0)
        else:
            days_since = (today - end_date).days
            return ("completed", duration, days_since)
    except Exception as e:
        logger.warning(f"Error parsing trip dates for lifecycle: {str(e)}")
        return ("planning", 1, None)

@router.get("/messages", response_model=List[Dict[str, Any]])
async def get_companion_messages(
    trip: dict = Depends(verify_trip_ownership),
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Retrieves saved conversation history for this trip and authenticated user.
    """
    supabase = get_supabase_admin_client()
    if not supabase:
        return []
    try:
        res = supabase.table("messages").select("id, role, content, created_at")\
            .eq("trip_id", trip["id"])\
            .eq("user_id", current_user.user_id)\
            .order("created_at", desc=False)\
            .limit(50)\
            .execute()
        
        cleaned_messages = []
        for m in (res.data or []):
            cleaned_messages.append({
                "id": m.get("id"),
                "role": m.get("role"),
                "content": extract_clean_response_text(m.get("content", "")),
                "timestamp": m.get("created_at")
            })
        return cleaned_messages
    except Exception as e:
        logger.warning(f"Could not fetch companion messages: {str(e)}")
        return []

@router.post("/chat", response_model=CompanionResponse)
async def chat_with_companion(
    query_req: CompanionQueryRequest,
    trip: dict = Depends(verify_trip_ownership),
    current_user: UserClaims = Depends(get_current_user)
):
    """
    Interactive, context-aware Trip Companion Chat Mode.
    Supports all lifecycle stages (before travel, active journey, post-trip reflection),
    plan comparisons (with clean Markdown tables), and multi-turn context retention.
    """
    supabase = get_supabase_admin_client()
    query_text = (query_req.query or query_req.instruction or query_req.message or "").strip()
    destination = trip.get("destination", "India")
    lifecycle, calculated_day, days_offset = calculate_trip_lifecycle(trip)
    target_day = query_req.current_day if query_req.current_day is not None else calculated_day

    # 1. Fetch latest itinerary and full structured details
    latest_itinerary = None
    if supabase:
        try:
            i_res = supabase.table("itineraries").select("*").eq("trip_id", trip["id"]).order("version", desc=True).limit(1).execute()
            if i_res.data and len(i_res.data) > 0:
                latest_itinerary = i_res.data[0]
        except Exception as e:
            logger.warning(f"Error reading itinerary: {str(e)}")

    # 2. Fetch travelers for dietary & accessibility awareness
    travelers: List[Dict[str, Any]] = []
    if supabase:
        try:
            t_res = supabase.table("travelers").select("*").eq("trip_id", trip["id"]).execute()
            travelers = t_res.data or []
        except Exception as e:
            logger.warning(f"Failed to fetch travelers for companion: {str(e)}")

    travelers_summary = ", ".join([
        f"{t.get('display_name', 'Traveler')} (Diet: {', '.join(t.get('food_preferences') or ['Standard'])}{'; Needs: ' + t.get('special_requirements') if t.get('special_requirements') else ''})"
        for t in travelers
    ]) if travelers else "Independent traveler"

    # 3. Format full day-by-day itinerary summary
    itinerary_summary = "Custom itinerary"
    day_details_list = []
    target_day_specific = ""

    if latest_itinerary and "structured_content" in latest_itinerary:
        content = latest_itinerary["structured_content"]
        itinerary_summary = content.get("trip_summary", "")
        days = content.get("days", [])
        for d in days:
            day_num = d.get("day_number")
            acts = [f"{a.get('time_slot')}: {a.get('activity')} ({a.get('location')})" for a in d.get("activities", [])]
            meals = [f"{m.get('meal_type')}: {m.get('suggestion')}" for m in d.get("meals", [])]
            d_str = f"Day {day_num} ({d.get('date', '')}) - {d.get('title')}: Activities: [ {'; '.join(acts)} ]; Meals: [ {'; '.join(meals)} ]; Cost: ₹{d.get('daily_estimated_cost', 0)}"
            day_details_list.append(d_str)
            if day_num == target_day:
                target_day_specific = d_str

    all_days_overview = "\n".join(day_details_list) if day_details_list else "Flexible exploration"

    # Budget summary
    budget_val = float(trip.get("budget") or 0.0)
    budget_breakdown_txt = f"Target Total Budget: ₹{budget_val:,.0f}"
    if latest_itinerary and "structured_content" in latest_itinerary:
        raw_budget = latest_itinerary["structured_content"].get("budget_breakdown") or {}
        if isinstance(raw_budget, dict):
            budget_breakdown_txt += f" | Estimated Spend: Stay: ₹{raw_budget.get('accommodation', 0):,.0f}, Transport: ₹{raw_budget.get('transportation', 0):,.0f}, Food: ₹{raw_budget.get('food_beverage') or raw_budget.get('food', 0):,.0f}, Activities: ₹{raw_budget.get('activities', 0):,.0f}"

    # 4. Grounded RAG Retrieval for the query
    retrieved_docs = TravelRetriever.retrieve_grounded_context(
        destination=destination,
        query=f"{destination} {query_text}",
        top_k=3,
        threshold=0.15
    )
    context_str = TravelRetriever.format_context_for_prompt(retrieved_docs)

    # 5. Format recent conversation history for multi-turn coherence
    history_str = ""
    if query_req.history:
        recent_turns = query_req.history[-6:]
        lines = []
        for h in recent_turns:
            role_label = "User" if h.role == "user" else "Companion"
            lines.append(f"{role_label}: {h.content}")
        history_str = "\n".join(lines)

    # 6. Construct prompt for Gemini
    q_lower = query_text.lower()
    is_comparison_query = any(k in q_lower for k in ["compare", "vs", "versus", "difference", "alternative", "budget and premium", "luxury", "cheaper alternative", "option"])
    is_packing_query = any(k in q_lower for k in ["pack", "luggage", "wear", "clothes", "what to bring"])
    is_summary_query = any(k in q_lower for k in ["summarize", "summary", "highlight", "story", "overview of my trip"])

    model = GeminiTravelService._get_model(response_mime_type="text/plain")
    companion_answer = ""

    if model:
        prompt = f"""
You are the traveler's personal AI Trip Companion for their trip to {destination}.
Be helpful, practical, insightful, warm, and natural.

TRIP LIFECYCLE & CONTEXT:
- Destination: {destination}
- Origin: {trip.get('starting_point') or 'Home'}
- Dates: {trip.get('start_date', 'TBD')} to {trip.get('end_date', 'TBD')} ({trip.get('duration_days', 1)} days)
- Current Trip Lifecycle Stage: {lifecycle.upper()} ({'Upcoming in ' + str(days_offset) + ' days' if lifecycle == 'upcoming' else ('Ongoing - Day ' + str(target_day)) if lifecycle == 'ongoing' else 'Trip Completed ' + str(days_offset) + ' days ago'})
- Travelers: {travelers_summary}
- Travel Style & Transit: {trip.get('travel_style', 'Comfort')}, Preferred: {trip.get('preferred_transportation', 'Flight/Train')}
- Budget Allocation: {budget_breakdown_txt}

SAVED ITINERARY PLAN:
{all_days_overview}

VERIFIED KNOWLEDGE BASE:
{context_str or 'Use grounded destination knowledge.'}

{('RECENT CONVERSATION HISTORY:\n' + history_str + '\n') if history_str else ''}
USER INQUIRY:
"{query_text}"

INSTRUCTIONS:
1. LIFECYCLE AWARENESS:
   - If UPCOMING: Focus on preparation, packing essentials, budget comparisons, itinerary preview, transit tips. Do not speak as if they are already in {destination} today.
   - If ONGOING: Answer schedule questions referencing the specific day ({target_day_specific or 'today'}), nearby dining, wet weather alternatives, or logistics.
   - If COMPLETED: Provide reflective summaries, highlight key visited sights, help formulate a travel story, or suggest what to do on a future revisit.
2. COMPARISON REQUESTS:
   - If the user asks to compare options (e.g. Budget vs Premium/Luxury, Flights vs Train, Alternative plans):
     - Always provide a structured Markdown table with columns: | Feature | Option A | Option B |
     - Follow with bullet points: **Advantages of Option A**, **Advantages of Option B**, and a clear **Recommendation** tailored to the group's budget and traveler preferences.
     - State clearly that financial figures are estimated calculations.
     - Keep the comparison informational. Do not pretend to modify the saved database record unless the user formally applies it in My Trips.
3. OUTPUT FORMAT:
   - Write cleanly formatted Markdown (use headings, bullet points, and tables where appropriate).
   - NEVER wrap your answer in a JSON object or string like {{"response": "..."}}.
   - Speak directly to the traveler in conversational, engaging prose.
   - Distinguish suggestions from confirmed reservations. Do not fabricate live availability or weather without a verified source.
"""
        try:
            res = model.generate_content(prompt)
            if res and res.text:
                companion_answer = extract_clean_response_text(res.text)
        except Exception as e:
            logger.warning(f"Companion Gemini call failed: {str(e)}")

    # 7. Fallback contextual generator if Gemini is unavailable
    if not companion_answer:
        if is_comparison_query:
            companion_answer = f"""### Budget vs Premium Travel Plan — {destination}

| Feature | Budget-Friendly Plan | Premium Comfort Plan |
|---|---|---|
| **Accommodation** | High-rated boutique homestay or comfortable 3-star inn | Upscale heritage hotel or luxury resort with wellness amenities |
| **Transport** | Metro, scenic train, or economical scheduled transfers | Private air-conditioned chauffeur or express transit |
| **Dining** | Authentic regional cafes, local thali joints, and street cuisine | Fine-dining dining rooms, tasting menus, and culinary tours |
| **Activities** | Self-guided heritage walks and open public viewpoints | Private guided tours and reserved premium experiences |
| **Comfort Level** | Practical, authentic, and economical | Maximum convenience, flexibility, and relaxed pacing |
| **Estimated Group Cost** | ~₹{budget_val * 0.75:,.0f} (Estimated savings) | ~₹{budget_val * 1.2:,.0f} (Upgraded amenities) |

**Budget Plan Advantages:** Maximizes travel savings while experiencing authentic local culture and regional cuisine.
**Premium Plan Advantages:** Greater privacy, curated comfort, seamless transfers, and relaxed pacing for {travelers_summary}.

*Recommendation:* For your group's target budget of ₹{budget_val:,.0f}, a balanced approach provides comfort in key stays while exploring authentic local dining."""

        elif is_packing_query:
            companion_answer = f"""### Packing Recommendations for {destination}

1. **Clothing:** Lightweight, breathable fabrics suitable for {destination}'s climate. For temple or cultural visits, pack modest clothing that covers shoulders and knees.
2. **Footwear:** Comfortable walking shoes or sneakers for historical trails and cobbles.
3. **Essentials:** Reusable water bottle, compact umbrella, sun protection (hat and sunscreen), and essential personal medications.
4. **Documents:** Digital copies of government ID/passport, travel insurance, and hotel reservations."""

        elif is_summary_query or lifecycle == "completed":
            companion_answer = f"""### Trip Summary — {destination} Expedition

- **Destination:** {destination} ({trip.get('duration_days', 1)} Days)
- **Key Highlights:** {itinerary_summary or 'Exploration of historical architecture, local neighborhoods, and regional cuisine.'}
- **Group Details:** {travelers_summary}
- **Budget Allocation:** Target ₹{budget_val:,.0f}

Would you like me to help format these memories into a shareable Travel Story, or review highlights for your next adventure?"""

        elif "today" in q_lower or "plan" in q_lower:
            companion_answer = f"For Day {target_day} in {destination}, your scheduled plan features: {target_day_specific or 'exploring prime heritage highlights and savoring regional culinary specialties'}. Remember to stay hydrated and confirm local opening timings."

        elif "restaurant" in q_lower or "food" in q_lower:
            companion_answer = f"In {destination}, savor local regional specialties! For an authentic dining experience catering to {travelers_summary}, look for popular local establishments serving fresh daily preparations, typically ranging from ₹250 to ₹600 per meal."

        elif "rain" in q_lower:
            companion_answer = f"If weather shifts during your time in {destination}, head to covered cultural attractions such as regional art museums, historical indoor palaces, tea tasting lounges, or covered artisan bazaars."

        else:
            companion_answer = f"I'm with you on your {destination} journey! We are currently in the **{lifecycle}** stage. Whether you need packing checklists, budget comparison tables, alternative activities, or dining suggestions, let me know how I can assist."

    # Final unwrap check
    companion_answer = extract_clean_response_text(companion_answer)

    # 8. Dynamic suggestions based on query and lifecycle
    if is_comparison_query:
        suggested_followups = [
            "How can we make the budget plan more comfortable?",
            "What if we travel by train instead?",
            "Which plan is better for our group?",
            "How do I apply this to my saved itinerary?"
        ]
    elif lifecycle == "upcoming":
        suggested_followups = [
            f"What should I pack for my {destination} trip?",
            f"Compare budget and premium plans for {destination}",
            "Suggest alternatives to activities in my itinerary",
            "How can I reduce my total travel cost?"
        ]
    elif lifecycle == "completed":
        suggested_followups = [
            f"Summarize my {destination} trip highlights",
            "What were the main activities in my itinerary?",
            "Help me create a travel story from this trip",
            "What would you improve if I visited again?"
        ]
    else:
        # Ongoing
        suggested_followups = [
            f"What's planned for Day {target_day} in {destination}?",
            "Suggest an authentic restaurant nearby",
            "What can we do if it rains today?",
            "What is the cheapest way to reach our next stop?"
        ]

    # 9. Save message in Supabase messages table
    if supabase:
        try:
            supabase.table("messages").insert([
                {"id": str(uuid4()), "trip_id": trip["id"], "user_id": current_user.user_id, "role": "user", "content": query_text},
                {"id": str(uuid4()), "trip_id": trip["id"], "user_id": current_user.user_id, "role": "assistant", "content": companion_answer}
            ]).execute()
        except Exception as e:
            logger.warning(f"Could not persist companion message: {str(e)}")

    sources_formatted = [
        {"title": d.title, "source_url": d.source_url, "destination": d.destination, "category": d.category}
        for d in retrieved_docs
    ]

    return CompanionResponse(
        response=companion_answer,
        trip_id=trip["id"],
        current_day=target_day,
        trip_lifecycle=lifecycle,
        active_destination=destination,
        suggestions=suggested_followups,
        sources=sources_formatted
    )
