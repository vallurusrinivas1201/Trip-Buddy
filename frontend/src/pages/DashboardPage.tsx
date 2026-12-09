import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/apiClient';
import { DESTINATIONS, DestinationTheme } from '@/config/destinations';
import { ImageWithFallback } from '@/components/common/ImageWithFallback';
import { Footer } from '@/components/common/Footer';
import { Trip } from '@/types';
import { 
  Compass, PlusCircle, Calendar, MapPin, Sparkles, 
  ArrowRight, DollarSign, BookOpen 
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);

  useEffect(() => {
    const fetchUserTrips = async () => {
      try {
        const res = await apiClient.get<Trip[]>('/trips');
        setTrips(res.data || []);
      } catch (err) {
        console.warn('Could not load user trips from backend:', err);
      } finally {
        setLoadingTrips(false);
      }
    };
    fetchUserTrips();
  }, []);

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Traveler';

  // Truthful active trip determination:
  // Pick currently in-progress trip first, then upcoming ready/planning, then most recent trip
  const currentTrip = trips.find(t => t.status === 'in_progress')
    || trips.find(t => t.status === 'ready')
    || trips.find(t => t.status === 'planning')
    || (trips.length > 0 ? trips[0] : null);

  // Status configuration helper for active trip card
  const getStatusConfig = (trip: Trip) => {
    const today = new Date().toISOString().split('T')[0];
    const rawStatus = (trip.status || (trip.has_itinerary ? 'ready' : 'planning')).toLowerCase();

    // Check if dates have passed
    if (trip.end_date && trip.end_date < today) {
      return {
        label: 'Completed',
        badgeClass: 'bg-beige-200 text-charcoal border-beige-300',
        dotClass: 'bg-charcoal/50',
        actionLabel: 'View Itinerary',
        icon: ArrowRight,
      };
    }

    // Check if currently traveling
    if (rawStatus === 'in_progress' || (trip.start_date && trip.end_date && trip.start_date <= today && today <= trip.end_date)) {
      return {
        label: 'In Progress',
        badgeClass: 'bg-blue-50 text-blue-900 border-blue-200',
        dotClass: 'bg-blue-500 animate-pulse',
        actionLabel: 'Open Itinerary',
        icon: ArrowRight,
      };
    }

    // Check if itinerary is ready
    if (rawStatus === 'ready' || rawStatus === 'itinerary_ready' || trip.has_itinerary) {
      return {
        label: 'Itinerary Ready',
        badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
        dotClass: 'bg-emerald-600',
        actionLabel: 'Open Itinerary',
        icon: ArrowRight,
      };
    }

    // Default: trip is still being planned
    return {
      label: 'Planning',
      badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
      dotClass: 'bg-amber-500',
      actionLabel: 'Generate Itinerary',
      icon: Sparkles,
    };
  };

  const domesticDestinations = ['hyderabad', 'kerala', 'goa', 'manali', 'rajasthan', 'delhi', 'ooty', 'bengaluru']
    .map(id => DESTINATIONS[id])
    .filter(Boolean);

  const internationalDestinations = ['paris', 'tokyo', 'bali']
    .map(id => DESTINATIONS[id])
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-beige-100 text-charcoal flex flex-col justify-between">
      
      {/* Hero Welcome Banner (Clean Warm Beige, No Background Image) */}
      <section className="relative overflow-hidden py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-b border-beige-300 bg-gradient-to-r from-beige-200/50 via-beige-50 to-beige-200/30">
        <div className="max-w-7xl mx-auto relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sage/10 border border-sage/30 text-sage-dark text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5 text-sage" />
              <span>AI-Powered Travel Intelligence</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-charcoal tracking-tight">
              Welcome back, <span className="text-sage">{displayName}</span>!
            </h1>
            <p className="text-charcoal-muted mt-2 text-sm sm:text-base max-w-xl">
              Your next adventure starts here. Discover destinations, create personalized multi-traveler itineraries, manage your budget, and explore with your AI-powered travel companion.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/plan"
              className="py-3.5 px-6 rounded-2xl bg-sage hover:bg-sage-hover text-white font-semibold text-sm shadow-md shadow-sage/20 flex items-center gap-2.5 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <PlusCircle className="w-5 h-5" />
              <span>Plan a New Trip</span>
            </Link>
            <Link
              to="/companion"
              className="py-3.5 px-5 rounded-2xl bg-white hover:bg-beige-50 text-charcoal border border-beige-300 font-semibold text-sm transition-all shadow-xs"
            >
              Trip Companion
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 space-y-14 flex-1 w-full">
        
        {/* Current / Active Trip Highlight */}
        {currentTrip && (() => {
          const statusConfig = getStatusConfig(currentTrip);
          const ActionIcon = statusConfig.icon;
          return (
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-charcoal flex items-center gap-2">
                  <Compass className="w-5 h-5 text-sage" />
                  <span>Your Active Trip</span>
                </h2>
                <Link to="/trips" className="text-xs font-semibold text-sage hover:text-sage-dark flex items-center gap-1">
                  <span>View all ({trips.length})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="relative overflow-hidden rounded-3xl bg-white border border-beige-300 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sage-dark uppercase tracking-wider">
                      <MapPin className="w-4 h-4 text-sage" />
                      <span>{currentTrip.destination}</span>
                    </div>
                    <span className="text-beige-300">•</span>
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusConfig.badgeClass}`}>
                      <span className={`w-2 h-2 rounded-full ${statusConfig.dotClass}`} />
                      <span>{statusConfig.label}</span>
                    </div>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-black text-charcoal tracking-tight">
                    {currentTrip.duration_days} Days in {currentTrip.destination}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-charcoal-muted">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-charcoal-muted" />
                      <span className="font-medium">{currentTrip.start_date} to {currentTrip.end_date}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <DollarSign className="w-4 h-4 text-sage" />
                      <span className="font-semibold text-charcoal">
                        Budget: ₹{currentTrip.budget.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-beige-200">
                  <Link
                    to={`/trips/${currentTrip.id}`}
                    className="py-3 px-5 rounded-xl bg-sage hover:bg-sage-hover text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors shadow-xs"
                  >
                    <span>{statusConfig.actionLabel}</span>
                    <ActionIcon className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/stories"
                    className="py-3 px-4 rounded-xl bg-beige-50 hover:bg-beige-100 text-charcoal border border-beige-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sage" />
                    <span>Travel Story</span>
                  </Link>
                </div>
              </div>
            </section>
          );
        })()}

        {/* Empty state if user has no saved trips */}
        {!loadingTrips && trips.length === 0 && (
          <section className="rounded-3xl bg-white/80 border border-dashed border-beige-300 p-8 text-center max-w-xl mx-auto shadow-xs">
            <Compass className="w-12 h-12 text-sage/60 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-charcoal">No Saved Trips Yet</h3>
            <p className="text-charcoal-muted text-xs sm:text-sm mt-1 mb-5">
              Create your first AI-curated itinerary to experience grounded travel recommendations and dynamic budget tracking.
            </p>
            <Link
              to="/plan"
              className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl bg-sage hover:bg-sage-hover text-white text-xs font-semibold shadow-md transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Plan Your First Trip</span>
            </Link>
          </section>
        )}

        {/* Section A: International Destinations (Paris, Tokyo, Bali) */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sage/15 text-sage-dark border border-sage/30">
                  Global Gateways
                </span>
              </div>
              <h2 className="text-2xl font-black text-charcoal mt-1 tracking-tight">Trending International Escapes</h2>
              <p className="text-xs text-charcoal-muted mt-0.5">Explore iconic global cityscapes, tropical retreats, and architectural wonders</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {internationalDestinations.map((dest: DestinationTheme) => (
              <div
                key={dest.id}
                className="group relative rounded-3xl overflow-hidden bg-white border border-beige-300 hover:border-sage/60 transition-all duration-300 shadow-sm hover:shadow-md flex flex-col justify-between hover:-translate-y-0.5"
              >
                {/* Image */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-beige-200">
                  <ImageWithFallback
                    src={dest.imageUrl}
                    alt={dest.name}
                    fallbackGradient={dest.fallbackGradient || 'from-[#E5DED2] via-[#FAF9F6] to-[#E5DED2]'}
                    fallbackSrc={`/images/${dest.id}.jpg`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal/75 via-charcoal/15 to-transparent pointer-events-none" />
                  <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-md border border-beige-300 text-[10px] font-bold text-charcoal shadow-xs">
                    {dest.state}
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 pointer-events-none">
                    <h3 className="text-xl font-extrabold text-white tracking-tight">{dest.name}</h3>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-charcoal-muted line-clamp-3 leading-relaxed min-h-[3rem]">
                    {dest.description}
                  </p>
                  
                  {/* Card Footer: Plan Trip centered in the middle */}
                  <div className="mt-4 pt-3.5 border-t border-beige-200 flex items-center justify-center">
                    <button
                      onClick={() => navigate('/plan', { state: { prefilledDestination: dest.name } })}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sage hover:bg-sage-hover text-white text-xs font-semibold shadow-xs transition-colors hover:scale-[1.02] active:scale-[0.98]"
                    >
                      <span>Plan Trip</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section B: Domestic Indian Destinations (featuring Charminar Hyderabad, Kerala, Goa, etc.) */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-earth/10 text-earth-dark border border-beige-300">
                  Curated Inspiration
                </span>
              </div>
              <h2 className="text-2xl font-black text-charcoal mt-1 tracking-tight">Popular Indian Destinations</h2>
              <p className="text-xs text-charcoal-muted mt-0.5">Explore verified destinations supported by our grounded travel knowledge base</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {domesticDestinations.map((dest: DestinationTheme) => (
              <div
                key={dest.id}
                className="group relative rounded-3xl overflow-hidden bg-white border border-beige-300 hover:border-sage/60 transition-all duration-300 shadow-sm hover:shadow-md flex flex-col justify-between hover:-translate-y-0.5"
              >
                {/* Image */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-beige-200">
                  <ImageWithFallback
                    src={dest.imageUrl}
                    alt={dest.name}
                    fallbackGradient={dest.fallbackGradient || 'from-[#E5DED2] via-[#FAF9F6] to-[#E5DED2]'}
                    fallbackSrc={`/images/${dest.id}.jpg`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal/75 via-charcoal/15 to-transparent pointer-events-none" />
                  <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-md border border-beige-300 text-[10px] font-bold text-charcoal shadow-xs">
                    {dest.state}
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 pointer-events-none">
                    <h3 className="text-xl font-extrabold text-white tracking-tight">{dest.name}</h3>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-charcoal-muted line-clamp-3 leading-relaxed min-h-[3rem]">
                    {dest.description}
                  </p>
                  
                  {/* Card Footer: Plan Trip centered in the middle */}
                  <div className="mt-4 pt-3.5 border-t border-beige-200 flex items-center justify-center">
                    <button
                      onClick={() => navigate('/plan', { state: { prefilledDestination: dest.name } })}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sage hover:bg-sage-hover text-white text-xs font-semibold shadow-xs transition-colors hover:scale-[1.02] active:scale-[0.98]"
                    >
                      <span>Plan Trip</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

      </div>

      {/* Minimal Elegant Dashboard Footer */}
      <Footer />
    </div>
  );
};
