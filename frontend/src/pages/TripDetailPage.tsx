import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiClient } from '@/lib/apiClient';
import { Itinerary, TripWithDetails, DayPlan, BudgetBreakdown } from '@/types';
import { getDestinationTheme, UNIVERSAL_TRAVEL_FALLBACK } from '@/config/destinations';
import { formatINR } from '@/utils/currency';
import { ImageWithFallback } from '@/components/common/ImageWithFallback';
import { TravelBackground } from '@/components/common/TravelBackground';
import { ItineraryLoadingScreen } from '@/components/common/ItineraryLoadingScreen';
import { getRestaurantMapUrl, getActivityMapUrl } from '@/utils/mapLinks';
import { 
  Compass, Calendar, DollarSign, Users, Sparkles, MessageSquare, 
  Send, ExternalLink, AlertTriangle, CheckCircle2, 
  Clock, MapPin, Utensils, BookOpen, RefreshCw
} from 'lucide-react';

export const TripDetailPage: React.FC = () => {
  const { tripId } = useParams<{ tripId: string }>();
  const [trip, setTrip] = useState<TripWithDetails | null>(null);
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modifying, setModifying] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [modifyInstruction, setModifyInstruction] = useState('');
  const [modifyError, setModifyError] = useState<string | null>(null);
  const [modificationSuccess, setModificationSuccess] = useState(false);
  const [modifiedSummary, setModifiedSummary] = useState<string | null>(null);

  // Quick modification suggestions
  const quickModifications = [
    'Make it cheaper and suggest budget-friendly activities',
    'Remove expensive activities',
    'Add more vegetarian food options',
    'Give me a more relaxed itinerary pace',
    'Make it a 3-day trip and keep it under budget',
    'Extend the trip to 5 days'
  ];

  const fetchTripAndItinerary = async () => {
    if (!tripId) return;
    setLoading(true);
    setError(null);
    try {
      const tripRes = await apiClient.get<TripWithDetails>(`/trips/${tripId}`);
      setTrip(tripRes.data);

      try {
        const itinRes = await apiClient.get<Itinerary>(`/trips/${tripId}/itinerary`);
        setItinerary(itinRes.data);
        if (itinRes.data.version > 1 && itinRes.data.structured_content?.trip_summary) {
          setModifiedSummary(itinRes.data.structured_content.trip_summary);
        }
      } catch (itinErr) {
        // If itinerary not yet generated, trigger generation
        setGenerating(true);
        const genRes = await apiClient.post<Itinerary>(`/trips/${tripId}/itinerary/generate`);
        setItinerary(genRes.data);
      }
    } catch (err: any) {
      console.error('Failed to load trip details or generate itinerary:', err);
      const detail = err.response?.data?.error?.message || err.message || 'We were unable to generate your travel itinerary. Please try again.';
      setError(detail);
    } finally {
      setLoading(false);
      setGenerating(false);
    }
  };

  useEffect(() => {
    fetchTripAndItinerary();
  }, [tripId]);

  const handleModifyItinerary = async (instructionToUse?: string) => {
    const text = instructionToUse || modifyInstruction;
    if (!text.trim() || !tripId) return;

    setModifying(true);
    setModificationSuccess(false);
    setModifiedSummary(null);
    setModifyError(null);

    try {
      const res = await apiClient.post<Itinerary>(`/trips/${tripId}/itinerary/modify`, {
        instruction: text.trim(),
      });
      setItinerary(res.data);
      setModifyInstruction('');

      // Re-fetch trip details to sync duration and dates dynamically in real time
      const tripRes = await apiClient.get<TripWithDetails>(`/trips/${tripId}`);
      setTrip(tripRes.data);

      const newDays = res.data.structured_content?.days || [];
      if (selectedDayNumber > newDays.length) {
        setSelectedDayNumber(1);
      }

      setModificationSuccess(true);
      const newSummary = res.data.structured_content?.trip_summary || res.data.summary || '';
      setModifiedSummary(newSummary);
    } catch (err: any) {
      const errMsg = err.response?.data?.error?.message || err.response?.data?.detail || err.message || 'Failed to modify itinerary.';
      setModifyError(errMsg);
      setModificationSuccess(false);
      setModifiedSummary(null);
    } finally {
      setModifying(false);
    }
  };

  const handleOptimizeBudget = async () => {
    if (!tripId) return;
    setOptimizing(true);
    setModificationSuccess(false);
    setModifiedSummary(null);
    setModifyError(null);
    try {
      const res = await apiClient.post<Itinerary>(`/trips/${tripId}/itinerary/optimize`);
      setItinerary(res.data);

      const tripRes = await apiClient.get<TripWithDetails>(`/trips/${tripId}`);
      setTrip(tripRes.data);

      setModificationSuccess(true);
      const newSummary = res.data.structured_content?.trip_summary || res.data.summary || '';
      setModifiedSummary(newSummary);
    } catch (err: any) {
      const errMsg = err.response?.data?.error?.message || err.response?.data?.detail || err.message || 'Failed to optimize budget.';
      setModifyError(errMsg);
      setModificationSuccess(false);
      setModifiedSummary(null);
    } finally {
      setOptimizing(false);
    }
  };

  if (loading || generating) {
    return <ItineraryLoadingScreen />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-beige-100 flex flex-col items-center justify-center p-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mb-4 shadow-xs">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-charcoal">Unable to Generate Itinerary</h2>
        <p className="text-sm text-charcoal-muted mt-2 max-w-md">
          {error}
        </p>
        <div className="flex items-center gap-3 mt-6">
          <button
            onClick={() => fetchTripAndItinerary()}
            className="px-5 py-2.5 rounded-xl bg-sage hover:bg-sage-600 text-white text-xs font-bold shadow-md transition-colors flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
          <Link
            to="/plan"
            className="px-5 py-2.5 rounded-xl bg-white hover:bg-beige-50 border border-beige-300 text-charcoal text-xs font-semibold transition-colors"
          >
            Return to Plan Trip
          </Link>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-beige-100 flex flex-col items-center justify-center p-4 text-center text-charcoal">
        <p className="text-lg font-semibold">Trip not found or access denied.</p>
        <Link to="/trips" className="mt-4 px-4 py-2 rounded-xl bg-sage hover:bg-sage-600 text-white text-xs font-semibold">
          Return to My Trips
        </Link>
      </div>
    );
  }

  const destinationTheme = getDestinationTheme(trip.destination);
  const structuredContent = itinerary?.structured_content;
  const days: DayPlan[] = structuredContent?.days || [];
  const selectedDay = days.find(d => d.day_number === selectedDayNumber) || days[0];
  const budgetData: BudgetBreakdown | undefined = itinerary?.budget_estimate || structuredContent?.budget_breakdown;

  return (
    <div className="relative min-h-screen text-charcoal pb-24 overflow-hidden">
      {/* Travel Background (25-40% Visibility) */}
      <TravelBackground imageUrl="/images/travel/itinerary-bg.jpg" opacity={0.32} overlayOpacity={0.52} />

      <div className="relative z-10">
        {/* Scenic Destination Hero Banner */}
        <div className="relative h-64 sm:h-80 w-full overflow-hidden">
          <ImageWithFallback
            src={destinationTheme.imageUrl}
            fallbackSrc={UNIVERSAL_TRAVEL_FALLBACK.imageUrl}
            alt={trip.destination}
            fallbackGradient={destinationTheme.fallbackGradient}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal/85 via-charcoal/40 to-transparent" />
          
          <div className="absolute bottom-6 left-4 sm:left-8 right-4 sm:right-8 max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white text-xs font-bold uppercase tracking-wider">
                  {destinationTheme.state}
                </span>
                <span className="text-xs text-white/90 font-medium flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>{trip.travelers.length} Travelers</span>
                </span>
                <span className="text-xs text-white/90 font-medium flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{trip.duration_days} Days ({trip.start_date} to {trip.end_date})</span>
                </span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                {trip.destination} Expedition
              </h1>
              <p className="text-xs sm:text-sm text-white/90 mt-1 max-w-2xl leading-relaxed">
                {destinationTheme.tagline}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to={`/companion/${trip.id}`}
                className="py-2.5 px-4 rounded-xl bg-sage hover:bg-sage-600 text-white text-xs font-bold flex items-center gap-2 shadow-md transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Trip Companion</span>
              </Link>
              <Link
                to={`/stories/${trip.id}`}
                className="py-2.5 px-4 rounded-xl bg-white/20 hover:bg-white/30 text-white border border-white/40 backdrop-blur-md text-xs font-bold flex items-center gap-2 shadow-md transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                <span>Travel Story</span>
              </Link>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-10">
          
          {/* Top Grid: Budget Engine + Travelers Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Budget Breakdown Card (2 cols) */}
            <div className="lg:col-span-2 bg-white border border-beige-300 rounded-3xl p-6 sm:p-7 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-sage-700">Budget Engine</span>
                  <h3 className="text-xl font-bold text-charcoal flex items-center gap-1.5 mt-0.5">
                    <DollarSign className="w-5 h-5 text-sage-600" />
                    <span>Cost Allocation & Validation</span>
                  </h3>
                </div>
                <div className="text-right">
                  <span className="text-xs font-medium text-charcoal-muted">Target Budget</span>
                  <p className="text-xl font-black text-charcoal tracking-tight">{formatINR(trip.budget)}</p>
                </div>
              </div>

              {budgetData && (
                <>
                  {/* Visual Category Bars */}
                  <div className={`grid grid-cols-2 ${(budgetData.buffer ?? 0) > 0 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'} gap-3 pt-1`}>
                    <div className="p-3.5 rounded-2xl bg-beige-50 border border-beige-200">
                      <span className="text-xs font-medium text-charcoal-muted">Stay</span>
                      <p className="text-base font-bold text-charcoal mt-1">{formatINR(budgetData.accommodation)}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-beige-50 border border-beige-200">
                      <span className="text-xs font-medium text-charcoal-muted">Transport</span>
                      <p className="text-base font-bold text-charcoal mt-1">{formatINR(budgetData.transportation)}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-beige-50 border border-beige-200">
                      <span className="text-xs font-medium text-charcoal-muted">Dining</span>
                      <p className="text-base font-bold text-charcoal mt-1">{formatINR(budgetData.food)}</p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-beige-50 border border-beige-200">
                      <span className="text-xs font-medium text-charcoal-muted">Activities</span>
                      <p className="text-base font-bold text-charcoal mt-1">{formatINR(budgetData.activities)}</p>
                    </div>
                    {(budgetData.buffer ?? 0) > 0 && (
                      <div className="p-3.5 rounded-2xl bg-beige-50 border border-beige-200 col-span-2 sm:col-span-1">
                        <span className="text-xs font-medium text-charcoal-muted">Buffer / Contingency</span>
                        <p className="text-base font-bold text-charcoal mt-1">{formatINR(budgetData.buffer)}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-3 border-t border-beige-200 text-sm gap-3">
                    <span className="text-charcoal-600 font-medium">
                      Estimated Total: <strong className="text-charcoal-900 font-bold">{formatINR(budgetData.total_estimated)}</strong>
                    </span>
                    <div className="flex items-center gap-3">
                      <span className={`font-bold ${budgetData.is_over_budget ? 'text-rose-600' : 'text-sage-700'}`}>
                        {budgetData.is_over_budget 
                          ? `Over Budget by ${formatINR(Math.abs(budgetData.remaining_balance))}` 
                          : `Buffer / Remaining: ${formatINR(budgetData.remaining_balance)}`}
                      </span>
                      {budgetData.is_over_budget && (
                        <button
                          onClick={handleOptimizeBudget}
                          disabled={optimizing}
                          className="px-4 py-2 rounded-xl bg-sage hover:bg-sage-600 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {optimizing ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          <span>Optimize My Budget</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {budgetData.cost_saving_suggestions && budgetData.cost_saving_suggestions.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200 text-amber-950 text-xs space-y-1.5 leading-relaxed">
                      {budgetData.cost_saving_suggestions.map((s, idx) => (
                        <p key={idx} className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
                          <span className="font-medium">{s}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Group Travelers Card (1 col) */}
            <div className="bg-white border border-beige-300 rounded-3xl p-6 sm:p-7 shadow-sm space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-sage-700">Synthesized Profiles</span>
              <h3 className="text-xl font-bold text-charcoal flex items-center gap-1.5">
                <Users className="w-5 h-5 text-sage-600" />
                <span>Group Travelers</span>
              </h3>

              <div className="space-y-3">
                {trip.travelers.map((t, idx) => (
                  <div key={idx} className="p-3 rounded-2xl bg-beige-50 border border-beige-200">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-charcoal">{t.display_name}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white border border-beige-200 text-charcoal-muted">{t.age_group}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {(t.interests || []).map((i, iIdx) => (
                        <span key={iIdx} className="px-2 py-0.5 rounded text-xs font-medium bg-beige-200 text-charcoal">
                          {i}
                        </span>
                      ))}
                      {(t.food_preferences || []).map((f, fIdx) => (
                        <span key={fIdx} className="px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-200">
                          {f}
                        </span>
                      ))}
                    </div>
                    {t.special_requirements && (
                      <p className="mt-2 text-xs font-medium text-sage-800 bg-sage-50 p-2 rounded-lg border border-sage-200">
                        ♿ {t.special_requirements}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Day-Wise Itinerary Timeline */}
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-black text-charcoal flex items-center gap-2">
                <Clock className="w-6 h-6 text-sage-600" />
                <span>Day-Wise Schedule</span>
              </h2>
              <span className="text-xs font-semibold text-charcoal-muted">Itinerary Version {itinerary?.version || 1}</span>
            </div>

            {/* Day Tabs */}
            <div className="flex overflow-x-auto gap-2 pb-2">
              {days.map((d) => {
                const isSelected = d.day_number === selectedDayNumber;
                return (
                  <button
                    key={d.day_number}
                    onClick={() => setSelectedDayNumber(d.day_number)}
                    className={`flex-shrink-0 px-5 py-3 rounded-2xl border text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-sage text-white border-sage shadow-md scale-105'
                        : 'bg-white border-beige-300 text-charcoal hover:bg-beige-50'
                    }`}
                  >
                    <span>DAY {d.day_number}</span>
                    <span className="block text-[11px] opacity-80 font-normal">{d.date}</span>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Activities & Dining Card */}
            {selectedDay && (
              <div className="bg-white border border-beige-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
                
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-beige-200 pb-4 gap-2">
                  <div>
                    <span className="text-xs font-bold text-sage-700 uppercase tracking-wider">
                      Day {selectedDay.day_number} — {selectedDay.theme || 'Exploration'}
                    </span>
                    <h3 className="text-2xl font-extrabold text-charcoal mt-0.5">{selectedDay.title}</h3>
                  </div>
                  <div className="text-sm text-charcoal-muted sm:text-right">
                    <span>Day Cost Estimate: </span>
                    <strong className="text-charcoal font-bold">{formatINR(selectedDay.daily_estimated_cost)}</strong>
                  </div>
                </div>

                {/* Activities */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal-muted flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-sage-600" />
                    <span>Curated Activities</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {selectedDay.activities.map((act, aIdx) => (
                      <div key={aIdx} className="p-4 sm:p-5 rounded-2xl bg-beige-50 border border-beige-200 flex flex-col justify-between hover:border-beige-300 transition-colors">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-sage/10 text-sage-800 border border-sage/20">
                              {act.time_slot}
                            </span>
                            <span className="text-sm font-bold text-charcoal">
                              <span className="text-xs font-normal text-charcoal-muted mr-1">Est.</span>
                              {formatINR(act.estimated_cost)}
                            </span>
                          </div>
                          <h5 className="text-base font-bold text-charcoal tracking-tight">{act.activity}</h5>
                          
                          {/* Location with Google Maps link */}
                          <div className="flex items-center justify-between mt-1.5">
                            <p className="text-xs text-charcoal-muted flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-sage-600 flex-shrink-0" />
                              <span>{act.location}</span>
                            </p>
                            <a
                              href={getActivityMapUrl(act, trip.destination)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-bold text-sage-700 hover:text-sage-800 flex items-center gap-1 group/map"
                              title="Open in Google Maps"
                            >
                              <span>Map</span>
                              <ExternalLink className="w-3 h-3 group-hover/map:translate-x-0.5 transition-transform" />
                            </a>
                          </div>

                          {/* Meta tags: Duration & Opening Hours */}
                          <div className="flex flex-wrap gap-2 mt-2.5 text-xs text-charcoal-muted">
                            {act.duration_hours && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-beige-200 text-charcoal-700 font-medium">
                                <Clock className="w-3 h-3 text-sage-600" />
                                <span>{act.duration_hours}</span>
                              </span>
                            )}
                            {act.opening_hours && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-beige-200 text-charcoal-700 font-medium">
                                <span>🕒 {act.opening_hours.includes('9:00 AM - 6:00 PM (Check locally)') ? 'Check hours locally' : act.opening_hours}</span>
                              </span>
                            )}
                          </div>

                          {act.booking_advice && (
                            <p className="text-xs text-amber-800 bg-amber-50/80 p-2 rounded-lg border border-amber-200 mt-2.5 font-medium">
                              ℹ️ {act.booking_advice === 'On-spot tickets available' || act.booking_advice === 'On-spot tickets'
                                ? 'Tickets: Check availability locally'
                                : act.booking_advice}
                            </p>
                          )}

                          {act.accessibility_notes && 
                            !act.accessibility_notes.toLowerCase().includes('step-free access & paved pathways') && (
                            <p className="text-xs text-sage-800 bg-sage-50/80 p-2 rounded-lg border border-sage-200 mt-2 font-medium">
                              ♿ {act.accessibility_notes}
                            </p>
                          )}

                          {act.notes && (
                            <p className="text-xs text-charcoal-600 mt-2.5 bg-white/90 p-2.5 rounded-lg border border-beige-200 leading-relaxed">
                              {act.notes}
                            </p>
                          )}
                        </div>

                        {act.is_budget_friendly && (
                          <span className="mt-3 text-xs font-bold text-sage-700 flex items-center gap-1">
                            ✓ Budget-friendly authentic experience
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Meals */}
                <div className="space-y-4 pt-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal-muted flex items-center gap-1.5">
                    <Utensils className="w-4 h-4 text-amber-700" />
                    <span>Recommended Culinary Stops</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {selectedDay.meals.map((meal, mIdx) => {
                      const restaurantMapUrl = getRestaurantMapUrl(meal, trip.destination);
                      const displayLocation = meal.location || meal.address || trip.destination;

                      return (
                        <div key={mIdx} className="p-4 sm:p-5 rounded-2xl bg-beige-50 border border-beige-200 flex flex-col justify-between hover:border-beige-300 transition-colors">
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
                                {meal.meal_type}
                              </span>
                              <span className="text-sm font-bold text-charcoal">
                                <span className="text-xs font-normal text-charcoal-muted mr-1">Est.</span>
                                {formatINR(meal.estimated_cost)}
                              </span>
                            </div>
                            <h5 className="text-base font-bold text-charcoal">{meal.suggestion}</h5>
                            {meal.restaurant_name && meal.restaurant_name.trim().toLowerCase() !== meal.suggestion.trim().toLowerCase() && (
                              <p className="text-xs font-semibold text-charcoal-800 mt-1 flex items-center gap-1">
                                <span>📍 {meal.restaurant_name}</span>
                              </p>
                            )}
                            <p className="text-xs font-medium text-charcoal-muted mt-1">{meal.cuisine_type}</p>

                            {/* Location & Map Link */}
                            <div className="flex items-center justify-between text-xs text-charcoal-muted mt-2.5 pt-2 border-t border-beige-200/60">
                              <p className="flex items-center gap-1 min-w-0 pr-2">
                                <MapPin className="w-3.5 h-3.5 text-sage-600 flex-shrink-0" />
                                <span className="truncate" title={displayLocation || 'Location to be confirmed'}>
                                  {displayLocation || 'Location to be confirmed'}
                                </span>
                              </p>
                              {restaurantMapUrl ? (
                                <a
                                  href={restaurantMapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-bold text-sage-700 hover:text-sage-800 flex items-center gap-1 group/map flex-shrink-0"
                                  title={`Open ${meal.restaurant_name || meal.suggestion} in Google Maps`}
                                >
                                  <span>View on Map</span>
                                  <ExternalLink className="w-3 h-3 group-hover/map:translate-x-0.5 transition-transform" />
                                </a>
                              ) : (
                                <span className="text-[11px] text-charcoal-muted/70 italic flex-shrink-0">
                                  Location to be confirmed
                                </span>
                              )}
                            </div>

                            {/* Individual Traveler Dietary Suitability Badge */}
                            {meal.suitable_for && (
                              <div className={`mt-2.5 p-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 ${
                                meal.suitable_for.includes('needs confirmation')
                                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                                  : 'bg-white border-beige-200 text-charcoal-700'
                              }`}>
                                <span className="text-sage-600">👤</span>
                                <span>{meal.suitable_for}</span>
                              </div>
                            )}

                            {/* Dietary Tags */}
                            {meal.dietary_tags && meal.dietary_tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-2">
                                {meal.dietary_tags.map((tag, tIdx) => (
                                  <span key={tIdx} className="px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/60">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Restaurant verification advisory */}
                            <p className="mt-2 text-[11px] text-charcoal-muted leading-tight">
                              Please verify daily ingredients and preparation directly with the restaurant.
                            </p>
                          </div>

                          <span className={`mt-3 text-xs font-bold ${meal.is_vegetarian ? 'text-sage-700' : 'text-charcoal-600'}`}>
                            {meal.is_vegetarian ? '🌱 Vegetarian option' : '🍽️ Non-vegetarian / Regional Specialty'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            )}
          </section>

          {/* Conversational Itinerary Modification Section */}
          <section className="bg-white border border-beige-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-sage-600 animate-pulse" />
              <h3 className="text-lg font-bold text-charcoal">Conversational Itinerary Modification</h3>
            </div>
            <p className="text-xs text-charcoal-muted">
              Ask the AI agent to adjust your itinerary dynamically (e.g. adjust trip duration, change pace, or optimize costs) while preserving unaffected days and recalculating your budget.
            </p>

            {/* Quick chips */}
            <div className="flex flex-wrap gap-2 pt-1">
              {quickModifications.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleModifyItinerary(q)}
                  disabled={modifying}
                  className="py-1.5 px-3 rounded-full bg-beige-100 hover:bg-beige-200 border border-beige-200 text-xs font-medium text-charcoal transition-colors disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Custom Instruction Input */}
            <div className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={modifyInstruction}
                onChange={(e) => setModifyInstruction(e.target.value)}
                placeholder="e.g. 'Make my five-day trip a three-day trip and keep it under budget'"
                className="flex-1 bg-beige-50 border border-beige-300 rounded-xl px-4 py-3 text-sm text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage-500"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleModifyItinerary();
                }}
              />
              <button
                type="button"
                onClick={() => handleModifyItinerary()}
                disabled={modifying || !modifyInstruction.trim()}
                className="py-3 px-6 rounded-xl bg-sage hover:bg-sage-600 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 shadow-sm"
              >
                {modifying ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Modify</span>
                    <Send className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>

            {/* Processing State */}
            {modifying && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold flex items-center gap-2.5 shadow-sm animate-in fade-in duration-300">
                <RefreshCw className="w-5 h-5 flex-shrink-0 text-amber-600 animate-spin" />
                <span>Understanding your request and updating your itinerary...</span>
              </div>
            )}

            {/* Error Notification */}
            {modifyError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm font-semibold flex items-center gap-2.5 shadow-sm animate-in fade-in duration-300">
                <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600" />
                <span>{modifyError}</span>
              </div>
            )}

            {/* Success Confirmation */}
            {modificationSuccess && (
              <div className="p-3.5 rounded-2xl bg-sage-50 border border-sage-300 text-sage-900 text-sm font-bold flex items-center gap-2.5 shadow-sm animate-in fade-in duration-300">
                <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-sage-700" />
                <span>✓ Your itinerary has been updated successfully!</span>
              </div>
            )}

            {/* Highlighted AI Modification Summary */}
            {modifiedSummary && (
              <div className="p-5 rounded-2xl bg-beige-50 border border-beige-300 shadow-xs space-y-1.5 animate-in fade-in duration-300">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sage-600 flex-shrink-0" />
                  <h4 className="text-sm font-bold text-charcoal">
                    {trip.destination} Expedition
                  </h4>
                </div>
                <p className="text-xs sm:text-sm text-charcoal-700 leading-relaxed italic">
                  "{modifiedSummary.replace(/^["']|["']$/g, '')}"
                </p>
              </div>
            )}
          </section>

          {/* Grounded RAG Sources & Provenance */}
          {structuredContent?.retrieved_sources && structuredContent.retrieved_sources.length > 0 && (
            <section className="bg-white/80 border border-beige-300 rounded-3xl p-6 shadow-sm">
              <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal-muted flex items-center gap-2 mb-3">
                <BookOpen className="w-4 h-4 text-sage-600" />
                <span>Grounded RAG Sources & Citations</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {structuredContent.retrieved_sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-2xl bg-beige-50 border border-beige-200 hover:border-beige-300 flex items-center justify-between text-xs transition-colors group"
                  >
                    <div className="truncate mr-2">
                      <p className="font-semibold text-charcoal group-hover:text-sage-700 truncate">{src.title}</p>
                      <span className="text-xs text-charcoal-muted uppercase">{src.destination} • {src.category}</span>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-charcoal-muted group-hover:text-sage-700 flex-shrink-0" />
                  </a>
                ))}
              </div>
            </section>
          )}

        </div>
      </div>
    </div>
  );
};
