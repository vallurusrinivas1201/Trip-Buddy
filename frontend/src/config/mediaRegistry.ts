export interface DestinationMedia {
  id: string;
  destinationName: string;
  videoUrl: string;
  posterUrl: string;
  audioUrl: string;
  title: string;
  description: string;
  isSpecific: boolean;
  fallbackBadgeText: string;
  attribution?: string;
}

export const UNIVERSAL_FALLBACK_MEDIA: DestinationMedia = {
  id: 'default-travel',
  destinationName: 'Global Travel',
  videoUrl: '/media/travel-videos/default-travel.webm',
  posterUrl: '/media/travel-videos/default-travel.jpg',
  audioUrl: '/media/travel-audio/ambient-travel.mp3',
  title: 'Scenic Travel Horizon Highlight',
  description: 'Scenic aerial perspective above open skies and boundless horizon, representing tailored global travel.',
  isSpecific: false,
  fallbackBadgeText: 'General Travel Highlight',
  attribution: 'Wikimedia Commons (CC BY-SA 4.0)'
};

export const SPECIFIC_DESTINATION_MEDIA: Record<string, DestinationMedia> = {
  hyderabad: {
    id: 'hyderabad',
    destinationName: 'Hyderabad',
    videoUrl: '/media/travel-videos/hyderabad.webm',
    posterUrl: '/media/travel-videos/hyderabad.jpg',
    audioUrl: '/media/travel-audio/ambient-travel.mp3',
    title: 'Hyderabad City of Pearls & Nizami Heritage',
    description: 'Scenic highlights of Hyderabad, Golconda acoustic architecture, and Charminar cultural vistas.',
    isSpecific: true,
    fallbackBadgeText: 'Destination Highlight',
    attribution: 'Wikimedia Commons (CC BY-SA 4.0)'
  },
  dubai: {
    id: 'dubai',
    destinationName: 'Dubai',
    videoUrl: '/media/travel-videos/dubai.webm',
    posterUrl: '/media/travel-videos/dubai.jpg',
    audioUrl: '/media/travel-audio/ambient-travel.mp3',
    title: 'Dubai Skyline & Marina Horizon',
    description: 'Cinematic aerial perspective of Dubai Marina waterfronts, luxury towers, and skyline splendor.',
    isSpecific: true,
    fallbackBadgeText: 'Destination Highlight',
    attribution: 'Wikimedia Commons (CC BY-SA 4.0)'
  },
  kerala: {
    id: 'kerala',
    destinationName: 'Kerala',
    videoUrl: '/media/travel-videos/kerala.webm',
    posterUrl: '/media/travel-videos/kerala.jpg',
    audioUrl: '/media/travel-audio/ambient-travel.mp3',
    title: 'Kerala Emerald Backwaters & Canals',
    description: 'Tranquil houseboat cruising along Alappuzha canals, palm-fringed lagoons, and serene waters.',
    isSpecific: true,
    fallbackBadgeText: 'Destination Highlight',
    attribution: 'Subhashish Panigrahi (CC BY-SA 3.0)'
  }
};

const DESTINATION_MEDIA_ALIASES: Record<string, string[]> = {
  hyderabad: ['hyderabad', 'secunderabad', 'telangana', 'charminar', 'golconda'],
  dubai: ['dubai', 'uae', 'united arab emirates', 'burj khalifa', 'marina', 'sharjah', 'abu dhabi'],
  kerala: ['kerala', 'alleppey', 'alappuzha', 'munnar', 'kochi', 'cochin', 'kumarakom', 'varkala', 'wayanad', 'kovalam']
};

export function getDestinationMedia(destination: string | undefined | null): DestinationMedia {
  if (!destination || typeof destination !== 'string') {
    return UNIVERSAL_FALLBACK_MEDIA;
  }

  const rawNormalized = destination.toLowerCase().trim();
  const cleaned = rawNormalized.replace(/[,._\-\/\\()]/g, ' ').replace(/\s+/g, ' ').trim();

  // 1. Direct match with specific destination media keys
  if (SPECIFIC_DESTINATION_MEDIA[rawNormalized]) {
    return SPECIFIC_DESTINATION_MEDIA[rawNormalized];
  }

  // 2. Check alias map
  for (const [key, aliases] of Object.entries(DESTINATION_MEDIA_ALIASES)) {
    for (const alias of aliases) {
      if (cleaned === alias || cleaned.includes(alias) || rawNormalized.includes(alias)) {
        if (SPECIFIC_DESTINATION_MEDIA[key]) {
          return SPECIFIC_DESTINATION_MEDIA[key];
        }
      }
    }
  }

  // 3. Check substring match in specific keys
  for (const [key, media] of Object.entries(SPECIFIC_DESTINATION_MEDIA)) {
    if (rawNormalized.includes(key) || cleaned.includes(key)) {
      return media;
    }
  }

  // 4. Clean fallback for destinations without specific footage
  const cleanName = destination.trim();
  return {
    ...UNIVERSAL_FALLBACK_MEDIA,
    id: `fallback-${rawNormalized.replace(/[^a-z0-9]/g, '-') || 'travel'}`,
    destinationName: cleanName || UNIVERSAL_FALLBACK_MEDIA.destinationName,
    title: `${cleanName || 'Global'} Travel Highlight`,
    description: `General travel highlight for ${cleanName || 'your destination'}. Destination-specific video footage is coming soon.`,
    isSpecific: false,
    fallbackBadgeText: 'General Travel Highlight'
  };
}
