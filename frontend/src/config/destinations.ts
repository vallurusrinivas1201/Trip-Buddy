export interface DestinationTheme {
  id: string;
  name: string;
  state: string;
  tagline: string;
  imageUrl: string;
  fallbackGradient: string;
  description: string;
  accentColor: string;
}

export const UNIVERSAL_TRAVEL_FALLBACK: DestinationTheme = {
  id: 'default-travel',
  name: 'Travel Expedition',
  state: 'Global Destination',
  tagline: 'Personalized AI Journey & Exploration',
  imageUrl: '/images/travel/default-travel.jpg',
  fallbackGradient: 'from-stone-200 via-beige-200 to-amber-100',
  description: 'Explore scenic landscapes, cultural landmarks, local cuisine, and tailored travel experiences with AI-guided planning.',
  accentColor: '#78866B'
};

export const DESTINATIONS: Record<string, DestinationTheme> = {
  kerala: {
    id: 'kerala',
    name: 'Kerala',
    state: 'Kerala, India',
    tagline: 'God\'s Own Country — Serene Backwaters & Lush Tea Estates',
    imageUrl: '/images/travel/kerala.jpg',
    fallbackGradient: 'from-emerald-200 via-beige-200 to-teal-100',
    description: 'Drift along emerald backwaters in a traditional houseboat, savor Malabar spices, and trek mist-covered Munnar hills.',
    accentColor: '#10b981'
  },
  goa: {
    id: 'goa',
    name: 'Goa',
    state: 'Goa, India',
    tagline: 'Golden Sands, Portuguese Heritage & Vibrant Sunsets',
    imageUrl: '/images/travel/goa.jpg',
    fallbackGradient: 'from-amber-200 via-orange-100 to-beige-200',
    description: 'Sun-drenched beaches, Portuguese colonial Latin quarters, beach shacks with fresh seafood, and lively water sports.',
    accentColor: '#f59e0b'
  },
  manali: {
    id: 'manali',
    name: 'Manali',
    state: 'Himachal Pradesh, India',
    tagline: 'Snow-Capped Peaks & Alpine Adventures',
    imageUrl: '/images/travel/manali.jpg',
    fallbackGradient: 'from-sky-200 via-slate-100 to-beige-200',
    description: 'Breathtaking Himalayan valleys, pine cedar forests, Solang Valley paragliding, and historic wooden shrines.',
    accentColor: '#0ea5e9'
  },
  rajasthan: {
    id: 'rajasthan',
    name: 'Rajasthan',
    state: 'Rajasthan, India',
    tagline: 'Royal Forts, Golden Dunes & Timeless Splendor',
    imageUrl: '/images/travel/rajasthan.jpg',
    fallbackGradient: 'from-amber-200 via-beige-200 to-orange-100',
    description: 'Magnificent palaces of Jaipur and Udaipur, vibrant desert safaris, and legendary royal culinary feasts.',
    accentColor: '#f97316'
  },
  hyderabad: {
    id: 'hyderabad',
    name: 'Hyderabad',
    state: 'Telangana, India',
    tagline: 'City of Pearls & Nizami Heritage',
    imageUrl: '/images/travel/hyderabad.jpg',
    fallbackGradient: 'from-amber-200 via-beige-200 to-stone-200',
    description: 'Iconic Charminar, Golconda fort acoustics, world-famous dum biryani, and pearls at centuries-old bazaars.',
    accentColor: '#78866B'
  },
  mumbai: {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra, India',
    tagline: 'City of Dreams, Marine Drive & Gateway of India',
    imageUrl: '/images/travel/mumbai.jpg',
    fallbackGradient: 'from-blue-200 via-beige-200 to-amber-100',
    description: 'Historic Gateway of India, Queen\'s Necklace along Marine Drive, Bollywood culture, and vibrant coastal street food.',
    accentColor: '#0284c7'
  },
  delhi: {
    id: 'delhi',
    name: 'Delhi',
    state: 'Delhi NCR, India',
    tagline: 'A Majestic Tapestry of Empires & Street Delights',
    imageUrl: '/images/travel/delhi.jpg',
    fallbackGradient: 'from-rose-200 via-beige-200 to-stone-200',
    description: 'Ancient Mughal monuments, Chandni Chowk food trails, vibrant art galleries, and historic avenues.',
    accentColor: '#f43f5e'
  },
  bengaluru: {
    id: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka, India',
    tagline: 'Garden City & Modern Cosmopolitan Vibe',
    imageUrl: '/images/travel/bengaluru.jpg',
    fallbackGradient: 'from-blue-200 via-beige-200 to-slate-200',
    description: 'Lush Lalbagh gardens, historic Bangalore Palace, artisan coffee roasteries, and legendary dosa joints.',
    accentColor: '#3b82f6'
  },
  ooty: {
    id: 'ooty',
    name: 'Ooty',
    state: 'Tamil Nadu, India',
    tagline: 'Queen of Hill Stations & Toy Train Charms',
    imageUrl: '/images/travel/ooty.jpg',
    fallbackGradient: 'from-teal-200 via-emerald-100 to-beige-200',
    description: 'Heritage UNESCO mountain railway, sprawling Nilgiri tea estates, botanical gardens, and cool mountain breezes.',
    accentColor: '#14b8a6'
  },
  dubai: {
    id: 'dubai',
    name: 'Dubai',
    state: 'United Arab Emirates',
    tagline: 'Futuristic Skyline, Desert Safaris & World Wonders',
    imageUrl: '/images/travel/dubai.jpg',
    fallbackGradient: 'from-amber-200 via-yellow-100 to-stone-200',
    description: 'Towering Burj Khalifa views, luxurious Dubai Marina waterfronts, traditional spice and gold souks, and Arabian desert adventures.',
    accentColor: '#d97706'
  },
  paris: {
    id: 'paris',
    name: 'Paris',
    state: 'France',
    tagline: 'City of Light, Iconic Art & Romantic Boulevards',
    imageUrl: '/images/travel/paris.jpg',
    fallbackGradient: 'from-stone-200 via-beige-200 to-amber-100',
    description: 'Iconic Eiffel Tower vistas, world-class art at the Louvre, Seine river cruises, and charming Parisian sidewalk cafes.',
    accentColor: '#78866B'
  },
  london: {
    id: 'london',
    name: 'London',
    state: 'United Kingdom',
    tagline: 'Royal Palaces, Historic Landmarks & Thames Vistas',
    imageUrl: '/images/travel/london.jpg',
    fallbackGradient: 'from-slate-200 via-stone-200 to-beige-200',
    description: 'Iconic Big Ben, historic Tower Bridge, Buckingham Palace, West End theaters, and scenic Thames riverfront strolls.',
    accentColor: '#475569'
  },
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo',
    state: 'Japan',
    tagline: 'Futuristic Metropolises & Timeless Temples',
    imageUrl: '/images/travel/tokyo.jpg',
    fallbackGradient: 'from-sky-200 via-beige-200 to-stone-200',
    description: 'Vibrant Shibuya crossing, serene Meiji shrine, neon-lit skyline, and authentic culinary ramen alleys.',
    accentColor: '#78866B'
  },
  singapore: {
    id: 'singapore',
    name: 'Singapore',
    state: 'Singapore',
    tagline: 'Lion City — Futuristic Gardens & Marina Bay',
    imageUrl: '/images/travel/singapore.jpg',
    fallbackGradient: 'from-emerald-200 via-teal-100 to-beige-200',
    description: 'Futuristic Gardens by the Bay, iconic Marina Bay Sands infinity views, and world-renowned hawker food centers.',
    accentColor: '#059669'
  },
  bali: {
    id: 'bali',
    name: 'Bali',
    state: 'Indonesia',
    tagline: 'Island of the Gods — Beaches, Temples & Terraces',
    imageUrl: '/images/travel/bali.jpg',
    fallbackGradient: 'from-emerald-200 via-beige-200 to-teal-100',
    description: 'Lush Ubud rice terraces, cliffside Uluwatu sunset temples, surf beaches, and spiritual wellness retreats.',
    accentColor: '#78866B'
  }
};

