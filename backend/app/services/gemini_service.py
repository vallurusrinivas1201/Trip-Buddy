import json
import re
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
from app.core.config import settings
from app.core.logging import logger
from app.schemas.itinerary import (
    ItineraryContent, DayPlan, ActivityItem, MealItem, BudgetBreakdown
)
from app.schemas.rag import RetrievedDocument
from app.services.budget_engine import BudgetEngine, format_inr
from app.rag.retriever import TravelRetriever

try:
    import google.generativeai as genai
    _HAS_GENAI = True
except ImportError:
    _HAS_GENAI = False

WORD_TO_NUM = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14
}

SYSTEM_PROMPT = """
You are Trip Buddy's Senior AI Travel Agent Architect.
Your role is to build practical, grounded, budget-aware, and delightful travel itineraries.

STRICT PRINCIPLES:
1. Multi-Traveler Synthesis: Balance divergent traveler interests. If Traveler 1 loves adventure and Traveler 2 loves relaxing and food, combine a morning light trek with an authentic cultural food trail in the afternoon. Clearly explain trade-offs.
2. Grounded Truth: Prioritize facts from the provided RETRIEVED SOURCES. Do not invent fictitious hotels, fake distances, or non-existent attractions.
3. Budget Discipline: Ensure total costs stay within or close to the target budget (in INR ₹).
4. Realistic Daily Pacing: Limit activities to 2-3 per day (Morning, Afternoon, Evening) with designated meal stops.
5. Dietary Respect: Provide dedicated vegetarian / local food options matching traveler specifications.
6. Return only valid, well-formed JSON matching the required schema.
"""

