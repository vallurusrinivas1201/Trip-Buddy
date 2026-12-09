import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import { MyTripsPage } from '@/pages/MyTripsPage';
import { getDestinationTheme, UNIVERSAL_TRAVEL_FALLBACK, DESTINATIONS } from '@/config/destinations';
import { ImageWithFallback } from '@/components/common/ImageWithFallback';
import { apiClient } from '@/lib/apiClient';

vi.mock('@/lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Destination Images & Fallback Logic', () => {
  describe('getDestinationTheme unit tests', () => {
    it('accurately resolves Dubai to dubai.jpg and NOT Kerala', () => {
      const themeDubai = getDestinationTheme('Dubai');
      expect(themeDubai.id).toBe('dubai');
      expect(themeDubai.imageUrl).toBe('/images/travel/dubai.jpg');
      expect(themeDubai.name).toBe('Dubai');
      expect(themeDubai.imageUrl).not.toContain('kerala');

      // Test variations with suffixes and casing
      expect(getDestinationTheme('Dubai, UAE').imageUrl).toBe('/images/travel/dubai.jpg');
      expect(getDestinationTheme('dubai, united arab emirates').imageUrl).toBe('/images/travel/dubai.jpg');
      expect(getDestinationTheme('Burj Khalifa, Dubai').imageUrl).toBe('/images/travel/dubai.jpg');
    });

    it('maps all common domestic and international destinations correctly', () => {
      expect(getDestinationTheme('Hyderabad').imageUrl).toBe('/images/travel/hyderabad.jpg');
      expect(getDestinationTheme('Goa, India').imageUrl).toBe('/images/travel/goa.jpg');
      expect(getDestinationTheme('Kerala').imageUrl).toBe('/images/travel/kerala.jpg');
      expect(getDestinationTheme('Mumbai, Maharashtra').imageUrl).toBe('/images/travel/mumbai.jpg');
      expect(getDestinationTheme('Bombay').imageUrl).toBe('/images/travel/mumbai.jpg');
      expect(getDestinationTheme('New Delhi').imageUrl).toBe('/images/travel/delhi.jpg');
      expect(getDestinationTheme('Paris, France').imageUrl).toBe('/images/travel/paris.jpg');
      expect(getDestinationTheme('London, UK').imageUrl).toBe('/images/travel/london.jpg');
      expect(getDestinationTheme('Tokyo, Japan').imageUrl).toBe('/images/travel/tokyo.jpg');
      expect(getDestinationTheme('Singapore').imageUrl).toBe('/images/travel/singapore.jpg');
      expect(getDestinationTheme('Bali, Indonesia').imageUrl).toBe('/images/travel/bali.jpg');
      expect(getDestinationTheme('Bangalore').imageUrl).toBe('/images/travel/bengaluru.jpg');
      expect(getDestinationTheme('Jaipur, Rajasthan').imageUrl).toBe('/images/travel/rajasthan.jpg');
      expect(getDestinationTheme('Ooty').imageUrl).toBe('/images/travel/ooty.jpg');
      expect(getDestinationTheme('Manali').imageUrl).toBe('/images/travel/manali.jpg');
    });

    it('uses universal travel fallback for unsupported and newly entered destinations', () => {
      const fallbackCairo = getDestinationTheme('Cairo, Egypt');
      expect(fallbackCairo.imageUrl).toBe(UNIVERSAL_TRAVEL_FALLBACK.imageUrl);
      expect(fallbackCairo.imageUrl).toBe('/images/travel/default-travel.jpg');
      expect(fallbackCairo.imageUrl).not.toContain('kerala');

      const fallbackZurich = getDestinationTheme('Zurich, Switzerland');
      expect(fallbackZurich.imageUrl).toBe('/images/travel/default-travel.jpg');

      const fallbackEmpty = getDestinationTheme('');
      expect(fallbackEmpty.imageUrl).toBe('/images/travel/default-travel.jpg');
    });
  });

  describe('MyTripsPage component rendering', () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it('displays Dubai trip card with genuine Dubai image and not Kerala', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: [
          {
            id: 'trip_dubai_1',
            destination: 'Dubai, UAE',
            start_date: '2026-11-10',
            end_date: '2026-11-15',
            duration_days: 5,
            budget: 85000,
            currency: 'INR',
            travel_style: 'Luxury',
            status: 'confirmed',
          },
          {
            id: 'trip_cairo_2',
            destination: 'Cairo, Egypt',
            start_date: '2026-12-01',
            end_date: '2026-12-06',
            duration_days: 5,
            budget: 60000,
            currency: 'INR',
            travel_style: 'Comfort',
            status: 'planning',
          },
          {
            id: 'trip_kerala_3',
            destination: 'Kerala',
            start_date: '2026-12-20',
            end_date: '2026-12-24',
            duration_days: 4,
            budget: 35000,
            currency: 'INR',
            travel_style: 'Comfort',
            status: 'planning',
          }
        ],
      } as any);

      render(
        <BrowserRouter>
          <MyTripsPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Dubai, UAE')).toBeInTheDocument();
        expect(screen.getByText('Cairo, Egypt')).toBeInTheDocument();
        expect(screen.getByText('Kerala')).toBeInTheDocument();
      });

      // Verify image sources
      const images = screen.getAllByRole('img');
      const dubaiImg = images.find(img => img.getAttribute('alt') === 'Dubai, UAE');
      expect(dubaiImg).toBeDefined();
      expect(dubaiImg).toHaveAttribute('src', '/images/travel/dubai.jpg');
      expect(dubaiImg?.getAttribute('src')).not.toContain('kerala');

      // Cairo uses universal travel fallback
      const cairoImg = images.find(img => img.getAttribute('alt') === 'Cairo, Egypt');
      expect(cairoImg).toBeDefined();
      expect(cairoImg).toHaveAttribute('src', '/images/travel/default-travel.jpg');

      // Kerala still uses Kerala
      const keralaImg = images.find(img => img.getAttribute('alt') === 'Kerala');
      expect(keralaImg).toBeDefined();
      expect(keralaImg).toHaveAttribute('src', '/images/travel/kerala.jpg');
    });

    it('preserves all existing trip card functionality (companion, itinerary, delete, budget)', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: [
          {
            id: 'trip_paris_10',
            destination: 'Paris',
            start_date: '2026-11-01',
            end_date: '2026-11-05',
            duration_days: 4,
            budget: 120000,
            currency: 'INR',
            travel_style: 'Comfort',
            status: 'planning',
          }
        ],
      } as any);

      render(
        <BrowserRouter>
          <MyTripsPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText('Paris')).toBeInTheDocument();
        expect(screen.getByText(/₹1,20,000/i)).toBeInTheDocument();
        expect(screen.getByText(/4 Days/i)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Companion/i })).toHaveAttribute('href', '/companion/trip_paris_10');
        expect(screen.getByRole('link', { name: /Itinerary/i })).toHaveAttribute('href', '/trips/trip_paris_10');
        expect(screen.getByTitle(/Delete trip/i)).toBeInTheDocument();
      });
    });
  });

  describe('Image error simulation and fallback handling', () => {
    it('switches to fallbackSrc when an image fails to load', () => {
      render(
        <ImageWithFallback
          src="/images/travel/non_existent_destination.jpg"
          fallbackSrc="/images/travel/default-travel.jpg"
          alt="Broken Destination"
        />
      );

      const img = screen.getByRole('img');
      expect(img).toHaveAttribute('src', '/images/travel/non_existent_destination.jpg');

      // Simulate network / 404 error
      fireEvent.error(img);

      // Image source should automatically switch to fallbackSrc
      expect(img).toHaveAttribute('src', '/images/travel/default-travel.jpg');
    });

    it('renders graceful gradient placeholder when fallbackSrc also fails', () => {
      render(
        <ImageWithFallback
          src="/images/travel/corrupted1.jpg"
          fallbackSrc="/images/travel/corrupted2.jpg"
          alt="Double Failure Destination"
        />
      );

      const img = screen.getByRole('img');
      // 1st error
      fireEvent.error(img);
      // 2nd error on fallbackSrc
      fireEvent.error(img);

      // Now placeholder container is rendered
      expect(screen.getByText('Double Failure Destination')).toBeInTheDocument();
    });
  });
});
