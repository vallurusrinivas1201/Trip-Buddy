import React from 'react';
import { Compass } from 'lucide-react';

export const ItineraryLoadingScreen: React.FC = () => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen bg-beige-100 flex flex-col items-center justify-center p-4 text-center"
    >
      <div className="relative flex items-center justify-center mb-6">
        <div className="w-20 h-20 rounded-full border-4 border-sage-200 border-t-sage animate-spin" />
        <Compass className="w-10 h-10 text-sage-600 absolute animate-pulse" />
      </div>
      <h2 className="text-xl font-bold text-charcoal">Please wait...</h2>
      <p className="text-sm text-charcoal-muted mt-2 max-w-md">
        We're preparing your personalized travel itinerary. This may take a few moments.
      </p>
    </div>
  );
};