class GeminiTravelService:
    """
    Dedicated Gemini AI service for trip planning, multi-traveler synthesis,
    and conversational itinerary modification.
    """

    @classmethod
    def _get_model(cls, model_name: Optional[str] = None, response_mime_type: Optional[str] = "application/json"):
        if not settings.GEMINI_API_KEY or not _HAS_GENAI:
            return None
        genai.configure(api_key=settings.GEMINI_API_KEY)
        chosen_model = model_name or settings.GEMINI_MODEL or "gemini-flash-lite-latest"
        if chosen_model in ["gemini-flash-latest", "gemini-2.5-flash"]:
            chosen_model = "gemini-flash-lite-latest"
        gen_config = {}
        if response_mime_type:
            gen_config["response_mime_type"] = response_mime_type
        return genai.GenerativeModel(
            model_name=chosen_model,
            generation_config=gen_config if gen_config else None
        )

    @classmethod
    def parse_target_duration(cls, instruction: str) -> Optional[int]:
        """
        Parses conversational user instructions to extract intended trip duration in days.
        Handles numeric digits and natural language word numbers (e.g. 'three days', '5-day trip').
        Prioritizes target duration in transformation phrases.
        """
        inst = instruction.lower().strip()
        words = "|".join(WORD_TO_NUM.keys())
        num_pattern = rf"(\d+|{words})"
        
        # Priority 1: Patterns with transform target: 'make ... a X-day trip', 'change ... to X days'
        p1 = rf"(?:make|turn|convert|change)\s+.*?(?:into|to|a)\s+(?:a\s+)?{num_pattern}\s*-?\s*days?"
        m = re.search(p1, inst)
        if m:
            val = m.group(1)
            return int(val) if val.isdigit() else WORD_TO_NUM.get(val)

        # Priority 2: 'reduce/shorten/cut/extend/expand ... to/for X days'
        p2 = rf"(?:reduce|shorten|cut|extend|expand|lengthen|increase|switch|update|set)\s+.*?(?:to|for|into)\s+{num_pattern}\s*-?\s*days?"
        m = re.search(p2, inst)
        if m:
            val = m.group(1)
            return int(val) if val.isdigit() else WORD_TO_NUM.get(val)

        # Priority 3: 'plan / itinerary for X days' or 'need ... for X days'
        p3 = rf"(?:need|want|have|plan|itinerary|trip)\s+.*?(?:for|to\s+be)\s+{num_pattern}\s*-?\s*days?"
        m = re.search(p3, inst)
        if m:
            val = m.group(1)
            return int(val) if val.isdigit() else WORD_TO_NUM.get(val)

        # Priority 4: 'to/for/make it X days'
        p4 = rf"(?:to|for|make\s+it)\s+{num_pattern}\s*-?\s*days?"
        m = re.search(p4, inst)
        if m:
            val = m.group(1)
            return int(val) if val.isdigit() else WORD_TO_NUM.get(val)

        # Priority 5: 'X-day trip/plan/itinerary'
        p5 = rf"{num_pattern}\s*-?\s*day(?:s)?\s+(?:trip|itinerary|plan)"
        m = re.search(p5, inst)
        if m:
            val = m.group(1)
            return int(val) if val.isdigit() else WORD_TO_NUM.get(val)

        return None

    @classmethod
    def match_traveler_dietary_compatibility(
        cls,
        meal: MealItem,
        travelers: Optional[List[Dict[str, Any]]] = None
    ) -> MealItem:
        """
        Evaluates individual traveler dietary preferences against meal options
        and generates clear, transparent compatibility badges.
        """
        if not travelers:
            if not meal.suitable_for:
                meal.suitable_for = "Vegetarian option" if meal.is_vegetarian else "Non-vegetarian option"
            if not meal.dietary_tags:
                meal.dietary_tags = ["Vegetarian", "Locally Sourced"] if meal.is_vegetarian else ["Regional Specialty"]
            return meal

        veg_travelers = []
        non_veg_travelers = []

        for t in travelers:
            name = t.get("display_name", "Traveler")
            food_prefs = [f.lower() for f in (t.get("food_preferences") or [])]
            is_explicit_non_veg = any("non-veg" in f or "non veg" in f or "seafood" in f or "meat" in f or "chicken" in f or "fish" in f for f in food_prefs)
            is_veg_person = not is_explicit_non_veg and any(
                "veg" in f or "vegan" in f or "jain" in f for f in food_prefs
            )
            if is_veg_person:
                veg_travelers.append(name)
            elif is_explicit_non_veg:
                non_veg_travelers.append(name)
            else:
                # Neutral / unspecified preference
                pass

        if meal.is_vegetarian:
            meal.dietary_tags = ["Vegetarian", "Locally Sourced"]
            if veg_travelers and non_veg_travelers:
                if len(travelers) == 2 and meal.meal_type == "Breakfast":
                    meal.suitable_for = "Vegetarian option — suitable for both travelers"
                elif len(travelers) > 2 and meal.meal_type == "Breakfast":
                    meal.suitable_for = "Vegetarian option — suitable for all travelers"
                else:
                    meal.suitable_for = f"Suitable for {', '.join(veg_travelers)} — Vegetarian"
            elif veg_travelers:
                meal.suitable_for = f"Suitable for {', '.join(veg_travelers)} — Vegetarian"
            elif non_veg_travelers:
                meal.suitable_for = "Vegetarian option — suitable for both travelers" if len(travelers) == 2 else "Vegetarian option — suitable for all travelers"
            else:
                meal.suitable_for = "Vegetarian option"
        else:
            meal.dietary_tags = ["Non-vegetarian", "Regional Specialty"]
            if non_veg_travelers:
                meal.suitable_for = f"Non-vegetarian option — suitable for {', '.join(non_veg_travelers)}"
            elif veg_travelers and not non_veg_travelers:
                meal.suitable_for = "Dietary compatibility needs confirmation"
            else:
                meal.suitable_for = "Dietary compatibility needs confirmation"

        return meal

    @classmethod
    def generate_itinerary(
        cls,
        destination: str,
        start_date: str,
        end_date: str,
        duration_days: int,
        budget: float,
        travelers: List[Dict[str, Any]],
        starting_point: Optional[str] = None,
        preferred_transportation: Optional[str] = None,
        travel_style: Optional[str] = None,
        user_preferences: Optional[Dict[str, Any]] = None,
        retrieved_docs: Optional[List[RetrievedDocument]] = None
    ) -> ItineraryContent:
        """
        Generates a complete, personalized itinerary grounded in RAG sources.
        """
        context_str = TravelRetriever.format_context_for_prompt(retrieved_docs or [])
        traveler_lines = []
        for t in travelers:
            name = t.get("display_name", "Traveler")
            age = t.get("age_group", "Adult")
            interests = ", ".join(t.get("interests", [])) or "General"
            food = ", ".join(t.get("food_preferences", [])) or "Any"
            special = t.get("special_requirements") or ""
            line = f"- {name} (Age: {age}): Interests: [{interests}], Dietary: [{food}]"
            if special:
                line += f", Accessibility / Health Considerations: '{special}'"
            traveler_lines.append(line)
        traveler_summary = "\n".join(traveler_lines)

        pref_lines = []
        if user_preferences:
            db = user_preferences.get("preferred_daily_budget")
            if db:
                if db == "Custom" and user_preferences.get("custom_daily_budget"):
                    pref_lines.append(f"- Preferred Daily Spending Target: INR ₹{user_preferences['custom_daily_budget']:,.0f} per person / day (Custom)")
                else:
                    pref_lines.append(f"- Preferred Daily Spending Target: {db} per person / day")
            transport = user_preferences.get("preferred_transportation") or []
            if transport and "No preference" not in transport:
                pref_lines.append(f"- Preferred Transportation Modes: {', '.join(transport)}")
            acc = user_preferences.get("accommodation_style") or user_preferences.get("accommodation_preferences")
            if acc and acc != "No preference":
                pref_lines.append(f"- Preferred Accommodation Style: {acc}")
            priorities = user_preferences.get("travel_experience_priorities") or []
            if priorities:
                pref_lines.append(f"- Travel Experience Priorities (Top Focus): {', '.join(priorities)}")
            if user_preferences.get("travel_style"):
                pref_lines.append(f"- Global Travel Style: {user_preferences.get('travel_style')}")
            if user_preferences.get("pace"):
                pref_lines.append(f"- Desired Pacing: {user_preferences.get('pace')}")
            if user_preferences.get("accessibility_requirements"):
                pref_lines.append(f"- Global Accessibility Considerations: {user_preferences.get('accessibility_requirements')}")

        pref_str = "\n".join(pref_lines) if pref_lines else "- No specific preferences set (use balanced approach)"

        trip_details = [
            f"- Destination: {destination}",
            f"- Starting Point: {starting_point}" if starting_point else "- Starting Point: Regional Hub",
            f"- Dates: {start_date} to {end_date} ({duration_days} Days)",
            f"- Total Group Budget: INR ₹{budget:,.2f}",
            f"- Number of Travelers: {len(travelers)}",
        ]
        if travel_style:
            trip_details.append(f"- Trip Travel Style: {travel_style}")
        if preferred_transportation and preferred_transportation.lower() != "no preference":
            trip_details.append(f"- Selected Transit Preference: {preferred_transportation}")
        else:
            trip_details.append("- Selected Transit Preference: No specific transit mode selected by user (Please recommend optimal transit mode based on route, duration, budget, and travel style)")
        trip_details_str = "\n".join(trip_details)

        model = cls._get_model()
        if model:
            prompt = f"""
{SYSTEM_PROMPT}

TRIP DETAILS:
{trip_details_str}

TRAVELERS & PREFERENCES:
{traveler_summary}

USER TRAVEL PREFERENCES:
{pref_str}

VERIFIED RETRIEVED SOURCES:
{context_str}

TASK:
Generate a structured day-by-day itinerary JSON with keys:
- "trip_summary": High-level inspiring summary highlighting how group interests and experience priorities were harmonized.
- "accommodation_recommendations": 2-3 grounded accommodation categories or suggestions aligned with the user's preferred accommodation style and budget.
- "transportation_recommendations": 2-3 recommended transport options aligned with preferred transportation (e.g. public transit, walking, cabs, scenic trains).
- "days": List of {duration_days} day objects. Each day has:
  - "day_number": int (1 to {duration_days})
  - "date": string
  - "title": string
  - "theme": string
  - "activities": list of activities (time_slot, activity, location, estimated_cost, notes, is_budget_friendly)
  - "meals": list of meals (meal_type, suggestion, restaurant_name, location, cuisine_type, is_vegetarian, estimated_cost)
  - "daily_estimated_cost": float
  - "practical_tips": string
- "estimated_transportation": float
- "estimated_accommodation": float
- "estimated_food": float
- "estimated_activities": float
"""
            try:
                response = model.generate_content(prompt)
                data = json.loads(response.text)
                return cls._build_itinerary_content(
                    data=data,
                    destination=destination,
                    duration_days=duration_days,
                    traveler_count=len(travelers),
                    total_budget=budget,
                    retrieved_docs=retrieved_docs or [],
                    user_preferences=user_preferences,
                    travelers=travelers
                )
            except Exception as e:
                logger.error(f"Gemini itinerary generation failed: {str(e)}. Using fallback synthesis.")

        # Fallback synthesis (Guarantees zero-crash execution even without API key)
        return cls._generate_grounded_fallback(
            destination=destination,
            start_date=start_date,
            duration_days=duration_days,
            budget=budget,
            travelers=travelers,
            starting_point=starting_point,
            preferred_transportation=preferred_transportation,
            travel_style=travel_style,
            retrieved_docs=retrieved_docs or [],
            user_preferences=user_preferences
        )

    @classmethod
    def modify_itinerary(
        cls,
        existing: ItineraryContent,
        instruction: str,
        total_budget: float,
        travelers: Optional[List[Dict[str, Any]]] = None
    ) -> ItineraryContent:
        """
        Modifies an existing itinerary based on conversational user request.
        Detects dynamic duration changes (e.g. 5 days to 3 days), preserves unaffected
        days where possible, adjusts schedule, and recalculates budget.
        """
        target_duration = cls.parse_target_duration(instruction)
        effective_duration = target_duration if target_duration else existing.duration_days
        effective_duration = max(1, min(14, effective_duration))

        candidate_models = [settings.GEMINI_MODEL, "gemini-flash-lite-latest", "gemini-3.5-flash-lite"]
        candidate_models = list(dict.fromkeys([m for m in candidate_models if m]))

        duration_note = f"\nIMPORTANT TRIP DURATION CHANGE: The user requested a {effective_duration}-day trip. The 'days' array in your output JSON MUST contain EXACTLY {effective_duration} day objects with consecutive dates." if target_duration else ""
        prompt = f"""
{SYSTEM_PROMPT}

USER REQUESTED MODIFICATION:
"{instruction}"
{duration_note}

CURRENT ITINERARY TO UPDATE:
{existing.model_dump_json()}

TARGET BUDGET: INR ₹{total_budget:,.2f}

CRITICAL INSTRUCTIONS:
- If duration changed, return exactly {effective_duration} days with consecutive dates.
- BUDGET MODIFICATION & REDUCTION:
  * If the user requests to reduce budget, make it cheaper, lower expenses, or cut costs in dining, activities, stay, or transportation:
    - You MUST update the estimated_cost values of items in the affected categories across all days.
    - For activities: replace costly commercial tours with budget-friendly or free authentic alternatives (₹0-₹250) and set is_budget_friendly=true.
    - For meals: recommend authentic local culinary spots and regional thalis with lowered estimated_cost (₹100-₹250).
    - For accommodation: recommend boutique homestays or eco-friendly hotels and specify reduced "estimated_accommodation".
    - For transportation: recommend express transit, shared transfers, or metro and specify reduced "estimated_transportation".
    - Ensure total_estimated in budget_breakdown is strictly within or close to TARGET BUDGET.
- If requested to 'add more vegetarian food', ensure meal suggestions specify vegetarian delicacies matching group travelers.
- If requested to move an activity, swap between appropriate days without breaking overall flow.
- Preserve other days and activities intact.
- Return updated JSON with identical schema.
"""
        for model_name in candidate_models:
            try:
                model = cls._get_model(model_name)
                if not model:
                    continue
                response = model.generate_content(prompt)
                data = json.loads(response.text)
                return cls._build_itinerary_content(
                    data=data,
                    destination=existing.destination,
                    duration_days=effective_duration,
                    traveler_count=existing.traveler_count,
                    total_budget=total_budget,
                    retrieved_docs=existing.retrieved_sources,
                    travelers=travelers,
                    existing_content=existing,
                    instruction=instruction
                )
            except Exception as e:
                logger.warning(f"Gemini modification attempt with {model_name} failed: {str(e)}.")

        # Rule-based modification fallback
        return cls._apply_rule_based_modification(
            existing=existing,
            instruction=instruction,
            total_budget=total_budget,
            target_duration=target_duration,
            travelers=travelers
        )

    @classmethod
    def optimize_budget(
        cls,
        existing: ItineraryContent,
        total_budget: float,
        travelers: Optional[List[Dict[str, Any]]] = None
    ) -> ItineraryContent:
        """
        Actionable AI Budget Optimization.
        Rebalances costs, swaps expensive items with high-value authentic experiences,
        and guarantees total estimated cost stays strictly within target budget.
        """
        modified_days: List[DayPlan] = []
        for d in existing.days:
            new_acts = []
            for a in d.activities:
                act = a.model_copy()
                if act.estimated_cost > 300:
                    act.estimated_cost = round(act.estimated_cost * 0.35, 2)
                    act.notes = f"(Budget Optimized) Replaced premium tour with self-guided heritage walk. {act.notes}"
                    act.is_budget_friendly = True
                elif act.estimated_cost > 100:
                    act.estimated_cost = round(act.estimated_cost * 0.6, 2)
                    act.is_budget_friendly = True
                new_acts.append(act)

            new_meals = []
            for m in d.meals:
                meal = m.model_copy()
                if meal.estimated_cost > 300:
                    meal.estimated_cost = round(meal.estimated_cost * 0.7, 2)
                    meal.notes = "Selected top-rated local authentic dining spot."
                meal = cls.match_traveler_dietary_compatibility(meal, travelers)
                new_meals.append(meal)

            new_daily = sum(a.estimated_cost for a in new_acts) + sum(m.estimated_cost for m in new_meals)
            modified_days.append(DayPlan(
                day_number=d.day_number,
                date=d.date,
                title=d.title,
                theme=d.theme,
                activities=new_acts,
                meals=new_meals,
                daily_estimated_cost=round(new_daily, 2),
                practical_tips=d.practical_tips
            ))

        # Target total estimated <= total_budget
        total_acts = sum(a.estimated_cost for d in modified_days for a in d.activities)
        total_food = sum(m.estimated_cost for d in modified_days for m in d.meals)
        remaining_for_stay_trans = max(0.0, total_budget - (total_acts + total_food))

        # Allocate remaining to stay (60%) and transport (40%)
        optimized_acc = round(remaining_for_stay_trans * 0.60, 2)
        optimized_trans = round(remaining_for_stay_trans * 0.40, 2)

        new_budget = BudgetEngine.recalculate_from_days(
            days=modified_days,
            total_budget=total_budget,
            accommodation_cost=optimized_acc,
            transport_cost=optimized_trans,
            traveler_count=existing.traveler_count,
            duration_days=existing.duration_days
        )

        new_budget.cost_saving_suggestions = [
            f"Replaced high-cost guided activities with self-guided heritage walks and scenic viewpoints, saving {format_inr(max(0.0, existing.budget_breakdown.activities - new_budget.activities))}.",
            f"Swapped luxury hotel estimates with vetted boutique heritage homestays, saving {format_inr(max(0.0, existing.budget_breakdown.accommodation - new_budget.accommodation))}.",
            f"Optimized transit to point-to-point express transit and metro cards, saving {format_inr(max(0.0, existing.budget_breakdown.transportation - new_budget.transportation))}.",
            f"Itinerary is now fully optimized and within your {format_inr(total_budget)} budget ({format_inr(new_budget.remaining_balance)} remaining buffer)."
        ]

        return ItineraryContent(
            trip_summary=f"{existing.trip_summary} (Budget Optimized: Total estimated cost reduced to {format_inr(new_budget.total_estimated)} within target {format_inr(total_budget)})",
            destination=existing.destination,
            duration_days=existing.duration_days,
            traveler_count=existing.traveler_count,
            accommodation_recommendations=existing.accommodation_recommendations,
            transportation_recommendations=existing.transportation_recommendations,
            days=modified_days,
            budget_breakdown=new_budget,
            retrieved_sources=existing.retrieved_sources
        )

    @classmethod
    def _parse_cost(cls, val: Any, default: float = 0.0) -> float:
        if isinstance(val, (int, float)):
            return float(val)
        if isinstance(val, str):
            cleaned = "".join(c for c in val if c.isdigit() or c == ".")
            try:
                return float(cleaned) if cleaned else default
            except ValueError:
                return default
        return default

    @classmethod
    def _build_itinerary_content(
        cls,
        data: Dict[str, Any],
        destination: str,
        duration_days: int,
        traveler_count: int,
        total_budget: float,
        retrieved_docs: List[Any],
        user_preferences: Optional[Dict[str, Any]] = None,
        travelers: Optional[List[Dict[str, Any]]] = None,
        existing_content: Optional[ItineraryContent] = None,
        instruction: Optional[str] = None
    ) -> ItineraryContent:
        raw_days = data.get("days", [])
        if len(raw_days) > duration_days:
            raw_days = raw_days[:duration_days]

        days: List[DayPlan] = []
        for d in raw_days:
            activities = [
                ActivityItem(
                    time_slot=a.get("time_slot", "Morning"),
                    activity=a.get("activity", "Sightseeing"),
                    location=a.get("location", destination),
                    estimated_cost=cls._parse_cost(a.get("estimated_cost", 0.0)),
                    notes=str(a.get("notes") or ""),
                    is_budget_friendly=bool(a.get("is_budget_friendly", False)),
                    duration_hours=a.get("duration_hours") or "1.5 - 2 hrs",
                    opening_hours=a.get("opening_hours") or None,
                    travel_time_from_previous=a.get("travel_time_from_previous") or None,
                    booking_required=bool(a.get("booking_required", False)),
                    booking_advice=a.get("booking_advice") or None,
                    accessibility_notes=a.get("accessibility_notes") or None
                ) for a in d.get("activities", [])
            ]
            meals = [
                cls.match_traveler_dietary_compatibility(
                    MealItem(
                        meal_type=m.get("meal_type", "Lunch"),
                        suggestion=m.get("suggestion", "Local Special"),
                        cuisine_type=m.get("cuisine_type", "Local"),
                        is_vegetarian=bool(m.get("is_vegetarian", False)),
                        estimated_cost=cls._parse_cost(m.get("estimated_cost", 0.0)),
                        suitable_for=m.get("suitable_for"),
                        dietary_tags=m.get("dietary_tags") or (["Vegetarian"] if m.get("is_vegetarian") else ["Regional Specialty"]),
                        notes=m.get("notes") or "",
                        restaurant_name=m.get("restaurant_name") or None,
                        location=m.get("location") or None,
                        address=m.get("address") or None,
                        latitude=float(m["latitude"]) if (m.get("latitude") is not None and isinstance(m.get("latitude"), (int, float))) else None,
                        longitude=float(m["longitude"]) if (m.get("longitude") is not None and isinstance(m.get("longitude"), (int, float))) else None
                    ),
                    travelers=travelers
                ) for m in d.get("meals", [])
            ]
            days.append(DayPlan(
                day_number=int(d.get("day_number", len(days) + 1)),
                date=str(d.get("date", "")),
                title=str(d.get("title", f"Day {len(days) + 1}")),
                theme=str(d.get("theme", "")),
                activities=activities,
                meals=meals,
                daily_estimated_cost=cls._parse_cost(d.get("daily_estimated_cost", 0.0)),
                practical_tips=str(d.get("practical_tips", ""))
            ))

        if days:
            try:
                start_dt = datetime.fromisoformat(days[0].date)
                for i, d in enumerate(days):
                    d.day_number = i + 1
                    d.date = (start_dt + timedelta(days=i)).strftime("%Y-%m-%d")
            except Exception:
                for i, d in enumerate(days):
                    d.day_number = i + 1

        for d in days:
            d.daily_estimated_cost = round(
                sum(a.estimated_cost for a in d.activities) + sum(m.estimated_cost for m in d.meals), 2
            )

        raw_budget = data.get("budget_breakdown") if isinstance(data.get("budget_breakdown"), dict) else {}
        trans_val = data.get("estimated_transportation") or raw_budget.get("transportation") or data.get("transportation")
        acc_val = data.get("estimated_accommodation") or raw_budget.get("accommodation") or data.get("accommodation")

        parsed_trans = cls._parse_cost(trans_val, default=0.0) if trans_val is not None else 0.0
        parsed_acc = cls._parse_cost(acc_val, default=0.0) if acc_val is not None else 0.0

        inst = (instruction or "").lower().strip()
        is_general_budget_cut = any(w in inst for w in [
            "cheaper", "budget", "expensive", "cut", "reduce", "lower", "save", 
            "saving", "economical", "affordable", "less costly", "discount", "tight", "over budget"
        ])
        is_stay_cut = any(w in inst for w in [
            "hotel", "hotels", "stay", "stays", "accommodation", "resort", "room", "rooms", "lodge", "lodging", "hostel"
        ])
        is_transit_cut = any(w in inst for w in [
            "transport", "transportation", "transit", "cab", "cabs", "taxi", "flight", "flights", "transfer", "car", "drive"
        ])

        if parsed_acc > 0.0:
            accommodation_est = parsed_acc
        elif existing_content and existing_content.budget_breakdown and existing_content.budget_breakdown.accommodation > 0:
            base_acc = existing_content.budget_breakdown.accommodation
            if duration_days != existing_content.duration_days and existing_content.duration_days > 0:
                base_acc = (base_acc / existing_content.duration_days) * duration_days
            if is_stay_cut:
                accommodation_est = round(base_acc * 0.70, 2)
            elif is_general_budget_cut:
                accommodation_est = round(base_acc * 0.80, 2)
            else:
                accommodation_est = round(base_acc, 2)
        else:
            per_day_acc = (total_budget * 0.35) / max(duration_days, 1)
            base_acc = round(per_day_acc * duration_days, 2)
            if is_stay_cut:
                accommodation_est = round(base_acc * 0.70, 2)
            elif is_general_budget_cut:
                accommodation_est = round(base_acc * 0.80, 2)
            else:
                accommodation_est = base_acc

        if parsed_trans > 0.0:
            transport_est = parsed_trans
        elif existing_content and existing_content.budget_breakdown and existing_content.budget_breakdown.transportation > 0:
            base_trans = existing_content.budget_breakdown.transportation
            if is_transit_cut:
                transport_est = round(base_trans * 0.75, 2)
            elif is_general_budget_cut:
                transport_est = round(base_trans * 0.85, 2)
            else:
                transport_est = round(base_trans, 2)
        else:
            base_trans = round(total_budget * 0.22, 2)
            if is_transit_cut:
                transport_est = round(base_trans * 0.75, 2)
            elif is_general_budget_cut:
                transport_est = round(base_trans * 0.85, 2)
            else:
                transport_est = base_trans

        budget_breakdown = BudgetEngine.recalculate_from_days(
            days=days,
            total_budget=total_budget,
            accommodation_cost=accommodation_est,
            transport_cost=transport_est,
            traveler_count=traveler_count,
            duration_days=duration_days,
            user_preferences=user_preferences
        )

        sources = []
        for doc in retrieved_docs:
            if hasattr(doc, "title"):
                sources.append({
                    "title": doc.title,
                    "source_url": doc.source_url,
                    "destination": doc.destination,
                    "category": doc.category
                })
            elif isinstance(doc, dict):
                sources.append(doc)

        raw_acc = data.get("accommodation_recommendations") or []
        acc_list = []
        for item in raw_acc:
            if isinstance(item, dict):
                name = item.get("name") or item.get("title") or item.get("hotel") or "Accommodation"
                desc = item.get("description") or item.get("notes") or ""
                acc_list.append(f"{name}: {desc}" if desc else str(name))
            elif isinstance(item, str) and item.strip():
                acc_list.append(item.strip())
        if not acc_list:
            acc_list = ["Boutique Heritage Homestay", "Centrally Located Hotel"]

        raw_trans = data.get("transportation_recommendations") or []
        trans_list = []
        for item in raw_trans:
            if isinstance(item, dict):
                mode = item.get("mode") or item.get("name") or item.get("transit") or "Transit Option"
                desc = item.get("description") or item.get("notes") or ""
                trans_list.append(f"{mode}: {desc}" if desc else str(mode))
            elif isinstance(item, str) and item.strip():
                trans_list.append(item.strip())
        if not trans_list:
            trans_list = ["Local pre-booked private cab", "Scenic intercity train"]

        return ItineraryContent(
            trip_summary=str(data.get("trip_summary") or f"A tailored {duration_days}-day adventure in {destination} balancing group passions."),
            destination=destination,
            duration_days=duration_days,
            traveler_count=traveler_count,
            accommodation_recommendations=acc_list,
            transportation_recommendations=trans_list,
            days=days,
            budget_breakdown=budget_breakdown,
            retrieved_sources=sources
        )

    @classmethod
    def _generate_grounded_fallback(
        cls,
        destination: str,
        start_date: str,
        duration_days: int,
        budget: float,
        travelers: List[Dict[str, Any]],
        starting_point: Optional[str] = None,
        preferred_transportation: Optional[str] = None,
        travel_style: Optional[str] = None,
        retrieved_docs: Optional[List[RetrievedDocument]] = None,
        user_preferences: Optional[Dict[str, Any]] = None
    ) -> ItineraryContent:
        """
        Creates a rich, realistic fallback itinerary using retrieved documents, route parameters, and smart preferences.
        """
        start_dt = datetime.fromisoformat(start_date)
        days: List[DayPlan] = []
        is_kerala = "kerala" in destination.lower()
        effective_style = travel_style or (user_preferences.get("travel_style") if user_preferences else None) or "Comfort"

        acc_notes = [
            f"{t.get('display_name', 'Traveler')} ({t.get('special_requirements')})"
            for t in travelers if t.get('special_requirements')
        ]
        acc_practical_tip = f" Accessibility accommodated: {'; '.join(acc_notes)}." if acc_notes else ""

        has_non_veg = any(
            any("non-veg" in f.lower() or "seafood" in f.lower() or "chicken" in f.lower() or "meat" in f.lower() or "fish" in f.lower() for f in (t.get("food_preferences") or []))
            for t in (travelers or [])
        )
        is_all_veg = bool(travelers) and all(
            any("veg" in f.lower() or "jain" in f.lower() for f in (t.get("food_preferences") or []))
            and not any("non-veg" in f.lower() for f in (t.get("food_preferences") or []))
            for t in travelers
        )

        for day_idx in range(1, duration_days + 1):
            cur_date = (start_dt + timedelta(days=day_idx - 1)).strftime("%Y-%m-%d")
            
            if is_kerala:
                if day_idx == 1:
                    origin_note = f" Arrive from {starting_point}." if starting_point else ""
                    title = "Arrival & Fort Kochi Heritage Discovery"
                    theme = "History & Colonial Architecture"
                    activities = [
                        ActivityItem(
                            time_slot="Morning",
                            activity="Explore Fort Kochi Chinese Fishing Nets & Santa Cruz Basilica",
                            location="Fort Kochi",
                            estimated_cost=100.0,
                            notes=f"Early morning walk allows best photography before crowds arrive.{origin_note}",
                            is_budget_friendly=True,
                            duration_hours="2 hrs",
                            opening_hours="6:00 AM - 6:00 PM (Best in morning)",
                            travel_time_from_previous="15 mins via local transit",
                            booking_advice="On-spot entry tickets",
                            accessibility_notes="Paved promenade with ramp access"
                        ),
                        ActivityItem(
                            time_slot="Afternoon",
                            activity="Visit Mattancherry Dutch Palace & Jew Town Spice Markets",
                            location="Mattancherry",
                            estimated_cost=50.0,
                            notes="Browse fresh cinnamon, cardamom, and clove shops.",
                            is_budget_friendly=True,
                            duration_hours="2.5 hrs",
                            opening_hours="10:00 AM - 5:00 PM (Closed Fridays)",
                            travel_time_from_previous="10 mins via auto-rickshaw",
                            booking_advice="On-spot entry tickets",
                            accessibility_notes="Step-free street access"
                        ),
                        ActivityItem(
                            time_slot="Evening",
                            activity="Traditional Kathakali Dance Performance at Kerala Kathakali Centre",
                            location="Fort Kochi",
                            estimated_cost=400.0,
                            notes="Arrive 30 minutes early to watch the traditional makeup process.",
                            duration_hours="2 hrs",
                            opening_hours="5:30 PM - 7:30 PM",
                            travel_time_from_previous="10 mins walk",
                            booking_advice="Advance booking recommended for front rows",
                            accessibility_notes="Ground floor auditorium seating"
                        )
                    ]
                    meals = [
                        MealItem(
                            meal_type="Breakfast",
                            suggestion="Warm Appam with Coconut Milk Vegetable Stew",
                            cuisine_type="Kerala Cuisine",
                            is_vegetarian=True,
                            estimated_cost=150.0,
                            restaurant_name="Kashi Art Cafe",
                            location="Burgher Street, Fort Kochi"
                        ),
                        MealItem(
                            meal_type="Lunch",
                            suggestion="Traditional Kerala Sadya on banana leaf with 14 vegetable accompaniments",
                            cuisine_type="Kerala Traditional",
                            is_vegetarian=True,
                            estimated_cost=250.0,
                            restaurant_name="Fusion Bay",
                            location="KB Jacob Rd, Fort Kochi"
                        ),
                        MealItem(
                            meal_type="Dinner",
                            suggestion="Authentic Malabar Vegetable Dum Biryani" if is_all_veg else "Authentic Malabar Biryani or Grilled Karimeen Pollichathu",
                            cuisine_type="Malabar Coast",
                            is_vegetarian=is_all_veg,
                            estimated_cost=350.0,
                            restaurant_name="Kayees Rahmathulla Hotel",
                            location="Mattancherry, Kochi"
                        )
                    ]
                elif day_idx == 2:
                    title = "Scenic Munnar Tea Hills & Waterfalls"
                    theme = "High-Altitude Nature & Wildlife"
                    activities = [
                        ActivityItem(
                            time_slot="Morning",
                            activity="Cheeyappara & Valara Waterfalls photo stop en route to Munnar",
                            location="Kochi-Munnar Highway",
                            estimated_cost=0.0,
                            is_budget_friendly=True,
                            duration_hours="1 hr",
                            opening_hours="Open 24 hours",
                            travel_time_from_previous="Scenic road drive",
                            booking_advice="Free roadside viewing",
                            accessibility_notes="Roadside viewpoint accessible from vehicle"
                        ),
                        ActivityItem(
                            time_slot="Afternoon",
                            activity="Eravikulam National Park Safari to spot endangered Nilgiri Tahr",
                            location="Munnar",
                            estimated_cost=200.0,
                            notes="Government park shuttle takes you to upper view points.",
                            duration_hours="3 hrs",
                            opening_hours="7:30 AM - 4:00 PM (Check seasonal closures)",
                            travel_time_from_previous="25 mins from town",
                            booking_required=True,
                            booking_advice="Online advance booking recommended",
                            accessibility_notes="Park mini-bus provides step-free transit"
                        ),
                        ActivityItem(
                            time_slot="Evening",
                            activity="KDHP Tea Museum Tour with fresh tea tasting session",
                            location="Nullatanni Estate",
                            estimated_cost=150.0,
                            is_budget_friendly=True,
                            duration_hours="1.5 hrs",
                            opening_hours="9:00 AM - 5:00 PM (Closed Mondays)",
                            travel_time_from_previous="10 mins taxi",
                            booking_advice="On-spot entry",
                            accessibility_notes="Ramp access throughout museum floor"
                        )
                    ]
                    meals = [
                        MealItem(
                            meal_type="Breakfast",
                            suggestion="Steamed Puttu with spicy Kadala curry",
                            cuisine_type="Kerala",
                            is_vegetarian=True,
                            estimated_cost=120.0,
                            restaurant_name="Rapsy Restaurant",
                            location="Main Bazaar, Munnar"
                        ),
                        MealItem(
                            meal_type="Lunch",
                            suggestion="Thattukada parotta with vegetable kurma",
                            cuisine_type="Local",
                            is_vegetarian=True,
                            estimated_cost=180.0,
                            restaurant_name="Saravana Bhavan",
                            location="Munnar Town"
                        ),
                        MealItem(
                            meal_type="Dinner",
                            suggestion="Local pepper chicken or spiced paneer with fresh chapati" if has_non_veg else "Local cardamom-infused dinner with fresh chapati",
                            cuisine_type="South Indian",
                            is_vegetarian=not has_non_veg,
                            estimated_cost=250.0,
                            restaurant_name="Eastend Munnar",
                            location="Temple Road, Munnar"
                        )
                    ]
                elif day_idx == 3:
                    title = "Alleppey Backwaters & Vembanad Lake Cruise"
                    theme = "Serene Waterways & Village Life"
                    activities = [
                        ActivityItem(
                            time_slot="Morning",
                            activity="Board traditional wooden Houseboat at Punnamada Jetty",
                            location="Alleppey",
                            estimated_cost=1500.0,
                            notes="Cruise along palm-fringed canals observing local duck farming and coir making.",
                            duration_hours="4 hrs",
                            opening_hours="11:30 AM check-in",
                            travel_time_from_previous="15 mins transfer",
                            booking_required=True,
                            booking_advice="Advance reservation required",
                            accessibility_notes="Crew assistance available for boarding"
                        ),
                        ActivityItem(
                            time_slot="Afternoon",
                            activity="Village walk through Kuttanad farming below sea level",
                            location="Kuttanad",
                            estimated_cost=0.0,
                            is_budget_friendly=True,
                            duration_hours="1.5 hrs",
                            opening_hours="Open all day",
                            travel_time_from_previous="Canal side stop",
                            booking_advice="Self-guided walk",
                            accessibility_notes="Flat canal bund trail"
                        ),
                        ActivityItem(
                            time_slot="Evening",
                            activity="Alleppey Beach Sunset & Historic 1862 Lighthouse",
                            location="Alleppey Beach",
                            estimated_cost=50.0,
                            is_budget_friendly=True,
                            duration_hours="2 hrs",
                            opening_hours="3:00 PM - 5:00 PM (Lighthouse)",
                            travel_time_from_previous="20 mins taxi",
                            booking_advice="On-spot ticket",
                            accessibility_notes="Beach promenade paved and step-free"
                        )
                    ]
                    meals = [
                        MealItem(
                            meal_type="Breakfast",
                            suggestion="Idiyappam (String Hoppers) with Egg Roast or Veg Stew" if has_non_veg else "Idiyappam (String Hoppers) with vegetable coconut stew",
                            cuisine_type="Kerala",
                            is_vegetarian=not has_non_veg,
                            estimated_cost=140.0,
                            restaurant_name="Cafe Catamaran",
                            location="Alleppey Beach"
                        ),
                        MealItem(
                            meal_type="Lunch",
                            suggestion="Freshly prepared houseboat lunch with Karimeen fish or avial",
                            cuisine_type="Backwater Cuisine",
                            is_vegetarian=is_all_veg,
                            estimated_cost=300.0,
                            restaurant_name="Thaff Dawat Restaurant",
                            location="VCSB Road, Alleppey"
                        ),
                        MealItem(
                            meal_type="Dinner",
                            suggestion="Local backwater toddy shop meal or coastal curry with red rice" if has_non_veg else "Traditional backwater vegetarian thali with red rice",
                            cuisine_type="Coastal Kerala",
                            is_vegetarian=not has_non_veg,
                            estimated_cost=280.0,
                            restaurant_name="Mullakkal Homely Food",
                            location="Mullakkal, Alleppey"
                        )
                    ]
                elif day_idx == 4:
                    title = "Thekkady Periyar Wildlife & Spice Plantations"
                    theme = "Flora, Fauna & Agro-Tourism"
                    activities = [
                        ActivityItem(
                            time_slot="Morning",
                            activity="Periyar Lake Guided Boat Safari for wildlife sighting",
                            location="Thekkady",
                            estimated_cost=350.0,
                            notes="Spot wild elephants, sambar deer, and birds along the shoreline.",
                            duration_hours="2 hrs",
                            opening_hours="7:30 AM & 9:30 AM departures",
                            travel_time_from_previous="Forest department gate transfer",
                            booking_required=True,
                            booking_advice="Reserve slot online 24 hours prior",
                            accessibility_notes="Safe boarding gangway with handrails"
                        ),
                        ActivityItem(
                            time_slot="Afternoon",
                            activity="Guided aromatic spice garden walking tour with organic herbal tasting",
                            location="Kumily",
                            estimated_cost=100.0,
                            is_budget_friendly=True,
                            duration_hours="1.5 hrs",
                            opening_hours="9:00 AM - 5:30 PM",
                            travel_time_from_previous="10 mins auto",
                            booking_advice="On-spot guided tickets",
                            accessibility_notes="Paved garden walkways"
                        ),
                        ActivityItem(
                            time_slot="Evening",
                            activity="Kalaripayattu Martial Arts demonstration show",
                            location="Thekkady Centre",
                            estimated_cost=300.0,
                            notes="Witness the ancient martial art form of Kerala in an earthen arena.",
                            duration_hours="1.5 hrs",
                            opening_hours="6:00 PM - 7:00 PM",
                            travel_time_from_previous="Town center",
                            booking_advice="Tickets available at counter",
                            accessibility_notes="Tiered seating with easy ramp entry"
                        )
                    ]
                    meals = [
                        MealItem(
                            meal_type="Breakfast",
                            suggestion="Fresh cardamom tea with steamed banana pancakes",
                            cuisine_type="Highland Kerala",
                            is_vegetarian=True,
                            estimated_cost=130.0,
                            restaurant_name="Coffee Garden",
                            location="Kumily, Thekkady"
                        ),
                        MealItem(
                            meal_type="Lunch",
                            suggestion="Traditional vegetarian plantain leaf thali with pepper rasam",
                            cuisine_type="Kerala Cuisine",
                            is_vegetarian=True,
                            estimated_cost=220.0,
                            restaurant_name="Hotel Ambadi",
                            location="Periyar Road, Thekkady"
                        ),
                        MealItem(
                            meal_type="Dinner",
                            suggestion="Roasted pepper mushrooms with Malabar parotta" if is_all_veg else "Clay pot fish curry or roasted pepper mushrooms with Malabar parotta",
                            cuisine_type="Spice Trail",
                            is_vegetarian=is_all_veg,
                            estimated_cost=320.0,
                            restaurant_name="Bamboo Cafe",
                            location="Thekkady Junction"
                        )
                    ]
                else:
                    title = "Varkala Cliff Promenade & Arabian Sea Sunset"
                    theme = "Coastal Serenity & Wellness"
                    activities = [
                        ActivityItem(
                            time_slot="Morning",
                            activity="Morning yoga session & walk along North Cliff overlooking the ocean",
                            location="Varkala Cliff",
                            estimated_cost=0.0,
                            is_budget_friendly=True,
                            duration_hours="2 hrs",
                            opening_hours="Sunrise to 10:00 AM",
                            travel_time_from_previous="Walking distance",
                            booking_advice="Open access public cliff trail",
                            accessibility_notes="Flat pedestrian cliff pathway"
                        ),
                        ActivityItem(
                            time_slot="Afternoon",
                            activity="Visit 2,000-year-old Janardanaswamy Temple & mineral water natural springs",
                            location="Varkala Beach",
                            estimated_cost=50.0,
                            is_budget_friendly=True,
                            duration_hours="1.5 hrs",
                            opening_hours="6:00 AM - 12:00 PM, 5:00 PM - 8:00 PM",
                            travel_time_from_previous="10 mins cab",
                            booking_advice="On-spot entry",
                            accessibility_notes="Moderate steps leading to temple entrance"
                        ),
                        ActivityItem(
                            time_slot="Evening",
                            activity="Sunset sea-view dinner and beachside artisan flea market shopping",
                            location="North Cliff",
                            estimated_cost=100.0,
                            duration_hours="2 hrs",
                            opening_hours="5:00 PM - 10:00 PM",
                            travel_time_from_previous="Direct cliff access",
                            booking_advice="Walk-in seaside seating",
                            accessibility_notes="Paved cliffside promenade"
                        )
                    ]
                    meals = [
                        MealItem(
                            meal_type="Breakfast",
                            suggestion="Fresh tropical smoothie bowl and masala chai",
                            cuisine_type="Coastal Cafe",
                            is_vegetarian=True,
                            estimated_cost=150.0,
                            restaurant_name="Coffee Temple",
                            location="North Cliff, Varkala"
                        ),
                        MealItem(
                            meal_type="Lunch",
                            suggestion="Spiced paneer with steamed rice" if is_all_veg else "Coconut curried fish or spiced paneer with steamed rice",
                            cuisine_type="Coastal Kerala",
                            is_vegetarian=is_all_veg,
                            estimated_cost=280.0,
                            restaurant_name="Abhiba Celesta",
                            location="Helipad, North Cliff, Varkala"
                        ),
                        MealItem(
                            meal_type="Dinner",
                            suggestion="Candlelit cliff dinner with tandoori vegetables" if is_all_veg else "Candlelit cliff dinner with grilled fresh catch or tandoori vegetables",
                            cuisine_type="Seafood & Grill",
                            is_vegetarian=is_all_veg,
                            estimated_cost=380.0,
                            restaurant_name="Darjeeling Cafe",
                            location="Middle Cliff, Varkala"
                        )
                    ]
            else:
                origin_note = f" Transit from {starting_point}." if (starting_point and day_idx == 1) else ""
                day_titles = [
                    (f"{destination} Heritage & Prime Historic Landmarks", "Heritage & Historic Architecture"),
                    (f"{destination} Cultural Arts, Museums & Artisan Quarters", "Art, Culture & Crafts"),
                    (f"{destination} Scenic Nature, Waterfront & Viewpoints", "Scenic Vistas & Nature"),
                    (f"{destination} Culinary Trails & Neighborhood Discoveries", "Gastronomy & Local Life"),
                    (f"{destination} Surrounding Countryside & Day Excursion", "Regional Excursions & Discovery")
                ]
                chosen_idx = (day_idx - 1) % len(day_titles)
                title, theme = day_titles[chosen_idx]
                title = f"Day {day_idx}: {title}"

                activities = [
                    ActivityItem(
                        time_slot="Morning",
                        activity=f"Visit prime heritage landmark of {destination}",
                        location=destination,
                        estimated_cost=150.0,
                        notes=f"Explore main historical highlights.{origin_note}",
                        is_budget_friendly=True,
                        duration_hours="2.5 hrs",
                        opening_hours="Check locally for visitor timings",
                        travel_time_from_previous="15 mins via local transit",
                        booking_advice="Check locally for ticket counters and admission",
                        accessibility_notes=None
                    ),
                    ActivityItem(
                        time_slot="Afternoon",
                        activity=f"Local bazaar walk & craft market exploration",
                        location=f"Old {destination}",
                        estimated_cost=50.0,
                        is_budget_friendly=True,
                        duration_hours="2 hrs",
                        opening_hours="Typically open 10:00 AM - 7:00 PM (varies by vendor)",
                        travel_time_from_previous="10 mins cab",
                        booking_advice="Free entry public market",
                        accessibility_notes=None
                    ),
                    ActivityItem(
                        time_slot="Evening",
                        activity=f"Scenic sunset viewpoint and cultural promenade",
                        location=destination,
                        estimated_cost=100.0,
                        duration_hours="2 hrs",
                        opening_hours="Open public access / Best at sunset",
                        travel_time_from_previous="15 mins local transit",
                        booking_advice="Open public viewpoint / No tickets required",
                        accessibility_notes=None
                    )
                ]
                if is_all_veg:
                    meals = [
                        MealItem(meal_type="Breakfast", suggestion="Traditional regional vegetarian breakfast with hot tea", cuisine_type="Regional", is_vegetarian=True, estimated_cost=120.0),
                        MealItem(meal_type="Lunch", suggestion="Authentic regional vegetarian thali meal", cuisine_type="Traditional", is_vegetarian=True, estimated_cost=250.0),
                        MealItem(meal_type="Dinner", suggestion="Local evening dining experience with regional specialty platter", cuisine_type="Local Flavors", is_vegetarian=True, estimated_cost=350.0)
                    ]
                else:
                    meals = [
                        MealItem(meal_type="Breakfast", suggestion="Traditional regional breakfast with hot tea", cuisine_type="Regional", is_vegetarian=True, estimated_cost=120.0),
                        MealItem(meal_type="Lunch", suggestion="Authentic regional thali meal", cuisine_type="Traditional", is_vegetarian=True, estimated_cost=250.0),
                        MealItem(meal_type="Dinner", suggestion="Local evening dining experience", cuisine_type="Local Flavors", is_vegetarian=False, estimated_cost=350.0)
                    ]

            personalized_meals = [cls.match_traveler_dietary_compatibility(m, travelers) for m in meals]
            daily_cost = sum(a.estimated_cost for a in activities) + sum(m.estimated_cost for m in personalized_meals)
            day_tip = f"Carry comfortable walking shoes and stay hydrated.{acc_practical_tip}"
            days.append(DayPlan(
                day_number=day_idx,
                date=cur_date,
                title=title,
                theme=theme,
                activities=activities,
                meals=personalized_meals,
                daily_estimated_cost=round(daily_cost, 2),
                practical_tips=day_tip
            ))

        acc_style = (user_preferences.get("accommodation_style") or user_preferences.get("accommodation_preferences") or "") if user_preferences else ""
        if "Homestay" in acc_style:
            acc_recs = [f"Authentic local homestay in {destination}", "Heritage family-run homestay near scenic spots"]
        elif "Hostel" in acc_style:
            acc_recs = [f"Top-rated backpacker social hostel in {destination}", "Boutique pod hostel with co-working lounge"]
        elif "Resort" in acc_style:
            acc_recs = [f"Serene eco-luxury resort in {destination}", "Scenic nature resort with wellness amenities"]
        elif "Luxury" in acc_style or effective_style == "Luxury":
            acc_recs = [f"5-Star luxury heritage hotel in {destination}", "Premium boutique palace stay"]
        elif "Budget hotel" in acc_style or effective_style == "Budget":
            acc_recs = [f"Clean & vetted budget hotel near transit hub in {destination}", "Comfortable budget inn with daily breakfast"]
        else:
            acc_recs = ["Heritage Boutique Homestay near center", "Comfortable 3-Star Eco Hotel"]

        transports = (user_preferences.get("preferred_transportation") or []) if user_preferences else []
        valid_transports = [t for t in transports if t.lower() != "no preference"]
        trans_recs = []
        if preferred_transportation and preferred_transportation.lower() != "no preference":
            trans_recs.append(f"Selected route transit: {preferred_transportation}")
        if starting_point:
            trans_recs.append(f"Intercity route corridor from {starting_point} to {destination}")

        if "Public transport" in valid_transports:
            trans_recs.append("Local metro & express bus network")
        if "Walking" in valid_transports:
            trans_recs.append("Pedestrian-friendly walking routes & guided heritage walks")
        if "Taxi / Cab" in valid_transports:
            trans_recs.append("Dedicated pre-booked private cab with local chauffeur")
        if "Rental car" in valid_transports:
            trans_recs.append("Self-drive rental vehicle with GPS navigation")
        if "Train" in valid_transports:
            trans_recs.append("Scenic rail journey & local suburban trains")
        if "Two-wheeler / Bike" in valid_transports:
            trans_recs.append("Rented scooter / motorbike for scenic backroad exploration")
        if not trans_recs:
            trans_recs = ["Pre-booked intercity cab for hill transfers", "Local auto-rickshaws and ferry boats"]

        priorities = (user_preferences.get("travel_experience_priorities") or []) if user_preferences else []
        priorities_text = f", spotlighting {', '.join(priorities)}" if priorities else ""
        route_text = f"from {starting_point} to {destination}" if starting_point else f"in {destination}"
        summary = f"A personalized {duration_days}-day {effective_style} itinerary {route_text} designed for {len(travelers)} traveler(s){priorities_text}, harmonizing route transit, culinary discoveries, and relaxation within your ₹{budget:,.0f} budget."

        base_budget = BudgetEngine.calculate_balanced_budget(
            total_budget=budget,
            duration_days=duration_days,
            traveler_count=len(travelers),
            travel_style=effective_style
        )

        budget_breakdown = BudgetEngine.evaluate_itinerary_costs(
            total_budget=budget,
            transport_cost=base_budget.transportation,
            accommodation_cost=base_budget.accommodation,
            food_cost=base_budget.food,
            activity_cost=base_budget.activities,
            traveler_count=len(travelers),
            duration_days=duration_days,
            user_preferences=user_preferences
        )

        sources = [
            {
                "title": doc.title,
                "source_url": doc.source_url,
                "destination": doc.destination,
                "category": doc.category
            } for doc in (retrieved_docs or [])
        ]

        return ItineraryContent(
            trip_summary=summary,
            destination=destination,
            duration_days=duration_days,
            traveler_count=len(travelers),
            accommodation_recommendations=acc_recs,
            transportation_recommendations=trans_recs,
            days=days,
            budget_breakdown=budget_breakdown,
            retrieved_sources=sources
        )

    @classmethod
    def _apply_rule_based_modification(
        cls,
        existing: ItineraryContent,
        instruction: str,
        total_budget: float,
        target_duration: Optional[int] = None,
        travelers: Optional[List[Dict[str, Any]]] = None
    ) -> ItineraryContent:
        """
        Rule-based modification engine when Gemini is offline.
        Handles: duration adjustment, "cheaper", "budget", "vegetarian", "remove adventure",
        and specific category budget cuts (food, stay, transit, activities).
        """
        inst = instruction.lower().strip()
        effective_duration = target_duration if target_duration else existing.duration_days
        effective_duration = max(1, min(14, effective_duration))

        # Detect keywords for general and category-specific budget adjustments
        is_general_budget_cut = any(w in inst for w in [
            "cheaper", "budget", "expensive", "cut", "reduce", "lower", "save", 
            "saving", "economical", "affordable", "less costly", "discount", "tight", "over budget"
        ])
        is_food_cut = any(w in inst for w in [
            "food", "dining", "meal", "meals", "restaurant", "restaurants", "eat", "culinary", "lunch", "dinner", "breakfast"
        ])
        is_act_cut = any(w in inst for w in [
            "activity", "activities", "sightseeing", "tour", "tours", "attraction", "attractions", "excursion", "trek", "safari"
        ])
        is_stay_cut = any(w in inst for w in [
            "hotel", "hotels", "stay", "stays", "accommodation", "resort", "room", "rooms", "lodge", "lodging", "hostel"
        ])
        is_transit_cut = any(w in inst for w in [
            "transport", "transportation", "transit", "cab", "cabs", "taxi", "flight", "flights", "transfer", "car", "drive"
        ])

        start_dt = None
        if existing.days and existing.days[0].date:
            try:
                start_dt = datetime.fromisoformat(existing.days[0].date)
            except Exception:
                start_dt = datetime.now()
        else:
            start_dt = datetime.now()

        source_days = list(existing.days)
        if effective_duration < len(source_days):
            source_days = source_days[:effective_duration]
        elif effective_duration > len(source_days):
            for extra_idx in range(len(source_days) + 1, effective_duration + 1):
                extra_date = (start_dt + timedelta(days=extra_idx - 1)).strftime("%Y-%m-%d")
                extra_acts = [
                    ActivityItem(
                        time_slot="Morning",
                        activity=f"Scenic cultural exploration & artisan quarter of {existing.destination}",
                        location=existing.destination,
                        estimated_cost=100.0,
                        notes="Relaxed morning exploration visiting local craftsmen.",
                        is_budget_friendly=True,
                        duration_hours="2 hrs",
                        opening_hours="Check locally for artisan workshop hours",
                        travel_time_from_previous="15 mins via local transit",
                        booking_required=False,
                        booking_advice="Open access / Free admission",
                        accessibility_notes=None
                    ),
                    ActivityItem(
                        time_slot="Afternoon",
                        activity=f"Local botanical nature garden & heritage stroll",
                        location=existing.destination,
                        estimated_cost=50.0,
                        notes="Shaded scenic garden walk with panoramic viewpoints.",
                        is_budget_friendly=True,
                        duration_hours="1.5 hrs",
                        opening_hours="Check locally for garden timings",
                        travel_time_from_previous="10 mins walk",
                        booking_required=False,
                        booking_advice="Check locally for entry counter",
                        accessibility_notes=None
                    ),
                    ActivityItem(
                        time_slot="Evening",
                        activity=f"Sunset promenade & local culinary street market",
                        location=existing.destination,
                        estimated_cost=150.0,
                        notes="Vibrant evening atmosphere with cultural street performances.",
                        duration_hours="2 hrs",
                        opening_hours="Open 24 hours / Best at sunset",
                        travel_time_from_previous="15 mins via taxi",
                        booking_required=False,
                        booking_advice="Open access",
                        accessibility_notes="Flat pedestrian boulevard"
                    )
                ]
                extra_meals = [
                    MealItem(meal_type="Breakfast", suggestion="Fresh local breakfast & specialty tea", cuisine_type="Regional", is_vegetarian=True, estimated_cost=120.0),
                    MealItem(meal_type="Lunch", suggestion="Traditional lunch spread with regional specialties", cuisine_type="Authentic", is_vegetarian=True, estimated_cost=220.0),
                    MealItem(meal_type="Dinner", suggestion="Authentic evening dining experience with seasonal delicacies", cuisine_type="Local Flavors", is_vegetarian=False, estimated_cost=320.0)
                ]
                daily_cost = sum(a.estimated_cost for a in extra_acts) + sum(m.estimated_cost for m in extra_meals)
                source_days.append(DayPlan(
                    day_number=extra_idx,
                    date=extra_date,
                    title=f"Day {extra_idx}: {existing.destination} Cultural Discoveries & Scenic Walks",
                    theme="Local Heritage & Scenic Trails",
                    activities=extra_acts,
                    meals=extra_meals,
                    daily_estimated_cost=round(daily_cost, 2),
                    practical_tips="Carry a light camera and comfortable walking shoes."
                ))

        modified_days: List[DayPlan] = []
        for day_idx, d in enumerate(source_days):
            cur_date = (start_dt + timedelta(days=day_idx)).strftime("%Y-%m-%d")
            new_activities = []
            for a in d.activities:
                act = a.model_copy()
                if is_act_cut or is_general_budget_cut:
                    if act.estimated_cost > 300:
                        act.estimated_cost = round(act.estimated_cost * 0.45, 2)
                        act.notes = f"(Budget-optimized): {act.notes} - Replaced commercial tour with authentic self-guided walk."
                        act.is_budget_friendly = True
                    elif act.estimated_cost > 50:
                        act.estimated_cost = round(act.estimated_cost * 0.65, 2)
                        act.is_budget_friendly = True
                    else:
                        act.is_budget_friendly = True
                
                if "remove adventure" in inst and ("trek" in act.activity.lower() or "safari" in act.activity.lower() or "paragliding" in act.activity.lower()):
                    act.activity = "Scenic botanical garden and artisan craft market stroll"
                    act.estimated_cost = 50.0
                    act.is_budget_friendly = True
                
                if not act.duration_hours:
                    act.duration_hours = "1.5 - 2 hrs"
                new_activities.append(act)

            new_meals = []
            for m in d.meals:
                meal = m.model_copy()
                if "vegetarian" in inst:
                    meal.is_vegetarian = True
                    if not meal.suggestion.lower().startswith("pure veg"):
                        meal.suggestion = f"Pure Veg: {meal.suggestion.replace('Karimeen', 'Paneer Pollichathu').replace('chicken', 'vegetable').replace('Chicken', 'Vegetable').replace('Biryani', 'Vegetable Dum Biryani')}"
                
                if is_food_cut or (is_general_budget_cut and not (is_act_cut or is_stay_cut or is_transit_cut)):
                    if meal.estimated_cost > 250:
                        meal.estimated_cost = round(meal.estimated_cost * 0.60, 2)
                        if "Local" not in meal.suggestion:
                            meal.suggestion = f"{meal.suggestion} (Authentic Local Eatery)"
                    elif meal.estimated_cost > 100:
                        meal.estimated_cost = round(meal.estimated_cost * 0.70, 2)
                elif is_general_budget_cut:
                    if meal.estimated_cost > 300:
                        meal.estimated_cost = round(meal.estimated_cost * 0.75, 2)

                meal = cls.match_traveler_dietary_compatibility(meal, travelers)
                new_meals.append(meal)

            new_daily_cost = sum(a.estimated_cost for a in new_activities) + sum(m.estimated_cost for m in new_meals)
            modified_days.append(DayPlan(
                day_number=day_idx + 1,
                date=cur_date,
                title=d.title,
                theme=d.theme,
                activities=new_activities,
                meals=new_meals,
                daily_estimated_cost=round(new_daily_cost, 2),
                practical_tips=d.practical_tips
            ))

        base_acc = existing.budget_breakdown.accommodation if (existing.budget_breakdown and existing.budget_breakdown.accommodation > 0) else (total_budget * 0.35)
        base_trans = existing.budget_breakdown.transportation if (existing.budget_breakdown and existing.budget_breakdown.transportation > 0) else (total_budget * 0.22)

        if effective_duration != existing.duration_days and existing.duration_days > 0:
            base_acc = (base_acc / existing.duration_days) * effective_duration

        if is_stay_cut:
            new_acc = round(base_acc * 0.70, 2)
        elif is_general_budget_cut:
            new_acc = round(base_acc * 0.80, 2)
        else:
            new_acc = round(base_acc, 2)

        if is_transit_cut:
            new_trans = round(base_trans * 0.75, 2)
        elif is_general_budget_cut:
            new_trans = round(base_trans * 0.85, 2)
        else:
            new_trans = round(base_trans, 2)

        new_budget = BudgetEngine.recalculate_from_days(
            days=modified_days,
            total_budget=total_budget,
            accommodation_cost=new_acc,
            transport_cost=new_trans,
            traveler_count=existing.traveler_count,
            duration_days=effective_duration
        )

        acc_recs = list(existing.accommodation_recommendations)
        if is_stay_cut or is_general_budget_cut:
            acc_recs = [
                f"Vetted boutique heritage homestay in {existing.destination} (Budget-friendly)",
                f"Comfortable 3-star eco inn near transit hub in {existing.destination}"
            ]

        trans_recs = list(existing.transportation_recommendations)
        if is_transit_cut or is_general_budget_cut:
            trans_recs = [
                "Local metro & express point-to-point transit",
                "Shared local auto-rickshaws and transit passes"
            ]

        savings_msgs = []
        if target_duration and target_duration != existing.duration_days:
            savings_msgs.append(f"Adjusted trip duration from {existing.duration_days} to {effective_duration} days.")
        if is_act_cut or is_general_budget_cut:
            act_diff = max(0.0, existing.budget_breakdown.activities - new_budget.activities) if existing.budget_breakdown else 0.0
            if act_diff > 0:
                savings_msgs.append(f"Saved {format_inr(act_diff)} by replacing paid tours with budget-friendly authentic experiences.")
        if is_food_cut or (is_general_budget_cut and existing.budget_breakdown and existing.budget_breakdown.food > new_budget.food):
            food_diff = max(0.0, existing.budget_breakdown.food - new_budget.food) if existing.budget_breakdown else 0.0
            if food_diff > 0:
                savings_msgs.append(f"Saved {format_inr(food_diff)} by recommending top-rated authentic local eateries.")
        if is_stay_cut or is_general_budget_cut:
            stay_diff = max(0.0, existing.budget_breakdown.accommodation - new_budget.accommodation) if existing.budget_breakdown else 0.0
            if stay_diff > 0:
                savings_msgs.append(f"Saved {format_inr(stay_diff)} by switching to boutique homestays and eco-hotels.")
        if is_transit_cut or is_general_budget_cut:
            trans_diff = max(0.0, existing.budget_breakdown.transportation - new_budget.transportation) if existing.budget_breakdown else 0.0
            if trans_diff > 0:
                savings_msgs.append(f"Saved {format_inr(trans_diff)} by utilizing express transit and metro connections.")
        if "vegetarian" in inst:
            savings_msgs.append("Updated meal options with dedicated vegetarian specialties matching group travelers.")
        if savings_msgs:
            new_budget.cost_saving_suggestions = savings_msgs

        summary_note = f"Updated to a {effective_duration}-day itinerary per request: '{instruction}'." if target_duration else f"{existing.trip_summary} (Updated: '{instruction}')"

        return ItineraryContent(
            trip_summary=summary_note,
            destination=existing.destination,
            duration_days=effective_duration,
            traveler_count=existing.traveler_count,
            accommodation_recommendations=acc_recs,
            transportation_recommendations=trans_recs,
            days=modified_days,
            budget_breakdown=new_budget,
            retrieved_sources=existing.retrieved_sources
        )
