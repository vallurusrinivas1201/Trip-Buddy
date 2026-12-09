import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import React from 'react';
import { TripDetailPage } from '@/pages/TripDetailPage';
import { apiClient } from '@/lib/apiClient';

vi.mock('@/lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  }
}));

describe('Global Map Locations on Restaurant Recommendations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders restaurant cards with View on Map links across worldwide destinations (Paris, France)', async () => {
    const mockTrip = {
      id: 'trip-paris-dining',
      destination: 'Paris',
      start_date: '2026-05-10',
      duration_days: 1,
      total_budget: 150000,
      starting_point: 'London',
      preferred_transportation: 'Eurostar',
      accommodation_preferences: 'Boutique Hotel',
      travel_style: 'Cultural',
      travelers: [
        {
          id: 't-1',
          name: 'Sarah',
          display_name: 'Sarah',
          food_preferences: ['French Cuisine', 'Vegetarian'],
          special_requirements: null
        }
      ]
    };

    const mockItinerary = {
      id: 'itin-paris-dining',
      trip_id: 'trip-paris-dining',
      version: 1,
      total_estimated_cost: 120000,
      structured_content: {
        budget_breakdown: {
          accommodation: 50000,
          transportation: 25000,
          food_beverage: 30000,
          activities: 15000,
          contingency: 0
        },
        days: [
          {
            day_number: 1,
            date: '2026-05-10',
            title: 'Day 1: Paris Culinary & Historic Walk',
            theme: 'Historic Paris & Fine Dining',
            daily_estimated_cost: 45000,
            activities: [
              {
                time_slot: 'Morning',
                activity: 'Visit Louvre Museum',
                location: 'Rue de Rivoli, Paris',
                estimated_cost: 2500,
                duration_hours: '3 hrs',
                opening_hours: '9:00 AM - 6:00 PM',
                booking_advice: 'Timed ticket required'
              }
            ],
            meals: [
              // 1. Paris restaurant with French accents and postal code
              {
                meal_type: 'Breakfast',
                suggestion: 'Fresh Croissant & Café au Lait',
                restaurant_name: "Café de Flore",
                location: '172 Boulevard Saint-Germain, 75006 Paris',
                cuisine_type: 'French Bistro',
                is_vegetarian: true,
                estimated_cost: 1500,
                suitable_for: 'Suitable for Sarah — Vegetarian'
              },
              // 2. Fine dining with coordinate-based location
              {
                meal_type: 'Lunch',
                suggestion: 'Gourmet 3-Course Lunch with Eiffel Tower View',
                restaurant_name: 'Le Jules Verne',
                location: 'Champ de Mars, 5 Avenue Anatole France, 75007 Paris',
                latitude: 48.8584,
                longitude: 2.2945,
                cuisine_type: 'Haute Cuisine',
                is_vegetarian: false,
                estimated_cost: 12000
              },
              // 3. Generic meal with no specific venue/location (should show fallback)
              {
                meal_type: 'Dinner',
                suggestion: 'Local evening dining experience',
                cuisine_type: 'Traditional French',
                is_vegetarian: true,
                estimated_cost: 3000
              }
            ]
          }
        ]
      }
    };

    (apiClient.get as any).mockImplementation((url: string) => {
      if (url.includes('/itinerary')) return Promise.resolve({ data: mockItinerary });
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <MemoryRouter initialEntries={['/trips/trip-paris-dining']}>
        <Routes>
          <Route path="/trips/:tripId" element={<TripDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Wait for the itinerary to load
    await waitFor(() => {
      expect(screen.getByText('Fresh Croissant & Café au Lait')).toBeInTheDocument();
    });

    // 1. Verify restaurant name and location display
    expect(screen.getByText(/Café de Flore/i)).toBeInTheDocument();
    expect(screen.getByText(/172 Boulevard Saint-Germain, 75006 Paris/i)).toBeInTheDocument();

    // 2. Verify View on Map link for Cafe de Flore with proper URI encoding
    const floreLink = screen.getByTitle(/Open Café de Flore in Google Maps/i);
    expect(floreLink).toBeInTheDocument();
    expect(floreLink).toHaveAttribute('target', '_blank');
    expect(floreLink).toHaveAttribute('rel', 'noopener noreferrer');
    const floreHref = floreLink.getAttribute('href') || '';
    expect(floreHref).toContain('https://www.google.com/maps/search/?api=1&query=');
    // Accents & spaces properly encoded
    expect(floreHref).toContain(encodeURIComponent('Café de Flore'));
    expect(floreHref).toContain(encodeURIComponent('172 Boulevard Saint-Germain, 75006 Paris'));

    // 3. Verify coordinate-based query for Le Jules Verne (latitude: 48.8584, longitude: 2.2945)
    const julesVerneLink = screen.getByTitle(/Open Le Jules Verne in Google Maps/i);
    expect(julesVerneLink).toBeInTheDocument();
    expect(julesVerneLink.getAttribute('href')).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('48.8584,2.2945')}`
    );

    // 4. Verify generic meal fallback: "Location to be confirmed" without a broken map link
    expect(screen.getByText('Location to be confirmed')).toBeInTheDocument();

    // 5. Verify activity map link still renders and works
    const activityMapLink = screen.getByRole('link', { name: /^Map$/i });
    expect(activityMapLink).toBeInTheDocument();
    expect(activityMapLink.getAttribute('href')).toContain('Rue%20de%20Rivoli%2C%20Paris');
  });

  it('correctly handles non-Latin scripts (Tokyo, Japan) and international symbols (Dubai, UAE)', async () => {
    const mockTrip = {
      id: 'trip-tokyo-dubai',
      destination: 'Tokyo',
      start_date: '2026-09-15',
      duration_days: 1,
      total_budget: 200000,
      starting_point: 'Delhi',
      preferred_transportation: 'Flight',
      travel_style: 'Culinary',
      travelers: []
    };

    const mockItinerary = {
      id: 'itin-tokyo-dubai',
      trip_id: 'trip-tokyo-dubai',
      version: 1,
      total_estimated_cost: 150000,
      structured_content: {
        budget_breakdown: {
          accommodation: 60000,
          transportation: 40000,
          food_beverage: 35000,
          activities: 15000,
          contingency: 0
        },
        days: [
          {
            day_number: 1,
            date: '2026-09-15',
            title: 'Day 1: Tokyo Gastronomy',
            theme: 'Sushi & Traditional Dining',
            daily_estimated_cost: 35000,
            activities: [
              {
                time_slot: 'Morning',
                activity: 'Visit Senso-ji Temple',
                location: 'Asakusa, Tokyo',
                estimated_cost: 0
              }
            ],
            meals: [
              // Tokyo with Kanji and Hiragana script
              {
                meal_type: 'Lunch',
                suggestion: 'Omakase Sushi Course',
                restaurant_name: 'Sukiyabashi Jiro (すきやばし次郎)',
                location: 'Ginza, Chuo City, Tokyo',
                cuisine_type: 'Japanese Sushi',
                is_vegetarian: false,
                estimated_cost: 30000
              },
              // Dubai style restaurant with ampersand and high floor
              {
                meal_type: 'Dinner',
                suggestion: 'Fine Dining at At.mosphere Lounge & Grill',
                cuisine_type: 'International',
                is_vegetarian: false,
                estimated_cost: 25000
              }
            ]
          }
        ]
      }
    };

    (apiClient.get as any).mockImplementation((url: string) => {
      if (url.includes('/itinerary')) return Promise.resolve({ data: mockItinerary });
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <MemoryRouter initialEntries={['/trips/trip-tokyo-dubai']}>
        <Routes>
          <Route path="/trips/:tripId" element={<TripDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Omakase Sushi Course')).toBeInTheDocument();
    });

    // Verify Tokyo Kanji/Hiragana link
    const jiroLink = screen.getByTitle(/Open Sukiyabashi Jiro \(すきやばし次郎\) in Google Maps/i);
    expect(jiroLink).toBeInTheDocument();
    const jiroHref = jiroLink.getAttribute('href') || '';
    expect(jiroHref).toContain(encodeURIComponent('すきやばし次郎'));
    expect(jiroHref).toContain(encodeURIComponent('Ginza, Chuo City, Tokyo'));

    // Verify extracted restaurant name from "Fine Dining at At.mosphere Lounge & Grill"
    const atmosphereLink = screen.getByTitle(/Open Fine Dining at At.mosphere Lounge & Grill in Google Maps/i);
    expect(atmosphereLink).toBeInTheDocument();
    const atmosphereHref = atmosphereLink.getAttribute('href') || '';
    expect(atmosphereHref).toContain(encodeURIComponent('At.mosphere Lounge & Grill Tokyo'));
  });

  it('correctly handles unlisted destinations (e.g. Reykjavik, Iceland) and appends destination context safely', async () => {
    const mockTrip = {
      id: 'trip-reykjavik',
      destination: 'Reykjavik',
      start_date: '2026-11-01',
      duration_days: 1,
      total_budget: 180000,
      starting_point: 'Mumbai',
      preferred_transportation: 'Flight',
      travel_style: 'Nature & Food',
      travelers: []
    };

    const mockItinerary = {
      id: 'itin-reykjavik',
      trip_id: 'trip-reykjavik',
      version: 1,
      total_estimated_cost: 140000,
      structured_content: {
        budget_breakdown: {
          accommodation: 60000,
          transportation: 40000,
          food_beverage: 25000,
          activities: 15000,
          contingency: 0
        },
        days: [
          {
            day_number: 1,
            date: '2026-11-01',
            title: 'Day 1: Nordic Discovery',
            theme: 'Nordic Culinary Trails',
            daily_estimated_cost: 25000,
            activities: [],
            meals: [
              {
                meal_type: 'Dinner',
                suggestion: 'Nordic Tasting Menu',
                restaurant_name: 'Grillmarkaðurinn',
                location: 'Lækjargata 2A, 101 Reykjavík',
                cuisine_type: 'Nordic',
                is_vegetarian: false,
                estimated_cost: 15000
              }
            ]
          }
        ]
      }
    };

    (apiClient.get as any).mockImplementation((url: string) => {
      if (url.includes('/itinerary')) return Promise.resolve({ data: mockItinerary });
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <MemoryRouter initialEntries={['/trips/trip-reykjavik']}>
        <Routes>
          <Route path="/trips/:tripId" element={<TripDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Nordic Tasting Menu')).toBeInTheDocument();
    });

    const reykjavikLink = screen.getByTitle(/Open Grillmarkaðurinn in Google Maps/i);
    expect(reykjavikLink).toBeInTheDocument();
    const href = reykjavikLink.getAttribute('href') || '';
    expect(href).toContain(encodeURIComponent('Grillmarkaðurinn'));
    expect(href).toContain(encodeURIComponent('Lækjargata 2A, 101 Reykjavík'));
  });
});
