import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '@/lib/apiClient';
import { Trip } from '@/types';
import { getDestinationTheme, UNIVERSAL_TRAVEL_FALLBACK } from '@/config/destinations';
import { ImageWithFallback } from '@/components/common/ImageWithFallback';
import { TravelBackground } from '@/components/common/TravelBackground';
import { 
  Compass, Calendar, DollarSign, PlusCircle, Trash2, 
  ArrowRight, MessageSquare
} from 'lucide-react';

export const MyTripsPage: React.FC = () => {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTrips = async () => {
    try {
      const res = await apiClient.get<Trip[]>('/trips');
      setTrips(res.data || []);
    } catch (err) {
      console.warn('Failed to fetch trips:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrips();
  }, []);

  const handleDeleteTrip = async (id: string, destination: string) => {
    if (!window.confirm(`Are you sure you want to delete your ${destination} trip?`)) return;

    try {
      await apiClient.delete(`/trips/${id}`);
      setTrips(prev => prev.filter(t => t.id !== id));
    } catch (err: any) {
      alert(err.message || 'Failed to delete trip.');
    }
  };

  return (
    <div className="relative min-h-screen text-charcoal py-10 px-4 sm:px-6 lg:px-8 overflow-hidden">
      {/* Travel Background (25-40% Visibility) */}
      <TravelBackground imageUrl="/images/travel/my-trips-bg.jpg" opacity={0.34} overlayOpacity={0.50} />

      <div className="relative z-10 max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-sage-700 uppercase tracking-wider mb-1">
              <Calendar className="w-4 h-4" />
              <span>Personal Itineraries</span>
            </div>
            <h1 className="text-3xl font-black text-charcoal tracking-tight">
              My Saved Trips ({trips.length})
            </h1>
            <p className="text-s text-charcoal-muted mt-0.5">
              Access your personalized AI itineraries, chat with your companion, and revisit your travel stories.
            </p>
          </div>

          <Link
            to="/plan"
            className="py-3 px-5 rounded-2xl bg-sage hover:bg-sage-600 text-white font-bold text-xs flex items-center gap-2 shadow-sm hover:shadow transition-all w-fit"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Plan a New Trip</span>
          </Link>
        </div>

        {loading ? (
          <div className="py-20 text-center">
            <Compass className="w-10 h-10 text-sage-600 animate-spin mx-auto mb-3" />
            <p className="text-xs text-charcoal-muted">Loading your saved journeys...</p>
          </div>
        ) : trips.length === 0 ? (
          <div className="p-12 rounded-3xl bg-white border border-beige-300 text-center max-w-md mx-auto shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-beige-100 flex items-center justify-center mx-auto mb-4 text-sage-700">
              <Compass className="w-8 h-8" />
            </div>
            <h2 className="text-lg font-bold text-charcoal">No Trips Created Yet</h2>
            <p className="text-xs text-charcoal-muted mt-1 mb-6">
              Start planning your next escape with AI-driven multi-traveler optimization.
            </p>
            <Link
              to="/plan"
              className="py-2.5 px-5 rounded-xl bg-sage hover:bg-sage-600 text-white text-xs font-bold shadow-sm transition-all"
            >
              Plan Your First Trip
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {trips.map((t) => {
              const theme = getDestinationTheme(t.destination);
              return (
                <div
                  key={t.id}
                  className="rounded-3xl bg-white border border-beige-300 hover:border-beige-400 overflow-hidden shadow-sm hover:shadow-md flex flex-col justify-between transition-all group"
                >
                  <div className="relative h-44 w-full overflow-hidden">
                    <ImageWithFallback
                      src={theme.imageUrl}
                      fallbackSrc={UNIVERSAL_TRAVEL_FALLBACK.imageUrl}
                      alt={t.destination}
                      fallbackGradient={theme.fallbackGradient}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-charcoal/80 via-charcoal/30 to-transparent" />
                    <div className="absolute top-3 right-3">
                      <button
                        onClick={() => handleDeleteTrip(t.id, t.destination)}
                        className="p-2 rounded-full bg-charcoal/60 hover:bg-rose-900/80 text-white/80 hover:text-rose-200 transition-colors"
                        title="Delete trip"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="absolute bottom-3 left-4 right-4">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-sage-300">
                        {t.duration_days} Days
                      </span>
                      <h3 className="text-xl font-black text-white">{t.destination}</h3>
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="flex items-center justify-between text-xs text-charcoal">
                      <span className="flex items-center gap-1 text-charcoal-muted">
                        <Calendar className="w-3.5 h-3.5 text-sage-600" />
                        <span>{t.start_date} to {t.end_date}</span>
                      </span>
                      <span className="font-bold text-charcoal flex items-center gap-0.5">
                        <DollarSign className="w-3.5 h-3.5 text-sage-600" />
                        <span>₹{t.budget.toLocaleString('en-IN')}</span>
                      </span>
                    </div>

                    <div className="pt-3 border-t border-beige-200 flex items-center justify-between gap-2">
                      <Link
                        to={`/companion/${t.id}`}
                        className="p-2.5 rounded-xl bg-beige-100 hover:bg-beige-200 border border-beige-300 text-charcoal hover:text-charcoal text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        title="Open Trip Companion"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-sage-600" />
                        <span>Companion</span>
                      </Link>

                      <Link
                        to={`/trips/${t.id}`}
                        className="py-2.5 px-4 rounded-xl bg-sage hover:bg-sage-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                      >
                        <span>Itinerary</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
};
