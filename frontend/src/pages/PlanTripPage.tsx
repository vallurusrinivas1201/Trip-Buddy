import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/apiClient';
import { Traveler, TravelerPreferences } from '@/types';
import { TravelBackground } from '@/components/common/TravelBackground';
import { ItineraryLoadingScreen } from '@/components/common/ItineraryLoadingScreen';
import { LocationAutocomplete } from '@/components/trip/LocationAutocomplete';
import { RouteInformationCard } from '@/components/trip/RouteInformationCard';
import { calculateRouteEstimate } from '@/utils/routeEstimates';
import { 
  Compass, Calendar, DollarSign, Users, Plus, Trash2, 
  Sparkles, ArrowRight, ShieldAlert, Heart, Utensils,
  ChevronDown, ChevronUp, Accessibility, Info, ExternalLink,
  Check, RefreshCw, AlertCircle
} from 'lucide-react';

const PLAN_DRAFT_KEY = 'trip_buddy_plan_draft';

const generateTravelerId = () => `traveler_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

export const PlanTripPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useAuth();

  const prefilledDestination = (location.state as any)?.prefilledDestination || 'Kerala';

  // Restore draft from sessionStorage if available
  const getInitialDraft = () => {
    try {
      const saved = sessionStorage.getItem(PLAN_DRAFT_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      // ignore parse errors
    }
    return null;
  };

  const draft = getInitialDraft();

  // Calculate default dates (starting 2 weeks from today)
  const todayStr = useMemo(() => {
    const now = new Date();
    return now.toISOString().split('T')[0];
  }, []);

  const defaultStartDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  }, []);

  const defaultEndDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 18);
    return d.toISOString().split('T')[0];
  }, []);

  // Trip Core Fields
  const [startingPoint, setStartingPoint] = useState<string>(
    draft?.startingPoint ?? 'Hyderabad, Telangana'
  );
  const [destination, setDestination] = useState<string>(
    draft?.destination ?? prefilledDestination
  );
  const [startDate, setStartDate] = useState<string>(draft?.startDate ?? defaultStartDate);
  const [endDate, setEndDate] = useState<string>(draft?.endDate ?? defaultEndDate);
  const [budget, setBudget] = useState<number>(draft?.budget ?? 35000);
  const [travelStyle, setTravelStyle] = useState<string>(draft?.travelStyle ?? 'Comfort');
  const [preferredTransport, setPreferredTransport] = useState<string>(draft?.preferredTransport ?? '');

  // Saved preferences summary from Supabase
  const [savedPrefs, setSavedPrefs] = useState<TravelerPreferences | null>(null);
  const [prefsLoading, setPrefsLoading] = useState<boolean>(true);
  const [prefsError, setPrefsError] = useState<string | null>(null);

  // Multi-travelers with stable unique IDs
  const [travelers, setTravelers] = useState<Traveler[]>(() => {
    if (draft?.travelers && Array.isArray(draft.travelers) && draft.travelers.length > 0) {
      return draft.travelers.map((t: Traveler) => ({ ...t, id: t.id || generateTravelerId() }));
    }
    return [
      {
        id: generateTravelerId(),
        display_name: profile?.full_name || 'Traveler 1',
        age_group: 'Adult',
        interests: ['Nature', 'Adventure'],
        food_preferences: ['Local Food'],
        activity_preferences: ['Hiking', 'Boat Cruise'],
        travel_style: 'Comfort',
        special_requirements: ''
      },
      {
        id: generateTravelerId(),
        display_name: 'Traveler 2',
        age_group: 'Adult',
        interests: ['Food', 'Sightseeing'],
        food_preferences: ['Vegetarian', 'Local Food'],
        activity_preferences: ['Culinary Walk', 'Cultural Heritage'],
        travel_style: 'Comfort',
        special_requirements: ''
      }
    ];
  });

  // Collapsible state for each traveler card keyed by traveler id
  const [collapsedTravelers, setCollapsedTravelers] = useState<Record<string, boolean>>({});

  // Traveler deletion confirmation dialog state
  const [travelerToDelete, setTravelerToDelete] = useState<number | null>(null);

  // Loading & Generation states
  const [loading, setLoading] = useState(false);
  const [createdTripId, setCreatedTripId] = useState<string | null>(null);
  const [progressStep, setProgressStep] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Load user saved preferences from backend
  const fetchSavedPrefs = async () => {
    try {
      setPrefsLoading(true);
      setPrefsError(null);
      const res = await apiClient.get<TravelerPreferences>('/preferences');
      if (res.data) {
        setSavedPrefs(res.data);
        // Set initial travel style from saved preferences if not in draft
        if (!draft?.travelStyle && res.data.travel_style) {
          setTravelStyle(res.data.travel_style);
        }
      }
    } catch (err: any) {
      console.warn('Could not load user saved preferences:', err);
      setPrefsError('Unable to load saved preferences.');
    } finally {
      setPrefsLoading(false);
    }
  };

  useEffect(() => {
    fetchSavedPrefs();
  }, []);

  // Sync first traveler name if profile loads after initial render
  useEffect(() => {
    if (profile?.full_name && travelers[0]?.display_name === 'Traveler 1') {
      setTravelers(prev => {
        const copy = [...prev];
        copy[0] = { ...copy[0], display_name: profile.full_name };
        return copy;
      });
    }
  }, [profile?.full_name]);

  // Calculate route distance and transit options
  const routeEstimate = useMemo(() => {
    return calculateRouteEstimate(startingPoint, destination);
  }, [startingPoint, destination]);

  // Toggle selection for transportation mode
  const handleToggleTransport = (mode: string) => {
    setPreferredTransport(prev => {
      if (!mode) return '';
      const normPrev = prev.trim().toLowerCase();
      const normMode = mode.trim().toLowerCase();
      if (
        normPrev === normMode ||
        (normPrev === 'flight' && normMode.includes('flight')) ||
        (normMode === 'flight' && normPrev.includes('flight')) ||
        (normPrev.includes('car') && normMode.includes('car'))
      ) {
        return '';
      }
      return mode;
    });
  };

  // When route options change, preserve selection if it still exists in new options; otherwise reset gracefully
  useEffect(() => {
    if (!routeEstimate) return;
    if (preferredTransport) {
      const exists = routeEstimate.options.some(opt => {
        const normOpt = opt.name.toLowerCase();
        const normPref = preferredTransport.toLowerCase();
        return (
          normOpt === normPref ||
          (normOpt.includes('flight') && normPref.includes('flight')) ||
          (normOpt.includes('car') && normPref.includes('car'))
        );
      });
      if (!exists) {
        setPreferredTransport('');
      }
    }
  }, [routeEstimate]);

  // Save draft to sessionStorage so user can navigate to Preferences and return without losing data
  useEffect(() => {
    try {
      sessionStorage.setItem(PLAN_DRAFT_KEY, JSON.stringify({
        startingPoint,
        destination,
        startDate,
        endDate,
        budget,
        travelStyle,
        preferredTransport,
        travelers
      }));
    } catch (e) {
      // ignore storage errors
    }
  }, [startingPoint, destination, startDate, endDate, budget, travelStyle, preferredTransport, travelers]);

  // Duration calculation
  const calculateDuration = (): number => {
    if (!startDate || !endDate) return 0;
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diff = (end.getTime() - start.getTime()) / (1000 * 3600 * 24);
    return diff >= 0 ? Math.round(diff) + 1 : 0;
  };

  const durationDays = calculateDuration();

  // Per-person daily budget estimation
  const dailyPerPerson = useMemo(() => {
    if (durationDays <= 0 || travelers.length === 0 || budget <= 0) return 0;
    return Math.round(budget / (travelers.length * durationDays));
  }, [budget, travelers.length, durationDays]);

  // Helper to add traveler
  const addTraveler = () => {
    setErrorMsg(null);
    if (travelers.length >= 8) {
      setErrorMsg('Maximum 8 travelers supported per group trip.');
      return;
    }
    const nextNum = travelers.length + 1;
    setTravelers(prev => [
      ...prev,
      {
        id: generateTravelerId(),
        display_name: `Traveler ${nextNum}`,
        age_group: 'Adult',
        interests: ['Nature', 'Food'],
        food_preferences: ['No Preference'],
        activity_preferences: ['Sightseeing'],
        travel_style: travelStyle,
        special_requirements: ''
      }
    ]);
  };

  // Helper to confirm traveler removal
  const handleRemoveTraveler = (index: number) => {
    if (travelers.length <= 1) {
      setErrorMsg('At least one traveler is required for the trip.');
      return;
    }
    setTravelerToDelete(index);
  };

  const confirmRemoveTraveler = () => {
    if (travelerToDelete !== null) {
      const removedId = travelers[travelerToDelete]?.id;
      setTravelers(prev => prev.filter((_, i) => i !== travelerToDelete));
      if (removedId) {
        setCollapsedTravelers(prev => {
          const next = { ...prev };
          delete next[removedId];
          return next;
        });
      }
      setTravelerToDelete(null);
    }
  };

  const updateTraveler = (index: number, field: keyof Traveler, value: any) => {
    setTravelers(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const toggleCollapse = (id: string) => {
    setCollapsedTravelers(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    setErrorMsg(null);

    if (!startingPoint.trim()) {
      errors.startingPoint = 'Please specify a starting point.';
    }

    if (!destination.trim()) {
      errors.destination = 'Please specify a destination.';
    }

    if (!startDate) {
      errors.startDate = 'Please select a departure date.';
    } else if (startDate < todayStr) {
      errors.startDate = 'Departure date cannot be in the past.';
    }

    if (!endDate) {
      errors.endDate = 'Please select a return date.';
    } else if (endDate < startDate) {
      errors.endDate = 'Return date cannot be earlier than departure date.';
    }

    if (!budget || budget <= 0) {
      errors.budget = 'Please enter a valid positive budget amount in INR.';
    }

    // Validate traveler names
    let hasTravelerError = false;
    travelers.forEach((t, i) => {
      if (!t.display_name.trim()) {
        errors[`traveler_${i}_name`] = `Traveler #${i + 1} requires a valid display name.`;
        hasTravelerError = true;
        // Expand collapsed card if there's an error
        if (t.id) {
          setCollapsedTravelers(prev => ({ ...prev, [t.id!]: false }));
        }
      }
    });

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      if (hasTravelerError) {
        setErrorMsg('Please ensure all group travelers have valid display names.');
      } else {
        setErrorMsg(Object.values(errors)[0]);
      }
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!validateForm()) return;

    // If trip was already created in a previous attempt, proceed directly to it
    if (createdTripId) {
      navigate(`/trips/${createdTripId}`);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setProgressStep('Validating trip parameters & group travelers...');

    try {
      setTimeout(() => setProgressStep('Calculating route distances and transit options...'), 400);
      setTimeout(() => setProgressStep('Synthesizing multi-traveler preferences & dietary choices...'), 1000);
      setTimeout(() => setProgressStep('Connecting to Gemini AI and verified travel knowledge base...'), 1800);

      // 1. Create Trip & save group travelers
      const res = await apiClient.post('/trips', {
        destination: destination.trim(),
        starting_point: startingPoint.trim(),
        start_date: startDate,
        end_date: endDate,
        budget,
        currency: 'INR',
        travel_style: travelStyle,
        preferred_transportation: preferredTransport.trim() ? preferredTransport.trim() : null,
        travelers: travelers.map(t => ({
          display_name: t.display_name.trim(),
          age_group: t.age_group,
          interests: t.interests,
          food_preferences: t.food_preferences,
          activity_preferences: t.activity_preferences,
          travel_style: t.travel_style,
          special_requirements: t.special_requirements || ''
        })),
      });

      const newTrip = res.data;
      setCreatedTripId(newTrip.id);

      // Clear draft on successful creation
      try {
        sessionStorage.removeItem(PLAN_DRAFT_KEY);
      } catch (e) {}

      // Navigate to Trip details where Gemini & RAG synthesize the grounded itinerary
      navigate(`/trips/${newTrip.id}`);
    } catch (err: any) {
      console.error('Failed to create trip:', err);
      const detail = err.response?.data?.error?.message || err.message || 'Failed to create trip.';
      setErrorMsg(detail);
      setLoading(false);
    }
  };

  const availableInterests = ['Nature', 'Adventure', 'Food', 'Culture', 'Sightseeing', 'Beaches', 'Relaxation'];
  const availableFoods = ['Vegetarian', 'Non-vegetarian', 'Local Food', 'Vegan', 'No Preference'];

  if (loading) {
    return <ItineraryLoadingScreen />;
  }

  return (
    <div className="relative min-h-screen text-charcoal py-10 px-4 sm:px-6 lg:px-8">
      {/* Travel Background (25-40% Visibility) */}
      <TravelBackground imageUrl="/images/travel/plan-trip-bg.jpg" opacity={0.34} overlayOpacity={0.50} />

      <div className="max-w-4xl mx-auto relative z-10">
        
        {/* Header with Navigation to Preferences */}
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-sage-dark uppercase tracking-wider mb-1">
              <Compass className="w-4 h-4 text-sage" />
              <span>AI Travel Planner</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-charcoal tracking-tight">
              Plan a Personalized Journey <span className="text-sage-600">✈️</span>
            </h1>
            <p className="text-[#625F57] text-xs sm:text-sm mt-1 max-w-xl font-medium">
              Specify your starting point, destination, travel dates, budget, and individual traveler needs. Our AI synthesizes group interests and designs a balanced, grounded itinerary.
            </p>
          </div>

          {/* Manage Preferences Link */}
          <div className="shrink-0">
            <Link
              to="/preferences"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-beige-50 border border-beige-300 text-xs font-bold text-sage-dark shadow-xs transition-colors hover:border-sage"
            >
              <span>Manage My Preferences</span>
              <ArrowRight className="w-3.5 h-3.5 text-sage" />
            </Link>
          </div>
        </div>

        {/* Saved Preferences Summary Banner */}
        {prefsLoading ? (
          <div className="mb-6 p-3.5 rounded-2xl bg-white/90 border border-beige-300 shadow-xs flex items-center gap-2.5 text-xs text-[#625F57]">
            <div className="w-2 h-2 rounded-full bg-sage animate-pulse shrink-0" />
            <span className="font-semibold text-charcoal">Loading your profile preferences...</span>
          </div>
        ) : prefsError ? (
          <div className="mb-6 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-[#625F57] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Could not load saved profile preferences. Default trip settings will be applied.</span>
            </div>
            <button
              type="button"
              onClick={fetchSavedPrefs}
              className="text-xs font-semibold text-sage-dark underline hover:text-sage"
            >
              Retry
            </button>
          </div>
        ) : savedPrefs && (savedPrefs.travel_style || (savedPrefs.food_preferences && savedPrefs.food_preferences.length > 0)) ? (
          <div className="mb-6 p-3.5 rounded-2xl bg-white/95 border border-beige-300 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-sage shrink-0" />
              <span className="font-bold text-[#3B3831]">Your Profile Preferences Loaded:</span>
              <span className="text-[#625F57] font-large ">
                {savedPrefs.travel_style} style · {savedPrefs.food_preferences?.join(', ') || 'Standard Food'} · {savedPrefs.pace} pace
                {savedPrefs.preferred_daily_budget && ` · Daily target: ${savedPrefs.preferred_daily_budget}`}
              </span>
            </div>
            <span className="text-[11px] font-bold text-[#2E4826] bg-[#E8EDE3] px-2.5 py-0.5 rounded-full border border-[#9FB395]">
              Active in AI Planning
            </span>
          </div>
        ) : (
          <div className="mb-6 p-3.5 rounded-2xl bg-beige-50/80 border border-beige-200 text-xs text-[#625F57] flex flex-wrap items-center justify-between gap-2">
            <span>No profile preferences saved yet. You can set your preferences anytime for deeper AI customization.</span>
            <Link to="/preferences" className="text-xs font-semibold text-sage-dark underline hover:text-sage">
              Set Preferences
            </Link>
          </div>
        )}

        {/* Global Error Banner with Retry */}
        {errorMsg && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-start gap-3 shadow-sm animate-in fade-in duration-200">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 text-rose-600 mt-0.5" />
            <div className="flex-1">
              <span className="font-bold block text-sm">Unable to generate trip itinerary</span>
              <p className="mt-0.5 opacity-90">{errorMsg}</p>
            </div>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl bg-rose-200 hover:bg-rose-300 text-rose-950 font-semibold text-xs transition-colors shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          
          {/* ========================================================================= */}
          {/* SECTION 1: TRIP CORE PARAMETERS                                          */}
          {/* ========================================================================= */}
          <div className="bg-white/95 border border-beige-300 rounded-3xl p-6 sm:p-8 backdrop-blur-md space-y-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-charcoal flex items-center gap-2">
                <Calendar className="w-5 h-5 text-sage" />
                <span>Trip Core Parameters</span>
              </h2>
              <span className="text-xs text-[#625F57] font-semibold">Step 1 of 2</span>
            </div>

            {/* Starting Point & Destination (Responsive Grid) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LocationAutocomplete
                id="starting-point-input"
                label="Starting Point"
                value={startingPoint}
                onChange={setStartingPoint}
                placeholder="e.g. Hyderabad, Telangana"
                required
                helperText="Where will your journey depart from?"
                error={fieldErrors.startingPoint}
              />

              <LocationAutocomplete
                id="destination-input"
                label="Destination"
                value={destination}
                onChange={setDestination}
                placeholder="e.g. Kerala, Goa, Manali, Paris"
                required
                helperText="Where are you traveling to?"
                error={fieldErrors.destination}
              />
            </div>

            {/* Route Distance, Duration & Transportation Section */}
            <RouteInformationCard
              estimate={routeEstimate}
              selectedTransport={preferredTransport}
              onSelectTransport={handleToggleTransport}
              startingPoint={startingPoint}
              destination={destination}
            />

            {/* Dates, Budget & Travel Style (Responsive Grid) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              
              {/* Departure Date */}
              <div>
                <label htmlFor="start-date-input" className="block text-xs font-bold text-charcoal mb-1.5 uppercase tracking-wider">
                  Departure Date <span className="text-rose-500">*</span>
                </label>
                <input
                  id="start-date-input"
                  type="date"
                  value={startDate}
                  min={todayStr}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                  className={`w-full bg-beige-50 border rounded-xl px-4 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 ${
                    fieldErrors.startDate ? 'border-rose-400 focus:ring-rose-400' : 'border-beige-300 focus:ring-sage'
                  }`}
                />
                {fieldErrors.startDate && (
                  <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.startDate}</p>
                )}
              </div>

              {/* Return Date */}
              <div>
                <label htmlFor="end-date-input" className="block text-xs font-bold text-charcoal mb-1.5 uppercase tracking-wider">
                  Return Date <span className="text-rose-500">*</span>
                </label>
                <input
                  id="end-date-input"
                  type="date"
                  value={endDate}
                  min={startDate || todayStr}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                  className={`w-full bg-beige-50 border rounded-xl px-4 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 ${
                    fieldErrors.endDate ? 'border-rose-400 focus:ring-rose-400' : 'border-beige-300 focus:ring-sage'
                  }`}
                />
                {fieldErrors.endDate && (
                  <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.endDate}</p>
                )}
              </div>

              {/* Adjustable Travel Style Dropdown */}
              <div>
                <label htmlFor="travel-style-select" className="block text-xs font-bold text-charcoal mb-1.5 uppercase tracking-wider">
                  Trip Travel Style
                </label>
                <div className="relative">
                  <select
                    id="travel-style-select"
                    value={travelStyle}
                    onChange={(e) => setTravelStyle(e.target.value)}
                    className="w-full bg-beige-50 border border-beige-300 rounded-xl px-4 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-sage font-medium appearance-none pr-8 cursor-pointer"
                  >
                    <option value="Budget">Budget (Economical stays & local transit)</option>
                    <option value="Comfort">Comfort (Standard 3-star stays & private cabs)</option>
                    <option value="Luxury">Luxury (Boutique resorts & premium flights)</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-charcoal-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <span className="text-[13px] font-medium text-[#625F57] mt-1 block">
                  Trip-specific: does not overwrite your profile preference
                </span>
              </div>

            </div>

            {/* Total Group Budget & Affordability Breakdown */}
            <div className="pt-2 border-t border-beige-200 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label htmlFor="budget-input" className="block text-xs font-bold text-charcoal mb-1 uppercase tracking-wider">
                    Total Group Budget (INR ₹) <span className="text-rose-500">*</span>
                  </label>
                  <p className="text-xs text-[#625F57] font-medium mb-1.5">
                    Total budget for all travelers for the entire trip.
                  </p>
                  <div className="relative max-w-sm">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted font-bold text-sm">₹</span>
                    <input
                      id="budget-input"
                      type="number"
                      value={budget}
                      onChange={(e) => setBudget(Math.max(0, Number(e.target.value)))}
                      min={1000}
                      step={1000}
                      required
                      placeholder="e.g. 35000"
                      className={`w-full bg-beige-50 border rounded-xl pl-8 pr-4 py-2.5 text-sm font-semibold text-charcoal focus:outline-none focus:ring-2 ${
                        fieldErrors.budget ? 'border-rose-400 focus:ring-rose-400' : 'border-beige-300 focus:ring-sage'
                      }`}
                    />
                  </div>
                  {fieldErrors.budget && (
                    <p className="text-[11px] text-rose-600 mt-1">{fieldErrors.budget}</p>
                  )}
                </div>

                {/* Duration & Budget Estimation Summary */}
                <div className="bg-beige-50/90 border border-beige-300/80 rounded-2xl p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#625F57] font-medium">Trip Duration:</span>
                    <span className="font-bold text-charcoal">
                      {durationDays > 0 ? `${durationDays} Days (Departure to Return, inclusive)` : 'Invalid Dates'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#625F57] font-medium">Avg. Daily Budget:</span>
                    <span className="font-bold text-sage-dark">
                      ~₹{dailyPerPerson.toLocaleString()} / person / day
                    </span>
                  </div>

                  {savedPrefs?.preferred_daily_budget && (
                    <p className="text-xs text-[#625F57] font-medium pt-1.5 border-t border-beige-200">
                      Profile daily target: <strong className="font-semibold text-charcoal">{savedPrefs.preferred_daily_budget}</strong>. The AI balances activities within the ₹{budget.toLocaleString()} group ceiling.
                    </p>
                  )}
                </div>
              </div>
            </div>

          </div>

          {/* ========================================================================= */}
          {/* SECTION 2: MULTIPLE GROUP TRAVELERS                                       */}
          {/* ========================================================================= */}
          <div className="bg-white/95 border border-beige-300 rounded-3xl p-6 sm:p-8 backdrop-blur-md space-y-6 shadow-sm">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-lg font-bold text-charcoal flex items-center gap-2">
                  <Users className="w-5 h-5 text-sage" />
                  <span>Group Travelers ({travelers.length})</span>
                </h2>
                <p className="text-xs text-[#625F57] font-medium mt-0.5">
                  Specify dietary choices, interests, and individual accessibility requirements for each traveler.
                </p>
              </div>

              <button
                type="button"
                onClick={addTraveler}
                disabled={travelers.length >= 8}
                className="py-2 px-3.5 rounded-xl bg-white hover:bg-beige-50 border border-beige-300 text-xs font-semibold text-charcoal flex items-center gap-1.5 transition-colors shadow-xs disabled:opacity-50"
              >
                <Plus className="w-4 h-4 text-sage" />
                <span>Add Traveler</span>
              </button>
            </div>

            {/* Traveler Cards List */}
            <div className="space-y-4">
              {travelers.map((t, idx) => {
                const travelerId = t.id || `idx_${idx}`;
                const isCollapsed = Boolean(collapsedTravelers[travelerId]);
                const isPrimary = idx === 0;

                return (
                  <div 
                    key={travelerId}
                    className="rounded-2xl bg-beige-50/70 border border-beige-300 transition-all overflow-hidden"
                  >
                    {/* Traveler Header */}
                    <div className="p-4 bg-white/70 border-b border-beige-200/80 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleCollapse(travelerId)}
                          className="text-charcoal-muted hover:text-charcoal p-0.5 transition-colors"
                          title={isCollapsed ? 'Expand card' : 'Collapse card'}
                        >
                          {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                        </button>

                        <span className="text-xs font-bold uppercase tracking-wider text-sage-dark flex items-center gap-1.5">
                          <span>Traveler #{idx + 1}</span>
                          {isPrimary && (
                            <span className="text-[10px] lowercase font-medium bg-sage-100 text-sage-dark px-2 py-0.2 rounded-full">
                              (Primary Organizer)
                            </span>
                          )}
                        </span>

                        {isCollapsed && (
                          <span className="text-xs font-semibold text-charcoal ml-2">
                            {t.display_name} · <span className="text-[#625F57] text-[11px] font-normal">{t.age_group} · {t.interests.length} interests</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {travelers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTraveler(idx)}
                            className="text-charcoal-muted hover:text-rose-600 p-1.5 transition-colors rounded-lg hover:bg-rose-50"
                            title="Remove traveler"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Traveler Body (Collapsible) */}
                    {!isCollapsed && (
                      <div className="p-5 space-y-4 animate-in fade-in duration-150">
                        
                        {/* Name and Age Group */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[11px] font-bold text-charcoal mb-1 uppercase tracking-wider">
                              Display Name <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={t.display_name}
                              onChange={(e) => updateTraveler(idx, 'display_name', e.target.value)}
                              className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-charcoal focus:outline-none focus:ring-2 ${
                                fieldErrors[`traveler_${idx}_name`] ? 'border-rose-400 focus:ring-rose-400' : 'border-beige-300 focus:ring-sage'
                              }`}
                              placeholder="e.g. Aarav"
                              required
                            />
                            {fieldErrors[`traveler_${idx}_name`] && (
                              <p className="text-[10px] text-rose-600 mt-1">{fieldErrors[`traveler_${idx}_name`]}</p>
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-charcoal mb-1 uppercase tracking-wider">
                              Age Group
                            </label>
                            <select
                              value={t.age_group}
                              onChange={(e) => updateTraveler(idx, 'age_group', e.target.value)}
                              className="w-full bg-white border border-beige-300 rounded-xl px-3.5 py-2 text-xs text-charcoal focus:outline-none focus:ring-2 focus:ring-sage font-medium"
                            >
                              <option value="Adult">Adult (18–60 yrs)</option>
                              <option value="Child">Child (under 18 yrs)</option>
                              <option value="Senior">Senior (60+ yrs)</option>
                            </select>
                          </div>
                        </div>

                        {/* Interests Pills */}
                        <div>
                          <label className="block text-[11px] font-bold text-charcoal mb-1.5 flex items-center gap-1 uppercase tracking-wider">
                            <Heart className="w-3.5 h-3.5 text-sage" />
                            <span>Interests</span>
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {availableInterests.map(interest => {
                              const active = t.interests.includes(interest);
                              return (
                                <button
                                  key={interest}
                                  type="button"
                                  onClick={() => {
                                    const newInterests = active
                                      ? t.interests.filter(i => i !== interest)
                                      : [...t.interests, interest];
                                    updateTraveler(idx, 'interests', newInterests);
                                  }}
                                  className={`py-1 px-2.5 rounded-lg text-[11px] font-semibold transition-all ${
                                    active
                                      ? 'bg-sage text-white shadow-xs'
                                      : 'bg-white text-[#625F57] border border-beige-300 hover:text-charcoal'
                                  }`}
                                >
                                  {interest}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Food Preferences Pills */}
                        <div>
                          <label className="block text-[11px] font-bold text-charcoal mb-1.5 flex items-center gap-1 uppercase tracking-wider">
                            <Utensils className="w-3.5 h-3.5 text-amber-600" />
                            <span>Food Preferences</span>
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {availableFoods.map(food => {
                              const active = t.food_preferences.includes(food);
                              return (
                                <button
                                  key={food}
                                  type="button"
                                  onClick={() => {
                                    const newFoods = active
                                      ? t.food_preferences.filter(f => f !== food)
                                      : [...t.food_preferences, food];
                                    updateTraveler(idx, 'food_preferences', newFoods);
                                  }}
                                  className={`py-1 px-2.5 rounded-lg text-[11px] font-semibold transition-all ${
                                    active
                                      ? 'bg-earth text-white shadow-xs'
                                      : 'bg-white text-[#625F57] border border-beige-300 hover:text-charcoal'
                                  }`}
                                >
                                  {food}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Accessibility or Health Considerations */}
                        <div>
                          <label className="block text-[11px] font-bold text-charcoal mb-1 flex items-center gap-1.5 uppercase tracking-wider">
                            <Accessibility className="w-3.5 h-3.5 text-sage" />
                            <span>Accessibility or Health Considerations (Optional)</span>
                          </label>
                          <input
                            type="text"
                            value={t.special_requirements || ''}
                            onChange={(e) => updateTraveler(idx, 'special_requirements', e.target.value)}
                            placeholder="Mobility needs, accessibility requirements, rest breaks, or other travel considerations."
                            className="w-full bg-white border border-beige-300 rounded-xl px-3.5 py-2 text-xs text-charcoal placeholder-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage"
                          />
                          <span className="text-[13px] text-[#625F57] font-medium mt-1 block">
                            Our AI will accommodate pacing, gentle walking routes, and accessibility requirements for this traveler.
                          </span>
                        </div>

                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SUBMISSION FOOTER                                                         */}
          {/* ========================================================================= */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="py-3 px-5 rounded-2xl bg-white hover:bg-beige-50 border border-beige-300 text-xs font-semibold text-charcoal transition-colors shadow-xs w-full sm:w-auto"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="py-3.5 px-8 rounded-2xl bg-sage hover:bg-sage-hover text-white font-bold text-sm shadow-md shadow-sage/20 flex items-center justify-center gap-2.5 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 w-full sm:w-auto"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span className="text-xs">{progressStep || 'Creating your personalized itinerary...'}</span>
                </div>
              ) : (
                <>
                  <span>Generate My Itinerary</span>
                  <Sparkles className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

        </form>

      </div>

      {/* Traveler Deletion Confirmation Dialog Modal */}
      {travelerToDelete !== null && (
        <div className="fixed inset-0 z-50 bg-charcoal/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-beige-300 rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
              <Trash2 className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-charcoal">Remove Traveler?</h3>
            <p className="text-xs text-[#625F57] mt-1.5 font-medium">
              Are you sure you want to remove <strong className="text-charcoal">{travelers[travelerToDelete]?.display_name}</strong> from this trip? Their interests and preferences will be cleared.
            </p>
            <div className="flex items-center justify-end gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setTravelerToDelete(null)}
                className="px-4 py-2 rounded-xl bg-beige-100 hover:bg-beige-200 text-xs font-semibold text-charcoal transition-colors"
              >
                Keep Traveler
              </button>
              <button
                type="button"
                onClick={confirmRemoveTraveler}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white transition-colors"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default PlanTripPage;
