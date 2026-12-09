import { describe, it, expect } from 'vitest';
import { 
  generateGoogleMapsUrl, 
  getRestaurantMapUrl, 
  getActivityMapUrl,
  isGenericMealDescription 
} from '../utils/mapLinks';

describe('Global Map Location Link Generation', () => {
  it('generates working map URL for Hyderabad, India restaurant', () => {
    const meal = {
      restaurant_name: 'Paradise Restaurant',
      location: 'Secunderabad',
      suggestion: 'Hyderabadi Dum Biryani',
    };
    const url = getRestaurantMapUrl(meal, 'Hyderabad, India');

    expect(url).toBe(
      'https://www.google.com/maps/search/?api=1&query=Paradise%20Restaurant%20Secunderabad%20Hyderabad%2C%20India'
    );
  });

  it('generates working map URL for Dubai, UAE restaurant with ampersand and spaces', () => {
    const meal = {
      restaurant_name: 'Al Fanar Restaurant & Cafe',
      location: 'Dubai Festival City',
      suggestion: 'Authentic Emirati Dining',
    };
    const url = getRestaurantMapUrl(meal, 'Dubai, UAE');

    expect(url).toBe(
      'https://www.google.com/maps/search/?api=1&query=Al%20Fanar%20Restaurant%20%26%20Cafe%20Dubai%20Festival%20City%20Dubai%2C%20UAE'
    );
  });

  it('generates working map URL for Paris, France restaurant with French accents and postal code', () => {
    const meal = {
      restaurant_name: 'Café de Flore',
      location: '172 Boulevard Saint-Germain, 75006',
      suggestion: 'Croissant and café au lait',
    };
    const url = getRestaurantMapUrl(meal, 'Paris, France');

    expect(url).toBe(
      'https://www.google.com/maps/search/?api=1&query=Caf%C3%A9%20de%20Flore%20172%20Boulevard%20Saint-Germain%2C%2075006%20Paris%2C%20France'
    );
  });

  it('generates working map URL for Tokyo, Japan restaurant with Kanji and Hiragana Unicode', () => {
    const meal = {
      restaurant_name: 'すきやばし 次郎 (Sukiyabashi Jiro)',
      location: '銀座 (Ginza), Chuo City',
      suggestion: 'Omakase Sushi',
    };
    const url = getRestaurantMapUrl(meal, 'Tokyo, Japan');

    expect(url).toContain('https://www.google.com/maps/search/?api=1&query=');
    // Verify encoded Japanese characters
    expect(url).toContain(encodeURIComponent('すきやばし 次郎 (Sukiyabashi Jiro)'));
    expect(url).toContain(encodeURIComponent('銀座 (Ginza), Chuo City'));
    expect(url).toContain(encodeURIComponent('Tokyo, Japan'));
  });

  it('generates working map URL for a new unlisted destination (Reykjavik, Iceland)', () => {
    const meal = {
      restaurant_name: 'Dill Restaurant',
      location: 'Laugavegur 101',
      suggestion: 'New Nordic Tasting Menu',
    };
    const url = getRestaurantMapUrl(meal, 'Reykjavik, Iceland');

    expect(url).toBe(
      'https://www.google.com/maps/search/?api=1&query=Dill%20Restaurant%20Laugavegur%20101%20Reykjavik%2C%20Iceland'
    );
  });

  it('supports coordinate-based queries when latitude and longitude are available', () => {
    const meal = {
      restaurant_name: 'Eiffel Tower Restaurant',
      latitude: 48.8584,
      longitude: 2.2945,
    };
    const url = getRestaurantMapUrl(meal, 'Paris');

    expect(url).toBe('https://www.google.com/maps/search/?api=1&query=48.8584%2C2.2945');
  });

  it('extracts restaurant name when suggestion includes "at <Restaurant>"', () => {
    const meal = {
      suggestion: 'Authentic Malabar Biryani at Paragon Restaurant',
    };
    const url = getRestaurantMapUrl(meal, 'Kochi, Kerala');

    expect(url).toBe(
      'https://www.google.com/maps/search/?api=1&query=Paragon%20Restaurant%20Kochi%2C%20Kerala'
    );
  });

  it('safely handles missing or purely generic location data by returning null', () => {
    // Purely generic meal descriptions with no restaurant name or location
    expect(getRestaurantMapUrl({ suggestion: 'Local evening dining experience' }, 'Dubai')).toBeNull();
    expect(getRestaurantMapUrl({ suggestion: 'Traditional regional breakfast with hot tea' }, 'Kerala')).toBeNull();
    expect(getRestaurantMapUrl({ suggestion: 'Authentic regional thali meal' }, 'Hyderabad')).toBeNull();
    expect(getRestaurantMapUrl({ suggestion: '' }, 'Paris')).toBeNull();
    expect(getRestaurantMapUrl(null as any, 'Tokyo')).toBeNull();
  });

  it('constructs map search when suggestion has a specific culinary dish and destination', () => {
    const meal = {
      suggestion: 'Warm Appam with Coconut Milk Vegetable Stew',
      location: 'Fort Kochi',
    };
    const url = getRestaurantMapUrl(meal, 'Kerala');

    expect(url).toBe(
      'https://www.google.com/maps/search/?api=1&query=Warm%20Appam%20with%20Coconut%20Milk%20Vegetable%20Stew%20Fort%20Kochi%20Kerala'
    );
  });

  it('getActivityMapUrl correctly preserves activity map functionality', () => {
    const act = {
      activity: 'Visit Burj Khalifa & Dubai Fountain',
      location: 'Downtown Dubai',
    };
    const url = getActivityMapUrl(act, 'Dubai, UAE');

    expect(url).toContain('https://www.google.com/maps/search/?api=1&query=');
    expect(url).toContain(encodeURIComponent('Visit Burj Khalifa & Dubai Fountain'));
    expect(url).toContain(encodeURIComponent('Downtown Dubai'));
  });

  it('identifies generic meal descriptions correctly', () => {
    expect(isGenericMealDescription('Local evening dining experience')).toBe(true);
    expect(isGenericMealDescription('Traditional regional breakfast with hot tea')).toBe(true);
    expect(isGenericMealDescription('Authentic regional thali meal')).toBe(true);
    expect(isGenericMealDescription('Paradise Biryani')).toBe(false);
    expect(isGenericMealDescription('Café de Flore')).toBe(false);
    expect(isGenericMealDescription('Warm Appam with Coconut Milk Vegetable Stew')).toBe(false);
  });
});
