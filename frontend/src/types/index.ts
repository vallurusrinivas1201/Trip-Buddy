export interface Profile {
  id: string;
  full_name: string;
  avatar_url?: string;
  onboarding_completed: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TravelerPreferences {
  id?: string;
  user_id?: string;
  travel_style: 'Budget' | 'Comfort' | 'Luxury';
  interests: string[];
  food_preferences: string[];
  pace: 'Relaxed' | 'Balanced' | 'Packed';
  accommodation_preferences: string;
  activity_preferences: string[];
  budget_preference: string;
  accessibility_requirements?: string;
  preferred_daily_budget?: 'Budget-friendly' | 'Moderate' | 'Comfortable' | 'Premium' | 'Custom' | string;
  custom_daily_budget?: number | null;
  preferred_transportation?: string[];
  accommodation_style?: string;
  travel_experience_priorities?: string[];
}

export interface Traveler {
  id?: string;
  trip_id?: string;
  display_name: string;
  age_group: 'Adult' | 'Child' | 'Senior';
  interests: string[];
  food_preferences: string[];
  activity_preferences: string[];
  travel_style: string;
  special_requirements?: string;
}

export interface Trip {
  id: string;
  user_id: string;
  destination: string;
  starting_point?: string;
  start_date: string;
  end_date: string;
  duration_days: number;
  budget: number;
  currency: string;
  travel_style?: string;
  preferred_transportation?: string;
  status?: string;
  has_itinerary?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ActivityItem {
  time_slot: 'Morning' | 'Afternoon' | 'Evening' | 'Night' | string;
  activity: string;
  location: string;
  estimated_cost: number;
  notes?: string;
  is_budget_friendly?: boolean;
  duration_hours?: string;
  opening_hours?: string;
  travel_time_from_previous?: string;
  booking_required?: boolean;
  booking_advice?: string;
  accessibility_notes?: string;
}

export interface MealItem {
  meal_type: 'Breakfast' | 'Lunch' | 'Dinner' | string;
  suggestion: string;
  cuisine_type: string;
  is_vegetarian: boolean;
  estimated_cost: number;
  suitable_for?: string;
  dietary_tags?: string[];
  notes?: string;
  restaurant_name?: string;
  location?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
}

export interface DayPlan {
  day_number: number;
  date: string;
  title: string;
  theme?: string;
  activities: ActivityItem[];
  meals: MealItem[];
  daily_estimated_cost: number;
  practical_tips?: string;
}

export interface BudgetBreakdown {
  transportation: number;
  accommodation: number;
  food: number;
  activities: number;
  buffer: number;
  total_estimated: number;
  total_budget: number;
  remaining_balance: number;
  is_over_budget: boolean;
  cost_saving_suggestions: string[];
}

export interface RetrievedSource {
  title: string;
  source_url: string;
  destination: string;
  category: string;
  similarity?: number;
}

export interface ItineraryContent {
  trip_summary: string;
  destination: string;
  duration_days: number;
  traveler_count: number;
  accommodation_recommendations: string[];
  transportation_recommendations: string[];
  days: DayPlan[];
  budget_breakdown: BudgetBreakdown;
  retrieved_sources: RetrievedSource[];
}

export interface Itinerary {
  id: string;
  trip_id: string;
  version: number;
  summary: string;
  budget_estimate: BudgetBreakdown;
  structured_content: ItineraryContent;
  created_at?: string;
  updated_at?: string;
}

export interface TripWithDetails extends Trip {
  travelers: Traveler[];
  latest_itinerary?: Itinerary;
}

export interface StorySlide {
  day_number: number;
  title: string;
  location: string;
  caption: string;
  image_url: string;
  highlights: string[];
}

export interface TravelStory {
  id: string;
  trip_id: string;
  narration_text: string;
  audio_reference?: string;
  slides: StorySlide[];
  created_at?: string;
}

export interface CompanionMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestions?: string[];
  sources?: RetrievedSource[];
}
