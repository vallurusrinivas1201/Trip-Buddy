import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { apiClient } from '@/lib/apiClient';
import { Trip, CompanionMessage } from '@/types';
import { TravelBackground } from '@/components/common/TravelBackground';
import { FormattedMessage, extractCleanMessage } from '@/components/common/FormattedMessage';
import { 
  Compass, Send, User as UserIcon, Calendar, CheckCircle2, 
  Clock, AlertCircle, RefreshCw, ChevronDown, ExternalLink, Sparkles
} from 'lucide-react';

export interface TripLifecycleInfo {
  stage: 'upcoming' | 'ongoing' | 'completed';
  currentDay: number;
  daysOffset: number;
  badgeText: string;
}

export function formatTripDates(trip: Trip): string {
  if (!trip.start_date) return `${trip.duration_days} Days`;
  try {
    const s = new Date(trip.start_date);
    const e = trip.end_date ? new Date(trip.end_date) : s;
    const sStr = s.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const eStr = e.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    if (sStr === eStr) return sStr;
    // If same month and year
    if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
      return `${s.getDate()}–${e.getDate()} ${s.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`;
    }
    return `${sStr} – ${eStr}`;
  } catch {
    return `${trip.duration_days} Days`;
  }
}

export function getTripLifecycle(trip: Trip): TripLifecycleInfo {
  const duration = trip.duration_days || 1;
  if (!trip.start_date) {
    return { stage: 'upcoming', currentDay: 1, daysOffset: 0, badgeText: 'Planning' };
  }

  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = new Date(trip.start_date);
    start.setHours(0, 0, 0, 0);

    const end = trip.end_date ? new Date(trip.end_date) : new Date(start);
    end.setHours(0, 0, 0, 0);

    if (today.getTime() < start.getTime()) {
      const diffDays = Math.max(1, Math.round((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
      return {
        stage: 'upcoming',
        currentDay: 1,
        daysOffset: diffDays,
        badgeText: diffDays === 1 ? 'Upcoming tomorrow' : `Upcoming in ${diffDays} days`
      };
    } else if (today.getTime() >= start.getTime() && today.getTime() <= end.getTime()) {
      const activeDay = Math.min(
        duration,
        Math.max(1, Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1)
      );
      return {
        stage: 'ongoing',
        currentDay: activeDay,
        daysOffset: 0,
        badgeText: `Day ${activeDay} of ${duration} (Active Journey)`
      };
    } else {
      const diffDays = Math.max(1, Math.round((today.getTime() - end.getTime()) / (1000 * 60 * 60 * 24)));
      return {
        stage: 'completed',
        currentDay: duration,
        daysOffset: diffDays,
        badgeText: diffDays === 1 ? 'Completed yesterday' : `Completed ${diffDays} days ago`
      };
    }
  } catch {
    return { stage: 'upcoming', currentDay: 1, daysOffset: 0, badgeText: 'Planned Trip' };
  }
}

export function getLifecyclePromptPills(lifecycle: TripLifecycleInfo, destination: string): string[] {
  switch (lifecycle.stage) {
    case 'upcoming':
      return [
        `What should I pack for my ${destination} trip?`,
        `Compare budget and premium plans for ${destination}`,
        'Suggest alternatives to activities in my itinerary',
        'How can I reduce my total travel cost?'
      ];
    case 'ongoing':
      return [
        `What's planned for Day ${lifecycle.currentDay} in ${destination}?`,
        'Suggest an authentic restaurant nearby',
        'What can we do if it rains today?',
        'What is the cheapest way to reach our next stop?'
      ];
    case 'completed':
      return [
        `Summarize my ${destination} trip highlights`,
        'What were the main activities in my itinerary?',
        'Help me create a travel story from this trip',
        'What would you improve if I visited again?'
      ];
  }
}

export const CompanionPage: React.FC = () => {
  const { tripId } = useParams<{ tripId: string }>();
  const navigate = useNavigate();
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [inputQuery, setInputQuery] = useState('');
  const [messages, setMessages] = useState<CompanionMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingTrips, setFetchingTrips] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedQuery, setLastFailedQuery] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const tripsRef = useRef<Trip[]>([]);
  const isMountedRef = useRef(true);
  const sendingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const scrollToBottom = () => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, loading]);

  // 1. Fetch user's saved trips once (and sync activeTrip when route tripId changes)
  useEffect(() => {
    const existingTrips = tripsRef.current;
    if (existingTrips.length > 0) {
      if (tripId) {
        const matched = existingTrips.find((t) => t.id === tripId);
        if (matched) {
          setActiveTrip(matched);
          return;
        }
      } else {
        return;
      }
    }

    const controller = new AbortController();
    let cancelled = false;

    const fetchTrips = async () => {
      setFetchingTrips(true);
      try {
        const res = await apiClient.get<Trip[]>('/trips', { signal: controller.signal });
        if (cancelled) return;
        const userTrips = res.data || [];
        tripsRef.current = userTrips;
        setTrips(userTrips);

        if (tripId) {
          const matched = userTrips.find((t) => t.id === tripId);
          if (matched) {
            setActiveTrip(matched);
          } else if (userTrips.length > 0) {
            setActiveTrip(userTrips[0]);
          }
        } else if (userTrips.length > 0) {
          setActiveTrip(userTrips[0]);
        }
      } catch (err: any) {
        if (!cancelled && err?.name !== 'CanceledError') {
          console.warn('Failed to load trips for companion mode:', err);
        }
      } finally {
        if (!cancelled) {
          setFetchingTrips(false);
        }
      }
    };
    fetchTrips();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [tripId]);

  // 2. Initialize or fetch conversation history when active trip changes
  useEffect(() => {
    if (!activeTrip) return;

    setError(null);
    setLastFailedQuery(null);

    const controller = new AbortController();
    let cancelled = false;

    const loadTripConversation = async () => {
      const lifecycle = getTripLifecycle(activeTrip);
      const pills = getLifecyclePromptPills(lifecycle, activeTrip.destination);

      let initialWelcome = '';
      if (lifecycle.stage === 'upcoming') {
        initialWelcome = `Hi! I am your personal Trip Companion for **${activeTrip.destination}** (${formatTripDates(activeTrip)}). Since your trip is upcoming, ask me about packing recommendations, comparing budget vs luxury plans, transit alternatives, or previewing your scheduled itinerary!`;
      } else if (lifecycle.stage === 'ongoing') {
        initialWelcome = `Welcome to **${activeTrip.destination}**! We are on Day ${lifecycle.currentDay} of your adventure. Ask me about today's scheduled activities, nearby regional dining, weather alternatives, or logistics!`;
      } else {
        initialWelcome = `Welcome back from your **${activeTrip.destination}** expedition! I can help summarize your trip highlights, formulate memories for a Travel Story, or reflect on what to improve next time.`;
      }

      const defaultWelcomeMsg: CompanionMessage = {
        id: `welcome-${activeTrip.id}`,
        role: 'assistant',
        content: initialWelcome,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: pills
      };

      try {
        const res = await apiClient.get<any[]>(`/trips/${activeTrip.id}/companion/messages`, {
          signal: controller.signal
        });
        if (cancelled) return;
        if (res.data && res.data.length > 0) {
          const loaded: CompanionMessage[] = res.data.map((m, idx) => ({
            id: m.id || `msg-${activeTrip.id}-${idx}`,
            role: m.role as 'user' | 'assistant',
            content: extractCleanMessage(m.content),
            timestamp: m.timestamp
              ? new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }));
          setMessages(loaded);
        } else {
          setMessages([defaultWelcomeMsg]);
        }
      } catch (err: any) {
        if (!cancelled && err?.name !== 'CanceledError') {
          setMessages([defaultWelcomeMsg]);
        }
      }
    };

    loadTripConversation();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeTrip?.id]);

  // 3. Switch selected trip
  const handleSwitchTrip = (newTripId: string) => {
    if (!newTripId || newTripId === activeTrip?.id) return;
    const selected = trips.find((t) => t.id === newTripId);
    if (selected) {
      setActiveTrip(selected);
      navigate(`/companion/${selected.id}`, { replace: true });
    }
  };

  // 4. Send query
  const handleSend = async (queryToSend?: string) => {
    const query = (queryToSend || inputQuery).trim();
    if (!query || !activeTrip || loading || sendingRef.current) return;

    sendingRef.current = true;
    setError(null);
    setLastFailedQuery(null);

    const userMsg: CompanionMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // Keep recent history for multi-turn conversational context
    const recentHistory = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setLoading(true);

    try {
      const res = await apiClient.post(`/trips/${activeTrip.id}/companion/chat`, {
        query: query,
        history: recentHistory
      });

      if (!isMountedRef.current) return;

      const cleanResponse = extractCleanMessage(res.data.response);

      const assistantMsg: CompanionMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: cleanResponse,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: res.data.suggestions,
        sources: res.data.sources
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setLastFailedQuery(query);
      const errorDetail = err.response?.data?.error?.message || err.message || 'Unable to retrieve travel companion advice. Please try again.';
      setError(errorDetail);
    } finally {
      sendingRef.current = false;
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  // Empty state when user has no saved trips
  if (!fetchingTrips && (!activeTrip || trips.length === 0)) {
    return (
      <div className="min-h-screen bg-beige-100 flex flex-col items-center justify-center p-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-white border border-beige-300 flex items-center justify-center mx-auto mb-4 text-sage-600 shadow-sm">
          <Compass className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-charcoal">No Saved Trips Found</h2>
        <p className="text-sm text-charcoal-muted mt-2 mb-6 max-w-md leading-relaxed">
          Create your personalized travel itinerary first to activate real-time AI companion guidance, budget comparisons, and local tips.
        </p>
        <Link
          to="/plan"
          className="px-6 py-3 rounded-xl bg-sage hover:bg-sage-600 text-white text-xs font-bold shadow-md transition-colors inline-flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          <span>Plan a Trip</span>
        </Link>
      </div>
    );
  }

  const lifecycle = activeTrip ? getTripLifecycle(activeTrip) : null;
  const currentPromptPills = activeTrip && lifecycle
    ? (messages[messages.length - 1]?.suggestions || getLifecyclePromptPills(lifecycle, activeTrip.destination))
    : [];

  return (
    <div className="relative h-[calc(100vh-4rem)] text-charcoal flex flex-col overflow-hidden">
      {/* Travel Background (25-40% Visibility) */}
      <TravelBackground imageUrl="/images/travel/trip-companion-bg.jpg" opacity={0.32} overlayOpacity={0.52} />

      <div className="relative z-10 max-w-4xl mx-auto w-full px-3 sm:px-6 py-4 sm:py-6 flex-1 flex flex-col min-h-0">
        
        {/* Header with Dynamic Saved-Trip Selector */}
        <div className="bg-white/95 backdrop-blur-md border border-beige-300 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs flex-shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-sage-500 animate-pulse" />
              <h1 className="text-base sm:text-lg font-bold text-charcoal flex items-center gap-1.5">
                <Compass className="w-5 h-5 text-sage-600" />
                <span>Trip Companion Mode</span>
              </h1>
            </div>
            <p className="text-xs text-charcoal-muted mt-0.5">
              Interactive AI travel companion grounded in your saved trip details and verified destination knowledge.
            </p>
          </div>

          {/* Saved-Trip Selector */}
          {activeTrip && trips.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-beige-200">
              <div className="flex items-center gap-2">
                <label htmlFor="trip-selector" className="text-xs text-charcoal-muted font-bold whitespace-nowrap">
                  Choose a trip:
                </label>
                <div className="relative flex-1 sm:flex-initial">
                  <select
                    id="trip-selector"
                    value={activeTrip.id}
                    onChange={(e) => handleSwitchTrip(e.target.value)}
                    className="w-full sm:w-auto appearance-none bg-beige-50 hover:bg-beige-100 border border-beige-300 rounded-xl pl-3 pr-8 py-2 text-xs text-charcoal font-bold focus:outline-none focus:ring-2 focus:ring-sage-500 transition-colors cursor-pointer shadow-2xs"
                  >
                    {trips.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.destination} Expedition — {formatTripDates(t)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-charcoal-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Lifecycle Stage Badge */}
              {lifecycle && (
                <div className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border flex items-center gap-1.5 self-start sm:self-auto ${
                  lifecycle.stage === 'upcoming'
                    ? 'bg-amber-50 text-amber-900 border-amber-200'
                    : lifecycle.stage === 'ongoing'
                    ? 'bg-sage-50 text-sage-900 border-sage-200'
                    : 'bg-stone-50 text-stone-700 border-stone-200'
                }`}>
                  {lifecycle.stage === 'upcoming' && <Calendar className="w-3 h-3 text-amber-600" />}
                  {lifecycle.stage === 'ongoing' && <Clock className="w-3 h-3 text-sage-600" />}
                  {lifecycle.stage === 'completed' && <CheckCircle2 className="w-3 h-3 text-stone-500" />}
                  <span>{lifecycle.badgeText}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Chat Feed Area */}
        <div className="flex-1 overflow-y-auto space-y-3.5 mb-2 pr-1 sm:pr-2 min-h-0">
          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <div 
                key={m.id} 
                className={`flex gap-2.5 sm:gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-full bg-sage flex-shrink-0 flex items-center justify-center text-white text-xs shadow-xs mt-0.5">
                    <Compass className="w-4 h-4" />
                  </div>
                )}
                
                <div className={`max-w-[88%] sm:max-w-2xl rounded-2xl p-4 text-xs shadow-xs ${
                  isUser 
                    ? 'bg-sage text-white rounded-tr-none' 
                    : 'bg-white/95 border border-beige-300 text-charcoal rounded-tl-none'
                }`}>
                  {isUser ? (
                    <p className="leading-relaxed whitespace-pre-wrap">{m.content}</p>
                  ) : (
                    <FormattedMessage content={m.content} />
                  )}
                  
                  {/* Verified Citations */}
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-beige-200 text-[11px] text-charcoal-muted">
                      <span className="font-bold text-sage-800">Verified Sources: </span>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {m.sources.map((s, idx) => (
                          <a
                            key={idx}
                            href={s.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-beige-50 border border-beige-200 hover:border-sage-300 text-sage-700 hover:text-sage-800 transition-colors"
                          >
                            <span>{s.title}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <span className={`block text-[10px] mt-2 text-right ${isUser ? 'text-white/75' : 'text-charcoal-muted/70'}`}>
                    {m.timestamp}
                  </span>
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-full bg-beige-200 flex-shrink-0 flex items-center justify-center text-charcoal text-xs border border-beige-300 mt-0.5">
                    <UserIcon className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {/* User-friendly Loading Message */}
          {loading && (
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/80 border border-beige-200 max-w-sm shadow-xs animate-in fade-in duration-300">
              <div className="w-7 h-7 rounded-full bg-sage/20 flex items-center justify-center flex-shrink-0">
                <Compass className="w-4 h-4 animate-spin text-sage-700" />
              </div>
              <span className="text-xs font-medium text-charcoal italic">
                Trip Companion is preparing your answer...
              </span>
            </div>
          )}

          {/* Actionable Error & Retry */}
          {error && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs shadow-xs">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span className="truncate">{error}</span>
              </div>
              {lastFailedQuery && (
                <button
                  type="button"
                  onClick={() => handleSend(lastFailedQuery)}
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1 flex-shrink-0 shadow-2xs transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Anchored Composer Area */}
        <div className="flex-shrink-0 pt-1">
          {/* Prompt Chips: Wrap on desktop, smooth horizontal scroll on mobile */}
          {currentPromptPills && currentPromptPills.length > 0 && (
            <div className="flex flex-wrap sm:flex-wrap overflow-x-auto gap-1.5 sm:gap-2 mb-2 pb-1 scrollbar-none">
              {currentPromptPills.map((pill, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(pill)}
                  disabled={loading}
                  className="py-1.5 px-3 rounded-full bg-white hover:bg-beige-50 border border-beige-300 hover:border-sage-400 text-[11px] font-semibold text-charcoal-700 hover:text-charcoal transition-all shadow-2xs hover:scale-[1.02] disabled:opacity-50 disabled:pointer-events-none text-left"
                >
                  {pill}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <div className="bg-white border border-beige-300 rounded-2xl p-1.5 sm:p-2 flex items-center gap-2 shadow-sm focus-within:ring-2 focus-within:ring-sage-500 transition-all">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder={`Ask about ${activeTrip?.destination || 'your trip'} (e.g. compare plans, packing, today's schedule)...`}
              className="flex-1 bg-transparent px-3 py-2 text-xs text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none"
              disabled={loading}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={loading || !inputQuery.trim()}
              className="p-2.5 rounded-xl bg-sage hover:bg-sage-600 disabled:opacity-40 text-white font-bold transition-all shadow-xs flex items-center justify-center flex-shrink-0"
              title="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
