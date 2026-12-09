import React from 'react';
import { Compass } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-16 border-t border-[#E5DED2] bg-beige-50/80 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          
          {/* Brand Mark & Title */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sage text-white flex items-center justify-center shadow-xs shrink-0">
              <Compass className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-charcoal tracking-tight flex items-center gap-1 justify-center sm:justify-start">
                Trip Buddy <span className="text-sage text-xs">✈️</span>
              </div>
              <div className="text-[10px] font-bold text-charcoal/70 uppercase tracking-wider">
                AI Travel Companion
              </div>
            </div>
          </div>

          {/* Tagline */}
          <p className="text-xs text-charcoal-muted max-w-md font-medium">
            Plan smarter, explore further, and make every journey memorable.
          </p>

        </div>

        {/* Subtle Divider and Copyright Line */}
        <div className="mt-6 pt-5 border-t border-[#E5DED2] flex items-center justify-center text-xs text-charcoal-muted">
          <span>&copy; 2026 Trip Buddy</span>
        </div>
      </div>
    </footer>
  );
};