export const AUTH_WALLPAPER = {
  url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2000&q=80',
  alt: 'Scenic tropical beach coastline with turquoise water and palm trees',
  fallbackGradient: 'bg-gradient-to-br from-travel-900 via-slate-900 to-slate-950'
};

const DESTINATION_ALIASES: Record<string, string[]> = {
  dubai: ['dubai', 'uae', 'united arab emirates', 'burj khalifa', 'abu dhabi', 'sharjah'],
  mumbai: ['mumbai', 'bombay'],
  london: ['london', 'united kingdom', 'great britain', 'england'],
  singapore: ['singapore', 'changi'],
  paris: ['paris', 'france', 'eiffel'],
  tokyo: ['tokyo', 'japan', 'kyoto', 'osaka'],
  bali: ['bali', 'indonesia', 'ubud', 'denpasar', 'seminyak', 'canggu'],
  hyderabad: ['hyderabad', 'secunderabad', 'telangana', 'charminar'],
  kerala: ['kerala', 'alleppey', 'alappuzha', 'munnar', 'kochi', 'cochin', 'wayanad', 'kovalam', 'kumarakom', 'varkala'],
  goa: ['goa', 'panaji', 'calangute', 'baga', 'anjuna', 'candolim', 'vagator'],
  delhi: ['delhi', 'new delhi', 'ncr', 'gurgaon', 'noida'],
  rajasthan: ['rajasthan', 'jaipur', 'udaipur', 'jodhpur', 'jaisalmer', 'pushkar'],
  manali: ['manali', 'solang', 'rohtang', 'kullu', 'himachal'],
  ooty: ['ooty', 'udhagamandalam', 'nilgiri', 'coonoor'],
  bengaluru: ['bengaluru', 'bangalore', 'karnataka']
};

export function getDestinationTheme(destination: string): DestinationTheme {
  if (!destination || typeof destination !== 'string') {
    return UNIVERSAL_TRAVEL_FALLBACK;
  }

  const rawNormalized = destination.toLowerCase().trim();
  const cleaned = rawNormalized.replace(/[,._\-\/\\()]/g, ' ');

  // 1. Direct key match
  if (DESTINATIONS[rawNormalized]) {
    return DESTINATIONS[rawNormalized];
  }

  // 2. Check alias map
  for (const [key, aliases] of Object.entries(DESTINATION_ALIASES)) {
    for (const alias of aliases) {
      if (cleaned.includes(alias) || rawNormalized.includes(alias)) {
        if (DESTINATIONS[key]) {
          return DESTINATIONS[key];
        }
      }
    }
  }

  // 3. Check substring match in keys
  for (const [key, theme] of Object.entries(DESTINATIONS)) {
    if (rawNormalized.includes(key) || cleaned.includes(key)) {
      return theme;
    }
  }

  // 4. Fallback for newly entered or unsupported destinations
  const cleanName = destination.trim();
  return {
    ...UNIVERSAL_TRAVEL_FALLBACK,
    id: `custom-${rawNormalized.replace(/[^a-z0-9]/g, '-') || 'travel'}`,
    name: cleanName || UNIVERSAL_TRAVEL_FALLBACK.name,
    state: cleanName || UNIVERSAL_TRAVEL_FALLBACK.state,
    tagline: `Personalized Expedition to ${cleanName || 'New Horizons'}`
  };
}
