/**
 * Trip Buddy - Route Distance & Transportation Estimator
 * Calculates realistic journey distances, durations, and transit modes
 * between starting points and destinations across Indian and international hubs.
 */

export interface TransportOption {
  id: string;
  name: string;
  iconName: 'Plane' | 'Train' | 'Bus' | 'Car';
  duration: string;
  estimatedCost: string;
  description: string;
  badge?: string;
}

export interface RouteEstimate {
  origin: string;
  destination: string;
  distanceKm: number;
  distanceFormatted: string;
  status: string;
  isInternational: boolean;
  options: TransportOption[];
  recommendedMode: string;
}

interface CityCoordinate {
  name: string;
  aliases: string[];
  lat: number;
  lng: number;
  isInternational?: boolean;
  region: string;
}

export const KNOWN_CITIES: CityCoordinate[] = [
  // India Hubs & Destinations
  { name: 'Hyderabad', aliases: ['hyderabad', 'secunderabad', 'telangana'], lat: 17.3850, lng: 78.4867, region: 'Telangana, India' },
  { name: 'Kerala', aliases: ['kerala', 'kochi', 'cochin', 'munnar', 'alleppey', 'alappuzha', 'wayanad', 'trivandrum', 'thiruvananthapuram'], lat: 9.9312, lng: 76.2673, region: 'Kerala, India' },
  { name: 'Bengaluru', aliases: ['bengaluru', 'bangalore', 'karnataka'], lat: 12.9716, lng: 77.5946, region: 'Karnataka, India' },
  { name: 'Goa', aliases: ['goa', 'panaji', 'madgaon', 'calangute'], lat: 15.2993, lng: 74.1240, region: 'Goa, India' },
  { name: 'Mumbai', aliases: ['mumbai', 'bombay', 'navi mumbai', 'maharashtra'], lat: 19.0760, lng: 72.8777, region: 'Maharashtra, India' },
  { name: 'Delhi', aliases: ['delhi', 'new delhi', 'ncr', 'gurugram', 'noida'], lat: 28.6139, lng: 77.2090, region: 'Delhi NCR, India' },
  { name: 'Chennai', aliases: ['chennai', 'madras', 'tamil nadu'], lat: 13.0827, lng: 80.2707, region: 'Tamil Nadu, India' },
  { name: 'Kolkata', aliases: ['kolkata', 'calcutta', 'west bengal'], lat: 22.5726, lng: 88.3639, region: 'West Bengal, India' },
  { name: 'Jaipur', aliases: ['jaipur', 'rajasthan', 'pink city'], lat: 26.9124, lng: 75.7873, region: 'Rajasthan, India' },
  { name: 'Udaipur', aliases: ['udaipur', 'lake city'], lat: 24.5854, lng: 73.7125, region: 'Rajasthan, India' },
  { name: 'Manali', aliases: ['manali', 'kullu', 'himachal', 'himachal pradesh'], lat: 32.2432, lng: 77.1892, region: 'Himachal Pradesh, India' },
  { name: 'Shimla', aliases: ['shimla'], lat: 31.1048, lng: 77.1734, region: 'Himachal Pradesh, India' },
  { name: 'Ooty', aliases: ['ooty', 'udhagamandalam', 'nilgiris'], lat: 11.4102, lng: 76.6950, region: 'Tamil Nadu, India' },
  { name: 'Pune', aliases: ['pune', 'poona'], lat: 18.5204, lng: 73.8567, region: 'Maharashtra, India' },
  { name: 'Ahmedabad', aliases: ['ahmedabad', 'gujarat'], lat: 23.0225, lng: 72.5714, region: 'Gujarat, India' },
  { name: 'Varanasi', aliases: ['varanasi', 'banaras', 'kashi', 'uttar pradesh'], lat: 25.3176, lng: 82.9739, region: 'Uttar Pradesh, India' },
  { name: 'Agra', aliases: ['agra'], lat: 27.1767, lng: 78.0081, region: 'Uttar Pradesh, India' },
  { name: 'Amritsar', aliases: ['amritsar', 'punjab'], lat: 31.6340, lng: 74.8723, region: 'Punjab, India' },
  { name: 'Srinagar', aliases: ['srinagar', 'kashmir', 'gulmarg'], lat: 34.0837, lng: 74.7973, region: 'Jammu & Kashmir, India' },

  // International Hubs
  { name: 'Paris', aliases: ['paris', 'france'], lat: 48.8566, lng: 2.3522, isInternational: true, region: 'France' },
  { name: 'Tokyo', aliases: ['tokyo', 'japan'], lat: 35.6762, lng: 139.6503, isInternational: true, region: 'Japan' },
  { name: 'Bali', aliases: ['bali', 'denpasar', 'ubud', 'indonesia'], lat: -8.3405, lng: 115.0920, isInternational: true, region: 'Indonesia' },
  { name: 'Dubai', aliases: ['dubai', 'uae', 'abu dhabi'], lat: 25.2048, lng: 55.2708, isInternational: true, region: 'UAE' },
  { name: 'Singapore', aliases: ['singapore'], lat: 1.3521, lng: 103.8198, isInternational: true, region: 'Singapore' },
  { name: 'London', aliases: ['london', 'uk', 'united kingdom', 'england'], lat: 51.5074, lng: -0.1278, isInternational: true, region: 'United Kingdom' },
  { name: 'Bangkok', aliases: ['bangkok', 'thailand', 'phuket'], lat: 13.7563, lng: 100.5018, isInternational: true, region: 'Thailand' },
  { name: 'Rome', aliases: ['rome', 'italy'], lat: 41.9028, lng: 12.4964, isInternational: true, region: 'Italy' },
  { name: 'New York', aliases: ['new york', 'nyc', 'usa'], lat: 40.7128, lng: -74.0060, isInternational: true, region: 'USA' }
];

