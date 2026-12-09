import React from 'react';
import { RouteEstimate, TransportOption } from '@/utils/routeEstimates';
import { Plane, Train, Bus, Car, Compass, Check, Info } from 'lucide-react';

interface RouteInformationCardProps {
  estimate: RouteEstimate | null;
  selectedTransport: string;
  onSelectTransport: (transportMode: string) => void;
  startingPoint: string;
  destination: string;
}

const getIcon = (iconName: TransportOption['iconName']) => {
  switch (iconName) {
    case 'Plane':
      return <Plane className="w-3.5 h-3.5" />;
    case 'Train':
      return <Train className="w-3.5 h-3.5" />;
    case 'Bus':
      return <Bus className="w-3.5 h-3.5" />;
    case 'Car':
      return <Car className="w-3.5 h-3.5" />;
    default:
      return <Compass className="w-3.5 h-3.5" />;
  }
};

export const RouteInformationCard: React.FC<RouteInformationCardProps> = ({
  estimate,
  selectedTransport,
  onSelectTransport,
  startingPoint,
  destination
}) => {
  if (!startingPoint.trim() || !destination.trim()) {
    return (
      <div className="p-3.5 rounded-2xl bg-beige-50/80 border border-beige-200 text-xs text-[#625F57] flex items-center gap-2.5">
        <Compass className="w-4 h-4 text-sage shrink-0" />
        <span>
          Enter both your <strong className="text-charcoal font-semibold">Starting Point</strong> and <strong className="text-charcoal font-semibold">Destination</strong> to view estimated route distance, travel durations, and transit options.
        </span>
      </div>
    );
  }

  if (!estimate) {
    return (
      <div className="p-3.5 rounded-2xl bg-beige-50/90 border border-beige-200 text-xs text-[#625F57] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-sage shrink-0" />
          <span>
            Route: <strong className="text-charcoal font-semibold">{startingPoint}</strong> → <strong className="text-charcoal font-semibold">{destination}</strong>
          </span>
        </div>
        <span className="text-[11px] font-semibold text-[#625F57] bg-beige-200/80 px-2.5 py-0.5 rounded-full w-fit border border-beige-300/70">
          Custom Transit Corridor (AI will recommend transit)
        </span>
      </div>
    );
  }

  // Determine grid columns dynamically based on option count to avoid empty whitespace
  const gridColsClass = 
    estimate.options.length === 1 
      ? 'grid-cols-1 max-w-sm' 
      : estimate.options.length === 2 
        ? 'grid-cols-1 sm:grid-cols-2 max-w-xl' 
        : estimate.options.length === 3 
          ? 'grid-cols-1 sm:grid-cols-3' 
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div className="p-4 rounded-2xl bg-beige-50/90 border border-beige-300 space-y-3">
      {/* Route Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 pb-2.5 border-b border-beige-200/80">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-sage shrink-0" />
          <span className="text-xs font-bold text-charcoal">
            {estimate.origin} → {estimate.destination}
          </span>
          <span className="text-xs font-semibold text-sage-dark bg-sage-50 px-2 py-0.5 rounded-md border border-sage-200">
            {estimate.distanceFormatted}
          </span>
        </div>

        <span className="text-[11px] font-semibold text-[#625F57] self-start sm:self-auto bg-beige-200/60 px-2 py-0.5 rounded-md border border-beige-300/60">
          {estimate.status} (approximate)
        </span>
      </div>

      {/* Transit Options Grid */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-bold text-charcoal uppercase tracking-wider">
            Available Transit Modes (Click to select for Itinerary)
          </label>
          <span className="text-[11px] font-semibold text-[#625F57]">
            Tap a mode to prioritize in planning
          </span>
        </div>

        <div className={`grid gap-2 ${gridColsClass}`}>
          {estimate.options.map((opt) => {
            const normPref = (selectedTransport || '').trim().toLowerCase();
            const normOpt = opt.name.toLowerCase();
            
            // Check if explicitly selected by user
            const isSelected = Boolean(
              normPref && (
                normPref === normOpt ||
                (normPref === 'flight' && normOpt.includes('flight')) ||
                (normOpt === 'flight' && normPref.includes('flight')) ||
                (normPref.includes('car') && normOpt.includes('car'))
              )
            );

            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${opt.name}, duration ${opt.duration}, estimated fare ${opt.estimatedCost}`}
                onClick={() => onSelectTransport(isSelected ? '' : opt.name)}
                className={`text-left p-3 rounded-xl border transition-all flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage ${
                  isSelected
                    ? 'bg-sage-50 border-sage shadow-xs ring-1 ring-sage'
                    : 'bg-white border-beige-200 hover:border-beige-300 hover:bg-beige-50/50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-charcoal">
                      <span className={isSelected ? 'text-sage-dark' : 'text-[#625F57]'}>
                        {getIcon(opt.iconName)}
                      </span>
                      <span>{opt.name}</span>
                    </span>
                    {isSelected ? (
                      <Check className="w-3.5 h-3.5 text-sage shrink-0" />
                    ) : opt.badge ? (
                      <span className="text-[9px] font-semibold text-sage-dark bg-sage-100/60 px-1.5 py-0.5 rounded">
                        {opt.badge}
                      </span>
                    ) : null}
                  </div>

                  <p className="text-xs font-bold text-charcoal">
                    {opt.duration}
                  </p>
                </div>

                <div className="mt-2 pt-1.5 border-t border-beige-200 flex items-center justify-between text-[11px] text-[#625F57]">
                  <span className="font-semibold text-charcoal">{opt.estimatedCost.split(' ')[0]}</span>
                  <span className="text-[10px] font-medium text-[#625F57]">est. fare</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
