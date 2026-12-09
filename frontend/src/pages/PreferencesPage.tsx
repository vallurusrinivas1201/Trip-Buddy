import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/apiClient';
import { TravelerPreferences } from '@/types';
import { TravelBackground } from '@/components/common/TravelBackground';
import { 
  Settings, Heart, Utensils, Clock, DollarSign, 
  Check, Save, User as UserIcon, Wallet, Compass, 
  BedDouble, Sparkles, AlertCircle, ArrowRight
} from 'lucide-react';

const STORAGE_KEY = 'trip_buddy_onboarding_draft';

export interface PreferencesPageProps {
  isOnboarding?: boolean;
}

export const PreferencesPage: React.FC<PreferencesPageProps> = ({ isOnboarding: propIsOnboarding }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, refreshProfile, updateLocalProfile } = useAuth();

  const isOnboarding = propIsOnboarding ?? (location.pathname === '/onboarding');

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [travelStyle, setTravelStyle] = useState<'Budget' | 'Comfort' | 'Luxury'>('Comfort');
  const [interests, setInterests] = useState<string[]>(['Nature', 'Food', 'Culture']);
  const [foodPreferences, setFoodPreferences] = useState<string[]>(['Vegetarian', 'Local Food']);
  const [pace, setPace] = useState<'Relaxed' | 'Balanced' | 'Packed'>('Balanced');
  const [accommodation, setAccommodation] = useState('Boutique Resort');
  const [budgetPref, setBudgetPref] = useState('Moderate');
  const [accessibility, setAccessibility] = useState('');

  // Four Smart Preferences
  const [preferredDailyBudget, setPreferredDailyBudget] = useState<string>('Moderate');
  const [customDailyBudget, setCustomDailyBudget] = useState<string>('');
  const [preferredTransportation, setPreferredTransportation] = useState<string[]>(['No preference']);
  const [accommodationStyle, setAccommodationStyle] = useState<string>('No preference');
  const [travelExperiencePriorities, setTravelExperiencePriorities] = useState<string[]>([]);
  const [priorityWarning, setPriorityWarning] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const interestOptions = [
    'Nature', 'Food', 'Adventure', 'Beaches', 'Culture', 
    'History', 'Shopping', 'Photography', 'Nightlife', 'Relaxation'
  ];

  const foodOptions = [
    'Vegetarian', 'Non-vegetarian', 'Vegan', 'Local Food', 'Seafood', 'No Preference'
  ];

  const dailyBudgetOptions = [
    { id: 'Budget-friendly', label: 'Budget-friendly', range: '₹500–₹1,500 per day' },
    { id: 'Moderate', label: 'Moderate', range: '₹1,500–₹3,000 per day' },
    { id: 'Comfortable', label: 'Comfortable', range: '₹3,000–₹6,000 per day' },
    { id: 'Premium', label: 'Premium', range: '₹6,000+ per day' },
    { id: 'Custom', label: 'Custom budget', range: 'Enter your daily spending target' },
  ];

  const transportationOptions = [
    'Public transport',
    'Walking',
    'Taxi / Cab',
    'Rental car',
    'Train',
    'Two-wheeler / Bike',
    'No preference'
  ];

  const accommodationStyleOptions = [
    'Budget hotel',
    'Homestay',
    'Hostel',
    'Resort',
    'Luxury hotel',
    'No preference'
  ];

  const experiencePriorityOptions = [
    'Hidden gems',
    'Famous landmarks',
    'Local culture',
    'Photography spots',
    'Food experiences',
    'Nature and wildlife',
    'Adventure activities',
    'Shopping and markets'
  ];

  // Sync profile name when profile loads
  useEffect(() => {
    if (profile?.full_name && !fullName) {
      setFullName(profile.full_name);
    }
  }, [profile?.full_name]);

  // Load preferences from backend
  useEffect(() => {
    const fetchPrefs = async () => {
      try {
        const res = await apiClient.get<TravelerPreferences>('/preferences');
        if (res.data) {
          if (res.data.travel_style) setTravelStyle(res.data.travel_style);
          if (res.data.interests && res.data.interests.length > 0) setInterests(res.data.interests);
          if (res.data.food_preferences && res.data.food_preferences.length > 0) setFoodPreferences(res.data.food_preferences);
          if (res.data.pace) setPace(res.data.pace);
          if (res.data.accommodation_preferences) setAccommodation(res.data.accommodation_preferences);
          if (res.data.budget_preference) setBudgetPref(res.data.budget_preference);
          if (res.data.accessibility_requirements != null) setAccessibility(res.data.accessibility_requirements);

          // Smart travel preferences
          if (res.data.preferred_daily_budget) {
            setPreferredDailyBudget(res.data.preferred_daily_budget);
          }
          if (res.data.custom_daily_budget != null) {
            setCustomDailyBudget(String(res.data.custom_daily_budget));
          }
          if (res.data.preferred_transportation && res.data.preferred_transportation.length > 0) {
            setPreferredTransportation(res.data.preferred_transportation);
          }
          if (res.data.accommodation_style) {
            setAccommodationStyle(res.data.accommodation_style);
          } else if (res.data.accommodation_preferences) {
            setAccommodationStyle(res.data.accommodation_preferences);
          }
          if (res.data.travel_experience_priorities && Array.isArray(res.data.travel_experience_priorities)) {
            const validSaved = res.data.travel_experience_priorities.filter(item => experiencePriorityOptions.includes(item));
            setTravelExperiencePriorities(validSaved.slice(0, 2));
          } else {
            setTravelExperiencePriorities([]);
          }
        }
      } catch (err) {
        console.warn('Failed to load user preferences:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPrefs();
  }, []);

  const toggleInterest = (item: string) => {
    setErrorMessage(null);
    setInterests(prev => 
      prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]
    );
  };

  const toggleFood = (item: string) => {
    setErrorMessage(null);
    setFoodPreferences(prev => 
      prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]
    );
  };

  const handleToggleTransportation = (item: string) => {
    if (item === 'No preference') {
      setPreferredTransportation(['No preference']);
      return;
    }
    setPreferredTransportation(prev => {
      const withoutNoPref = prev.filter(t => t !== 'No preference');
      if (withoutNoPref.includes(item)) {
        const remaining = withoutNoPref.filter(t => t !== item);
        return remaining.length > 0 ? remaining : ['No preference'];
      } else {
        return [...withoutNoPref, item];
      }
    });
  };

  const handleTogglePriority = (item: string) => {
    setPriorityWarning(null);
    if (travelExperiencePriorities.includes(item)) {
      setTravelExperiencePriorities(prev => prev.filter(p => p !== item));
    } else {
      if (travelExperiencePriorities.length >= 2) {
        setPriorityWarning('You can select up to 2 priorities. Deselect one first to choose another.');
        return;
      }
      setTravelExperiencePriorities(prev => [...prev, item]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (interests.length === 0) {
      setErrorMessage('Please select at least one interest or travel theme.');
      return;
    }
    if (foodPreferences.length === 0) {
      setErrorMessage('Please select at least one dietary or food preference.');
      return;
    }

    setSaving(true);
    setSavedSuccess(false);

    try {
      // 1. Update Profile name if provided
      if (fullName.trim()) {
        try {
          await apiClient.put('/auth/profile', { full_name: fullName.trim() });
        } catch (nameErr) {
          console.warn('Profile name update notice:', nameErr);
        }
      }

      // 2. Update Preferences
      const payload: Partial<TravelerPreferences> = {
        travel_style: travelStyle,
        interests,
        food_preferences: foodPreferences,
        pace,
        accommodation_preferences: accommodationStyle !== 'No preference' ? accommodationStyle : accommodation,
        activity_preferences: interests,
        budget_preference: preferredDailyBudget === 'Custom' && customDailyBudget ? `Custom: ${customDailyBudget}` : preferredDailyBudget,
        accessibility_requirements: accessibility,
        preferred_daily_budget: preferredDailyBudget,
        custom_daily_budget: preferredDailyBudget === 'Custom' && customDailyBudget ? parseFloat(customDailyBudget) : null,
        preferred_transportation: preferredTransportation,
        accommodation_style: accommodationStyle,
        travel_experience_priorities: travelExperiencePriorities,
      };

      await apiClient.post('/preferences', payload);

      if (isOnboarding) {
        // Mark onboarding completed and route to dashboard
        updateLocalProfile({ onboarding_completed: true });
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch (e) {}
        await refreshProfile();
        navigate('/dashboard', { replace: true });
      } else {
        await refreshProfile();
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 3000);
      }
    } catch (err: any) {
      console.error('Failed to save preferences:', err);
      const detail = err.response?.data?.error?.message || err.message || 'Failed to save preferences.';
      setErrorMessage(detail);
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setErrorMessage(null);
    setSaving(true);
    try {
      const payload: Partial<TravelerPreferences> = {
        travel_style: travelStyle || 'Comfort',
        interests: interests.length > 0 ? interests : ['Nature', 'Food', 'Culture'],
        food_preferences: foodPreferences.length > 0 ? foodPreferences : ['Vegetarian', 'Local Food'],
        pace: pace || 'Balanced',
        accommodation_preferences: accommodationStyle !== 'No preference' ? accommodationStyle : accommodation,
        activity_preferences: interests.length > 0 ? interests : ['Nature', 'Food', 'Culture'],
        budget_preference: preferredDailyBudget === 'Custom' && customDailyBudget ? `Custom: ${customDailyBudget}` : preferredDailyBudget,
        accessibility_requirements: accessibility,
        preferred_daily_budget: preferredDailyBudget,
        custom_daily_budget: preferredDailyBudget === 'Custom' && customDailyBudget ? parseFloat(customDailyBudget) : null,
        preferred_transportation: preferredTransportation,
        accommodation_style: accommodationStyle,
        travel_experience_priorities: travelExperiencePriorities,
      };

      await apiClient.post('/preferences', payload);
    } catch (err) {
      console.warn('Skip fallback notice:', err);
    } finally {
      updateLocalProfile({ onboarding_completed: true });
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
      await refreshProfile();
      navigate('/dashboard', { replace: true });
      setSaving(false);
    }
  };

  return (
    <div className="relative min-h-screen text-charcoal py-10 px-4 sm:px-6 lg:px-8 overflow-hidden">
      {/* Travel Background (25-40% Visibility) */}
      <TravelBackground imageUrl="/images/travel/preferences-bg.jpg" opacity={0.32} overlayOpacity={0.52} />

      <div className="relative z-10 max-w-3xl mx-auto space-y-8">
        
        {/* Header: Onboarding vs Regular Preferences */}
        {isOnboarding ? (
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-sage text-white shadow-md shadow-sage/20 mb-3">
              <Compass className="w-8 h-8 animate-pulse" />
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-charcoal tracking-tight">
              Let's personalize your travel experience <span className="text-sage-600">✈️</span>
            </h1>
            <p className="text-charcoal-muted mt-2 text-xs sm:text-sm max-w-xl mx-auto">
              Our AI uses these preferences to tailor balanced day plans, authentic culinary spots, and budget recommendations for you and your group.
            </p>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-sage-dark uppercase tracking-wider mb-1">
              <Settings className="w-4 h-4 text-sage" />
              <span>Profile & Travel Style</span>
            </div>
            <h1 className="text-3xl font-black text-charcoal tracking-tight">
              Traveler Preferences
            </h1>
            <p className="text-xs text-charcoal-muted mt-1">
              Your journey, your preferences, your personalized travel experience.
            </p>
          </div>
        )}

        {/* Success Notice */}
        {savedSuccess && (
          <div className="p-4 rounded-2xl bg-sage-50 border border-sage-200 text-charcoal text-xs font-semibold flex items-center gap-2 shadow-sm animate-in fade-in duration-300">
            <Check className="w-4 h-4 text-sage" />
            <span>Your preferences have been successfully updated!</span>
          </div>
        )}

        {/* Error Notice */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2.5 shadow-sm animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-semibold block">Could not save preferences</span>
              <span className="opacity-90">{errorMessage}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSave} className="bg-white border border-beige-300 rounded-3xl p-6 sm:p-8 space-y-8 shadow-sm">
          
          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-charcoal mb-1.5 uppercase tracking-wider">
              Full Name
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="w-full bg-beige-50 border border-beige-300 rounded-xl pl-10 pr-4 py-2.5 text-xs text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage"
              />
            </div>
            {user?.email && (
              <span className="block text-[10px] text-charcoal-muted mt-1">Email: {user.email}</span>
            )}
          </div>

          {/* Travel Style */}
          <div>
            <label className="text-xs font-semibold text-charcoal flex items-center gap-2 mb-3 uppercase tracking-wider">
              <DollarSign className="w-4 h-4 text-sage" />
              <span>Travel Style</span>
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(['Budget', 'Comfort', 'Luxury'] as const).map(style => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setTravelStyle(style)}
                  className={`py-2.5 px-4 rounded-xl border text-xs font-bold transition-all ${
                    travelStyle === style
                      ? 'bg-sage text-white border-sage shadow-sm'
                      : 'bg-beige-50 border-beige-200 text-charcoal hover:bg-beige-100'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          {/* Interests */}
          <div>
            <label className="text-xs font-semibold text-charcoal flex items-center gap-2 mb-3 uppercase tracking-wider">
              <Heart className="w-4 h-4 text-rose-500" />
              <span>Interests</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {interestOptions.map(interest => {
                const active = interests.includes(interest);
                return (
                  <button
                    key={interest}
                    type="button"
                    onClick={() => toggleInterest(interest)}
                    className={`py-1.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      active
                        ? 'bg-sage text-white shadow-sm'
                        : 'bg-beige-100 border border-beige-200 text-charcoal hover:bg-beige-200'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    <span>{interest}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Food Preferences */}
          <div>
            <label className="text-xs font-semibold text-charcoal flex items-center gap-2 mb-3 uppercase tracking-wider">
              <Utensils className="w-4 h-4 text-amber-600" />
              <span>Culinary & Dietary Preferences</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {foodOptions.map(food => {
                const active = foodPreferences.includes(food);
                return (
                  <button
                    key={food}
                    type="button"
                    onClick={() => toggleFood(food)}
                    className={`py-1.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      active
                        ? 'bg-earth text-white shadow-sm'
                        : 'bg-beige-100 border border-beige-200 text-charcoal hover:bg-beige-200'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    <span>{food}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pace */}
          <div>
            <label className="text-xs font-semibold text-charcoal flex items-center gap-2 mb-3 uppercase tracking-wider">
              <Clock className="w-4 h-4 text-sage" />
              <span>Preferred Pacing</span>
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(['Relaxed', 'Balanced', 'Packed'] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPace(p)}
                  className={`py-2.5 px-4 rounded-xl border text-xs font-bold transition-all ${
                    pace === p
                      ? 'bg-sage text-white border-sage shadow-sm'
                      : 'bg-beige-50 border-beige-200 text-charcoal hover:bg-beige-100'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* SMART TRAVEL PREFERENCES SECTION                                         */}
          {/* ========================================================================= */}

          {/* 1. Preferred Daily Budget */}
          <div className="pt-6 border-t border-beige-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-1">
              <label className="text-xs font-semibold text-charcoal flex items-center gap-2 uppercase tracking-wider">
                <Wallet className="w-4 h-4 text-sage" />
                <span>Preferred Daily Budget</span>
              </label>
              <span className="text-[10px] font-semibold text-sage-dark bg-sage-50 px-2.5 py-0.5 rounded-full border border-sage-200 w-fit">
                Per person, per day (INR)
              </span>
            </div>
            <p className="text-xs text-charcoal-muted mb-3">
              How much would you like to spend per person each day?
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {dailyBudgetOptions.map(option => {
                const isSelected = preferredDailyBudget === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setPreferredDailyBudget(option.id)}
                    className={`text-left p-3 rounded-xl border transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-sage-50 border-sage shadow-sm'
                        : 'bg-beige-50 border-beige-200 hover:bg-beige-100'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className={`text-xs font-bold ${isSelected ? 'text-sage-dark' : 'text-charcoal'}`}>
                        {option.label}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-sage" />}
                    </div>
                    <span className="text-[11px] text-charcoal-muted mt-1 font-medium">
                      {option.range}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Daily Budget Input */}
            {preferredDailyBudget === 'Custom' && (
              <div className="mt-3 p-3 bg-beige-50 border border-beige-300 rounded-xl max-w-sm">
                <label className="block text-[11px] font-semibold text-charcoal mb-1">
                  Custom Daily Amount (per person)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-charcoal">
                    ₹
                  </span>
                  <input
                    type="number"
                    min="100"
                    step="100"
                    value={customDailyBudget}
                    onChange={(e) => setCustomDailyBudget(e.target.value)}
                    placeholder="e.g. 2500"
                    className="w-full bg-white border border-beige-300 rounded-lg pl-8 pr-16 py-2 text-xs text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage font-medium"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-charcoal-muted font-medium">
                    INR / day
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 2 & 3: Preferred Transportation & Accommodation Style (Responsive 2-Column Grid) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6 border-t border-beige-200">
            
            {/* 2. Preferred Transportation */}
            <div>
              <label className="text-xs font-semibold text-charcoal flex items-center gap-2 mb-1 uppercase tracking-wider">
                <Compass className="w-4 h-4 text-sage" />
                <span>Preferred Transportation</span>
              </label>
              <p className="text-xs text-charcoal-muted mb-3">
                How do you prefer to explore destinations?
              </p>
              <div className="flex flex-wrap gap-2">
                {transportationOptions.map(mode => {
                  const isSelected = preferredTransportation.includes(mode);
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => handleToggleTransportation(mode)}
                      className={`py-1.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                        isSelected
                          ? 'bg-sage text-white shadow-sm'
                          : 'bg-beige-100 border border-beige-200 text-charcoal hover:bg-beige-200'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      <span>{mode}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Accommodation Style */}
            <div>
              <label className="text-xs font-semibold text-charcoal flex items-center gap-2 mb-1 uppercase tracking-wider">
                <BedDouble className="w-4 h-4 text-sage" />
                <span>Accommodation Style</span>
              </label>
              <p className="text-xs text-charcoal-muted mb-3">
                What type of stay suits you best?
              </p>
              <div className="flex flex-wrap gap-2">
                {accommodationStyleOptions.map(style => {
                  const isSelected = accommodationStyle === style;
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setAccommodationStyle(style)}
                      className={`py-1.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                        isSelected
                          ? 'bg-sage text-white shadow-sm'
                          : 'bg-beige-100 border border-beige-200 text-charcoal hover:bg-beige-200'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      <span>{style}</span>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          {/* 4. Travel Experience Priority */}
          <div className="pt-6 border-t border-beige-200">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-charcoal flex items-center gap-2 uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>Travel Experience Priority</span>
              </label>
              <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border transition-colors ${
                travelExperiencePriorities.length === 2
                  ? 'bg-sage-50 text-sage-dark border-sage-300'
                  : 'bg-beige-100 text-charcoal-muted border-beige-200'
              }`}>
                {travelExperiencePriorities.length} of 2 selected
              </span>
            </div>
            <p className="text-xs text-charcoal-muted mb-3">
              What would make your trip special? <span className="text-sage-dark font-medium">(Choose up to 2)</span>
            </p>

            {priorityWarning && (
              <div className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{priorityWarning}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {experiencePriorityOptions.map(priority => {
                const isSelected = travelExperiencePriorities.includes(priority);
                return (
                  <button
                    key={priority}
                    type="button"
                    onClick={() => handleTogglePriority(priority)}
                    className={`py-1.5 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      isSelected
                        ? 'bg-earth text-white shadow-sm'
                        : 'bg-beige-100 border border-beige-200 text-charcoal hover:bg-beige-200'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    <span>{priority}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Special Requirements */}
          <div className="pt-6 border-t border-beige-200">
            <label className="block text-xs font-semibold text-charcoal mb-1.5 uppercase tracking-wider">
              Accessibility or Health Considerations
            </label>
            <input
              type="text"
              value={accessibility}
              onChange={(e) => setAccessibility(e.target.value)}
              placeholder="e.g. low-step routes, senior assistance"
              className="w-full bg-beige-50 border border-beige-300 rounded-xl px-4 py-2.5 text-xs text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage"
            />
          </div>

          {/* Action Footer: Onboarding (Skip + Save & Open Dashboard) vs Regular (Save Preferences) */}
          <div className={`pt-4 border-t border-beige-200 flex items-center ${isOnboarding ? 'justify-between' : 'justify-end'}`}>
            {isOnboarding && (
              <button
                type="button"
                onClick={handleSkip}
                disabled={saving}
                className="text-xs font-semibold text-charcoal-muted hover:text-charcoal transition-colors disabled:opacity-50"
              >
                Skip for now
              </button>
            )}

            <button
              type="submit"
              disabled={saving}
              className="py-3 px-6 rounded-xl bg-sage hover:bg-sage-hover text-white font-bold text-xs flex items-center gap-2 shadow-sm disabled:opacity-50 transition-colors"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : isOnboarding ? (
                <>
                  <span>Save & Open Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Preferences</span>
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};

export default PreferencesPage;
