import React from 'react';

interface TravelBackgroundProps {
  imageUrl: string;
  opacity?: number; // Target 25% - 40% visible intensity
  overlayOpacity?: number;
  className?: string;
}

export const TravelBackground: React.FC<TravelBackgroundProps> = ({
  imageUrl,
  opacity = 0.32,
  overlayOpacity = 0.55,
  className = '',
}) => {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      {/* Travel Background Image (25-40% visibility) */}
      <div 
        className={`absolute inset-0 bg-cover bg-center bg-no-repeat transition-all duration-700 ${className}`}
        style={{ 
          backgroundImage: `url('${imageUrl}')`,
          opacity: opacity
        }}
      />
      {/* Light Warm Beige Wash to keep all forms, cards, and text readable */}
      <div 
        className="absolute inset-0 bg-beige-100"
        style={{ opacity: overlayOpacity }}
      />
    </div>
  );
};
