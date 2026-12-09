import React, { useState, useRef, useEffect } from 'react';
import { MapPin, Check, X } from 'lucide-react';
import { KNOWN_CITIES } from '@/utils/routeEstimates';

interface LocationAutocompleteProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  helperText?: string;
  error?: string | null;
  id?: string;
}

export const LocationAutocomplete: React.FC<LocationAutocompleteProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Type a city or destination',
  required = false,
  helperText,
  error,
  id
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Filter known cities matching user query
  const query = value.trim().toLowerCase();
  const suggestions = query.length > 0
    ? KNOWN_CITIES.filter(c =>
        c.name.toLowerCase().includes(query) ||
        c.region.toLowerCase().includes(query) ||
        c.aliases.some(a => a.includes(query))
      ).slice(0, 5)
    : [];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (cityName: string) => {
    onChange(cityName);
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <label 
        htmlFor={id} 
        className="block text-xs font-bold text-charcoal mb-1.5 uppercase tracking-wider"
      >
        {label} {required && <span className="text-rose-500">*</span>}
      </label>

      <div className="relative">
        <MapPin className="w-4 h-4 text-sage absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          required={required}
          autoComplete="off"
          className={`w-full bg-beige-50 border rounded-xl pl-10 pr-9 py-2.5 text-sm text-charcoal placeholder-charcoal-muted/60 focus:outline-none focus:ring-2 transition-all ${
            error 
              ? 'border-rose-400 focus:ring-rose-400/30' 
              : 'border-beige-300 focus:ring-sage'
          }`}
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setIsOpen(false);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-muted hover:text-charcoal p-1 transition-colors"
            title="Clear"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {helperText && !error && (
        <p className="text-[11px] text-[#625F57] font-medium mt-1">{helperText}</p>
      )}

      {error && (
        <p className="text-[11px] text-rose-600 mt-1 font-medium">{error}</p>
      )}

      {/* Autocomplete Suggestions Dropdown */}
      {isOpen && suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-1.5 bg-white border border-beige-300 rounded-2xl shadow-xl overflow-hidden py-1 animate-in fade-in zoom-in-95 duration-150">
          <li className="px-3 py-1.5 text-[10px] uppercase font-bold text-charcoal-muted tracking-wider bg-beige-50/70 border-b border-beige-200">
            Suggested Hubs & Destinations
          </li>
          {suggestions.map((city) => {
            const isSelected = value.toLowerCase().trim() === city.name.toLowerCase();
            return (
              <li key={city.name}>
                <button
                  type="button"
                  onClick={() => handleSelect(city.name)}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-beige-100 transition-colors ${
                    isSelected ? 'bg-sage-50 text-sage-dark font-semibold' : 'text-charcoal'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-sage shrink-0" />
                    <div>
                      <span className="font-semibold">{city.name}</span>
                      <span className="text-[11px] text-charcoal-muted ml-1.5">({city.region})</span>
                    </div>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-sage" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
