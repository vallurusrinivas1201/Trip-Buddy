/**
 * Utility functions for generating Google Maps search URLs globally across Trip Buddy.
 * 
 * Requirements:
 * - Generates standard Google Maps search URLs: `https://www.google.com/maps/search/?api=1&query=`
 * - Supports latitude/longitude coordinate-based queries when available
 * - Supports restaurant names, locations, and international addresses worldwide
 * - Accurately encodes special characters, punctuation, and Unicode (Japanese, Arabic, accents)
 * - Safely handles missing, incomplete, or generic location data without inventing fake addresses
 * - Never hardcodes any specific city or requires an API key
 */

export interface MapLocationParams {
  name?: string | null;
  location?: string | null;
  address?: string | null;
  destination?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

const GENERIC_MEAL_PATTERNS = [
  /^local\s+(evening\s+)?dining\s+experience/i,
  /^traditional\s+regional\s+(vegetarian\s+)?(breakfast|lunch|dinner|thali)/i,
  /^authentic\s+regional\s+(vegetarian\s+)?thali/i,
  /^authentic\s+evening\s+dining\s+experience/i,
  /^fresh\s+local\s+breakfast/i,
  /^traditional\s+lunch\s+spread/i,
  /^local\s+special$/i,
  /^(breakfast|lunch|dinner)$/i,
];

/**
 * Checks if a string is a purely generic placeholder meal description without any identifiable venue.
 */
export function isGenericMealDescription(text?: string | null): boolean {
  if (!text) return true;
  const trimmed = text.trim();
  if (!trimmed) return true;
  return GENERIC_MEAL_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Extracts a specific restaurant/venue name if formatted like "Dish at Restaurant Name".
 */
export function extractRestaurantName(suggestion?: string | null): string | null {
  if (!suggestion) return null;
  const trimmed = suggestion.trim();
  
  // Pattern: "... at <Restaurant Name>" (e.g. "Authentic Malabar Biryani at Paragon Restaurant")
  const atMatch = trimmed.match(/\bat\s+([^,]+(?:,\s*[^,]+)*)$/i);
  if (atMatch && atMatch[1]) {
    const candidate = atMatch[1].trim();
    if (candidate.length >= 2) {
      return candidate;
    }
  }

  return null;
}

/**
 * Generates a Google Maps Search URL or returns null if location data is insufficient.
 */
export function generateGoogleMapsUrl(params: MapLocationParams): string | null {
  // 1. If valid geographic coordinates are provided, prioritize coordinate query
  if (
    typeof params.latitude === 'number' &&
    typeof params.longitude === 'number' &&
    Number.isFinite(params.latitude) &&
    Number.isFinite(params.longitude) &&
    params.latitude >= -90 && params.latitude <= 90 &&
    params.longitude >= -180 && params.longitude <= 180 &&
    !(params.latitude === 0 && params.longitude === 0)
  ) {
    const coords = `${params.latitude},${params.longitude}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coords)}`;
  }

  const rawName = (params.name || '').trim();
  const rawLocation = (params.location || params.address || '').trim();
  const rawDestination = (params.destination || '').trim();

  // If there is no name and no location, or the name is a purely generic description with no location
  if (!rawName && !rawLocation) {
    return null;
  }
  if (isGenericMealDescription(rawName) && !rawLocation) {
    return null;
  }

  // Extract clean restaurant name if phrase like "Dish at Restaurant"
  const extracted = extractRestaurantName(rawName);
  const primaryName = extracted || rawName;

  const parts: string[] = [];
  if (primaryName) {
    parts.push(primaryName);
  }

  if (rawLocation) {
    // Avoid appending location if primaryName already contains it
    if (!primaryName.toLowerCase().includes(rawLocation.toLowerCase())) {
      parts.push(rawLocation);
    }
  }

  if (rawDestination) {
    const combinedSoFar = parts.join(' ').toLowerCase();
    const destLower = rawDestination.toLowerCase();
    if (!combinedSoFar.includes(destLower)) {
      parts.push(rawDestination);
    }
  }

  if (parts.length === 0) {
    return null;
  }

  const query = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (!query) {
    return null;
  }

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Helper specifically for restaurant / meal items.
 */
export function getRestaurantMapUrl(
  meal: {
    suggestion?: string;
    restaurant_name?: string;
    location?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
  },
  destination?: string | null
): string | null {
  if (!meal) return null;
  return generateGoogleMapsUrl({
    name: meal.restaurant_name || meal.suggestion,
    location: meal.location || meal.address,
    destination: destination,
    latitude: meal.latitude,
    longitude: meal.longitude,
  });
}

/**
 * Helper specifically for activity items.
 */
export function getActivityMapUrl(
  activity: {
    activity?: string;
    location?: string;
    latitude?: number;
    longitude?: number;
  },
  destination?: string | null
): string {
  const generated = generateGoogleMapsUrl({
    name: activity.activity,
    location: activity.location,
    destination: destination,
    latitude: activity.latitude,
    longitude: activity.longitude,
  });

  if (generated) {
    return generated;
  }

  const fallbackQuery = [activity.location || activity.activity, destination]
    .filter(Boolean)
    .join(' ')
    .trim();

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery || 'Attraction')}`;
}