export function findCity(input: string): CityCoordinate | null {
  if (!input || !input.trim()) return null;
  const clean = input.toLowerCase().trim();

  // 1. Exact match on alias
  for (const city of KNOWN_CITIES) {
    if (city.aliases.some(alias => clean === alias || clean.startsWith(alias) || clean.includes(alias))) {
      return city;
    }
  }

  // 2. Token match
  const tokens = clean.split(/[\s,]+/);
  for (const city of KNOWN_CITIES) {
    if (city.aliases.some(alias => tokens.includes(alias))) {
      return city;
    }
  }

  return null;
}

function calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function calculateRouteEstimate(
  startingPoint: string,
  destination: string
): RouteEstimate | null {
  const originCity = findCity(startingPoint);
  const destCity = findCity(destination);

  if (!originCity || !destCity) {
    return null;
  }

  // If origin and destination are the exact same city
  if (originCity.name === destCity.name) {
    return {
      origin: originCity.name,
      destination: destCity.name,
      distanceKm: 25,
      distanceFormatted: 'Local Intra-City Area (~25 km)',
      status: 'Intra-City Local Transit',
      isInternational: false,
      recommendedMode: 'Car / Taxi',
      options: [
        {
          id: 'drive',
          name: 'Car / Taxi / Cab',
          iconName: 'Car',
          duration: '30 – 45 mins',
          estimatedCost: '₹300 – ₹700 per vehicle',
          description: 'On-demand cab, auto-rickshaw, or rental vehicle for local sightseeing.',
          badge: 'Recommended'
        },
        {
          id: 'bus',
          name: 'Public Transit / Metro',
          iconName: 'Bus',
          duration: '45 – 60 mins',
          estimatedCost: '₹30 – ₹100 per person',
          description: 'Local metro lines and air-conditioned city buses.',
          badge: 'Budget Friendly'
        }
      ]
    };
  }

  const greatCircleKm = calculateHaversineDistance(originCity.lat, originCity.lng, destCity.lat, destCity.lng);
  const isInternational = Boolean(originCity.isInternational || destCity.isInternational);
  
  // Land road distance is roughly 1.20 - 1.25x straight-line distance
  const roadKm = Math.round(greatCircleKm * 1.24);

  const options: TransportOption[] = [];

  if (isInternational) {
    // International routes require flight
    const flightHours = Math.max(2, Math.round((greatCircleKm / 750) * 10) / 10);
    options.push({
      id: 'flight',
      name: 'International Flight',
      iconName: 'Plane',
      duration: `~${flightHours}h non-stop / 1-stop`,
      estimatedCost: '₹18,000 – ₹42,000 per person',
      description: 'Commercial scheduled flight with immigration and airport transit buffers.',
      badge: 'Recommended'
    });
  } else {
    // Domestic India Route

    // 1. Flight (If distance > 220 km)
    if (greatCircleKm >= 220) {
      const flightDurationHours = Math.max(1, Math.round((greatCircleKm / 600) * 10) / 10);
      const isFastest = roadKm > 400;
      options.push({
        id: 'flight',
        name: 'Domestic Flight',
        iconName: 'Plane',
        duration: `~${flightDurationHours}h flight (+1.5h airport transit)`,
        estimatedCost: greatCircleKm > 1000 ? '₹4,500 – ₹7,800 per person' : '₹3,200 – ₹5,500 per person',
        description: 'Direct or one-stop connection between major commercial airports.',
        badge: isFastest ? 'Fastest' : undefined
      });
    }

    // 2. Express Train (If distance between 100 km and 2,500 km)
    if (roadKm >= 100 && roadKm <= 2600) {
      const trainHours = Math.max(2, Math.round(roadKm / 68));
      const isRecommended = roadKm >= 300 && roadKm <= 1200;
      options.push({
        id: 'train',
        name: 'Train',
        iconName: 'Train',
        duration: `~${trainHours} hrs`,
        estimatedCost: '₹650 (Sleeper) – ₹1,850 (3AC/2AC)',
        description: 'Direct express rail network offering scenic views and comfortable overnight travel.',
        badge: isRecommended ? 'Recommended' : undefined
      });
    }

    // 3. Intercity Bus (If distance <= 900 km)
    if (roadKm <= 950) {
      const busHours = Math.max(2, Math.round(roadKm / 50));
      options.push({
        id: 'bus',
        name: 'Bus',
        iconName: 'Bus',
        duration: `~${busHours} hrs`,
        estimatedCost: '₹600 – ₹1,600 per seat',
        description: 'Overnight or daylight luxury coach service connecting highway corridors.',
        badge: roadKm < 400 ? 'Budget Friendly' : undefined
      });
    }

    // 4. Car / Taxi (If distance <= 750 km)
    if (roadKm <= 750) {
      const driveHours = Math.max(1, Math.round(roadKm / 58));
      const estFuelCost = Math.round(roadKm * 13);
      options.push({
        id: 'drive',
        name: 'Car / Taxi',
        iconName: 'Car',
        duration: `~${driveHours} hrs driving`,
        estimatedCost: `₹${estFuelCost.toLocaleString()} – ₹${Math.round(estFuelCost * 1.3).toLocaleString()} total`,
        description: 'Flexible departure along national highway with door-to-door convenience.',
        badge: roadKm <= 250 ? 'Flexible' : undefined
      });
    }
  }

  // Determine top recommended mode
  let recommendedMode = 'Flight';
  if (!isInternational) {
    if (roadKm < 300) recommendedMode = 'Car / Taxi';
    else if (roadKm < 800) recommendedMode = 'Train';
    else recommendedMode = 'Flight';
  }

  return {
    origin: originCity.name,
    destination: destCity.name,
    distanceKm: roadKm,
    distanceFormatted: `~${roadKm.toLocaleString()} km`,
    status: isInternational ? 'International Route Corridor' : 'Regional Transit Estimate',
    isInternational,
    options,
    recommendedMode
  };
}
