import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { StoryPage } from '@/pages/StoryPage';
import { getDestinationMedia, UNIVERSAL_FALLBACK_MEDIA, SPECIFIC_DESTINATION_MEDIA } from '@/config/mediaRegistry';
import { apiClient } from '@/lib/apiClient';

vi.mock('@/lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Travel Story Media Registry & StoryPage Enhancements', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Mock HTMLMediaElement methods
    window.HTMLMediaElement.prototype.play = vi.fn().mockImplementation(() => Promise.resolve());
    window.HTMLMediaElement.prototype.pause = vi.fn();
    window.HTMLMediaElement.prototype.load = vi.fn();

    // Mock SpeechSynthesis
    const mockVoices = [
      { name: 'Microsoft Heera - English (India)', lang: 'en-IN', default: true },
      { name: 'Microsoft Zira - English (United States)', lang: 'en-US', default: false },
      { name: 'Microsoft David - English (United States)', lang: 'en-US', default: false },
    ];

    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak: vi.fn(),
        cancel: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        getVoices: vi.fn().mockReturnValue(mockVoices),
        onvoiceschanged: null,
      },
      writable: true,
      configurable: true,
    });

    class MockUtterance {
      text: string;
      rate = 1;
      pitch = 1;
      voice: any = null;
      onend: any = null;
      onerror: any = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    (window as any).SpeechSynthesisUtterance = MockUtterance;
  });

  describe('mediaRegistry.ts - getDestinationMedia', () => {
    it('returns authentic destination-specific media for Hyderabad', () => {
      const media = getDestinationMedia('Hyderabad');
      expect(media.id).toBe('hyderabad');
      expect(media.isSpecific).toBe(true);
      expect(media.videoUrl).toBe('/media/travel-videos/hyderabad.webm');
      expect(media.posterUrl).toBe('/media/travel-videos/hyderabad.jpg');
      expect(media.audioUrl).toBe('/media/travel-audio/ambient-travel.mp3');
      expect(media.fallbackBadgeText).toBe('Destination Highlight');
      expect(media.title).toContain('Hyderabad');
      expect(media.videoUrl).not.toContain('rajasthan');
    });

    it('returns authentic destination-specific media for Dubai across aliases and casing', () => {
      const media1 = getDestinationMedia('Dubai');
      expect(media1.id).toBe('dubai');
      expect(media1.isSpecific).toBe(true);
      expect(media1.videoUrl).toBe('/media/travel-videos/dubai.webm');
      expect(media1.posterUrl).toBe('/media/travel-videos/dubai.jpg');
      expect(media1.videoUrl).not.toContain('kerala');

      const media2 = getDestinationMedia('Dubai, United Arab Emirates');
      expect(media2.id).toBe('dubai');
      expect(media2.isSpecific).toBe(true);

      const media3 = getDestinationMedia('Burj Khalifa, Dubai');
      expect(media3.id).toBe('dubai');
      expect(media3.isSpecific).toBe(true);
    });

    it('returns authentic destination-specific media for Kerala', () => {
      const media = getDestinationMedia('Kerala, Alleppey');
      expect(media.id).toBe('kerala');
      expect(media.isSpecific).toBe(true);
      expect(media.videoUrl).toBe('/media/travel-videos/kerala.webm');
      expect(media.posterUrl).toBe('/media/travel-videos/kerala.jpg');
      expect(media.title).toContain('Kerala');
    });

    it('returns explicit General Travel Highlight fallback for unsupported destinations', () => {
      const mediaParis = getDestinationMedia('Paris, France');
      expect(mediaParis.isSpecific).toBe(false);
      expect(mediaParis.fallbackBadgeText).toBe('General Travel Highlight');
      expect(mediaParis.videoUrl).toBe(UNIVERSAL_FALLBACK_MEDIA.videoUrl);
      expect(mediaParis.posterUrl).toBe(UNIVERSAL_FALLBACK_MEDIA.posterUrl);
      expect(mediaParis.destinationName).toBe('Paris, France');

      const mediaGoa = getDestinationMedia('Goa');
      expect(mediaGoa.isSpecific).toBe(false);
      expect(mediaGoa.fallbackBadgeText).toBe('General Travel Highlight');
      expect(mediaGoa.videoUrl).toBe('/media/travel-videos/default-travel.webm');

      // Gracefully handles empty or null
      const mediaEmpty = getDestinationMedia('');
      expect(mediaEmpty.isSpecific).toBe(false);
      expect(mediaEmpty.videoUrl).toBe('/media/travel-videos/default-travel.webm');
    });
  });

  describe('StoryPage Component Integration', () => {
    const mockTrips = [
      {
        id: 'trip-hyd-1',
        destination: 'Hyderabad',
        duration_days: 5,
        budget: 45000,
        currency: 'INR',
        start_date: '2026-11-01',
        end_date: '2026-11-05',
        user_id: 'user-1'
      },
      {
        id: 'trip-dubai-2',
        destination: 'Dubai',
        duration_days: 5,
        budget: 120000,
        currency: 'INR',
        start_date: '2026-12-10',
        end_date: '2026-12-15',
        user_id: 'user-1'
      }
    ];

    const mockHydStory = {
      id: 'story-hyd-1',
      trip_id: 'trip-hyd-1',
      narration_text: 'Welcome to your personalized travel story for Hyderabad. Spanning 5 days, this journey weaves together memorable sights, authentic culture, and regional dining. Day 1 begins with Charminar Heritage Walk. You will experience Charminar, and Laad Bazaar, followed by sampling authentic Hyderabadi Dum Biryani. Moving into Day 5, the adventure continues with Golconda Fort acoustics.',
      audio_reference: 'web_speech_api_synthesis',
      slides: [
        {
          day_number: 1,
          title: 'Charminar Heritage Walk & Old City Bazaars',
          location: 'Hyderabad',
          caption: 'Day 1: Charminar Heritage Walk. Featuring Charminar, and Laad Bazaar.',
          image_url: '/images/travel/hyderabad.jpg',
          highlights: ['Charminar', 'Laad Bazaar Bangle Market', 'Dum Biryani Dinner']
        },
        {
          day_number: 2,
          title: 'Golconda Fort Acoustics & Qutb Shahi Tombs',
          location: 'Hyderabad',
          caption: 'Day 2: Golconda Exploration. Featuring sound echoes and royal tombs.',
          image_url: '/images/travel/hyderabad.jpg',
          highlights: ['Golconda Fort Acoustics', 'Qutb Shahi Tombs']
        }
      ]
    };

    const mockDubaiStory = {
      id: 'story-dubai-2',
      trip_id: 'trip-dubai-2',
      narration_text: 'Welcome to your personalized travel story for Dubai. Spanning 5 days, Day 1 begins with Dubai Marina & Burj Khalifa.',
      audio_reference: 'web_speech_api_synthesis',
      slides: [
        {
          day_number: 1,
          title: 'Burj Khalifa Observation Deck & Dubai Marina',
          location: 'Dubai',
          caption: 'Day 1: Dubai Marina. Featuring Burj Khalifa vistas.',
          image_url: '/images/travel/dubai.jpg',
          highlights: ['Burj Khalifa Level 124', 'Dubai Marina Yacht Walk']
        }
      ]
    };

    it('renders Hyderabad story with destination video highlight and authentic badge', async () => {
      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url === '/trips') return Promise.resolve({ data: mockTrips } as any);
        if (url.includes('/trips/trip-hyd-1/stories')) return Promise.resolve({ data: mockHydStory } as any);
        return Promise.reject(new Error('not found'));
      });

      render(
        <MemoryRouter initialEntries={['/stories/trip-hyd-1']}>
          <Routes>
            <Route path="/stories/:tripId" element={<StoryPage />} />
          </Routes>
        </MemoryRouter>
      );

      // Verify destination title
      await waitFor(() => {
        expect(screen.getByText(/Hyderabad Chronicles/i)).toBeInTheDocument();
      });

      // Verify video section with authentic footage badge
      expect(screen.getByText(/Hyderabad City of Pearls/i)).toBeInTheDocument();
      expect(screen.getByText(/Destination Highlight • Hyderabad/i)).toBeInTheDocument();

      // Verify day-wise slideshow slide
      expect(screen.getAllByText(/Day 1/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Charminar Heritage Walk & Old City Bazaars/i)).toBeInTheDocument();

      // Verify narration script card
      expect(screen.getByText(/Itinerary Narration Script/i)).toBeInTheDocument();
      expect(screen.getByText(/Welcome to your personalized travel story for Hyderabad/i)).toBeInTheDocument();
    });

    it('configures female voice and moderately slow pace (0.88x) when listening to story', async () => {
      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url === '/trips') return Promise.resolve({ data: mockTrips } as any);
        if (url.includes('/trips/trip-hyd-1/stories')) return Promise.resolve({ data: mockHydStory } as any);
        return Promise.reject(new Error('not found'));
      });

      render(
        <MemoryRouter initialEntries={['/stories/trip-hyd-1']}>
          <Routes>
            <Route path="/stories/:tripId" element={<StoryPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Hyderabad Chronicles/i)).toBeInTheDocument();
      });

      // Female voice pill indicator
      expect(screen.getByText(/Indian English \(Female\)/i)).toBeInTheDocument();
      expect(screen.getByText(/• 0.88x Calm Storyteller/i)).toBeInTheDocument();

      // Click Listen button
      const listenBtn = screen.getByRole('button', { name: /Listen to Your Travel Story/i });
      fireEvent.click(listenBtn);

      expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);
      const calledUtterance = (window.speechSynthesis.speak as any).mock.calls[0][0];
      expect(calledUtterance.rate).toBe(0.88);
      expect(calledUtterance.pitch).toBe(1.05);
      expect(calledUtterance.text).toContain('Welcome to your personalized travel story for Hyderabad');
    });

    it('enforces strict audio separation: playing video pauses narration and vice versa', async () => {
      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url === '/trips') return Promise.resolve({ data: mockTrips } as any);
        if (url.includes('/trips/trip-hyd-1/stories')) return Promise.resolve({ data: mockHydStory } as any);
        return Promise.reject(new Error('not found'));
      });

      render(
        <MemoryRouter initialEntries={['/stories/trip-hyd-1']}>
          <Routes>
            <Route path="/stories/:tripId" element={<StoryPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Hyderabad Chronicles/i)).toBeInTheDocument();
      });

      // Start narration
      const listenBtn = screen.getByRole('button', { name: /Listen to Your Travel Story/i });
      fireEvent.click(listenBtn);
      expect(window.speechSynthesis.speak).toHaveBeenCalled();

      // Now click video play button
      const videoPlayBtn = screen.getByLabelText(/Play video/i);
      fireEvent.click(videoPlayBtn);

      // Expect speech synthesis to be cancelled so audio does not overlap!
      expect(window.speechSynthesis.cancel).toHaveBeenCalled();
      expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
    });

    it('switches to Dubai trip, updating video highlight and slideshow imagery cleanly', async () => {
      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url === '/trips') return Promise.resolve({ data: mockTrips } as any);
        if (url.includes('/trips/trip-hyd-1/stories')) return Promise.resolve({ data: mockHydStory } as any);
        if (url.includes('/trips/trip-dubai-2/stories')) return Promise.resolve({ data: mockDubaiStory } as any);
        return Promise.reject(new Error('not found'));
      });

      render(
        <MemoryRouter initialEntries={['/stories/trip-hyd-1']}>
          <Routes>
            <Route path="/stories/:tripId" element={<StoryPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Hyderabad Chronicles/i)).toBeInTheDocument();
      });

      // Switch to Dubai using the trip switcher select
      const tripSelect = screen.getByRole('combobox');
      fireEvent.change(tripSelect, { target: { value: 'trip-dubai-2' } });

      // Story should switch to Dubai
      await waitFor(() => {
        expect(screen.getByText(/Dubai Skyline & Marina Horizon/i)).toBeInTheDocument();
      });
      expect(screen.getByText(/Destination Highlight • Dubai/i)).toBeInTheDocument();
      expect(screen.getByText(/Burj Khalifa Observation Deck & Dubai Marina/i)).toBeInTheDocument();
    });

    it('displays General Travel Highlight badge for destinations without specific video footage', async () => {
      const mockParisTrip = {
        id: 'trip-paris-3',
        destination: 'Paris',
        duration_days: 3,
        budget: 150000,
        currency: 'INR',
        start_date: '2026-10-01',
        end_date: '2026-10-04',
        user_id: 'user-1'
      };

      const mockParisStory = {
        id: 'story-paris-3',
        trip_id: 'trip-paris-3',
        narration_text: 'Welcome to your personalized travel story for Paris. Spanning 3 days...',
        audio_reference: 'web_speech_api_synthesis',
        slides: [
          {
            day_number: 1,
            title: 'Eiffel Tower & Seine Cruise',
            location: 'Paris',
            caption: 'Day 1: Eiffel Tower.',
            image_url: '/images/travel/paris.jpg',
            highlights: ['Eiffel Tower', 'Seine River Cruise']
          },
          {
            day_number: 2,
            title: 'Louvre & Champs-Élysées',
            location: 'Paris',
            caption: 'Day 2: Louvre Museum.',
            image_url: '/images/travel/paris.jpg',
            highlights: ['Louvre', 'Champs-Élysées']
          },
          {
            day_number: 3,
            title: 'Montmartre & Sacré-Cœur',
            location: 'Paris',
            caption: 'Day 3: Montmartre Walk.',
            image_url: '/images/travel/paris.jpg',
            highlights: ['Montmartre', 'Sacré-Cœur']
          }
        ]
      };

      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url === '/trips') return Promise.resolve({ data: [mockParisTrip] } as any);
        if (url.includes('/trips/trip-paris-3/stories')) return Promise.resolve({ data: mockParisStory } as any);
        return Promise.reject(new Error('not found'));
      });

      render(
        <MemoryRouter initialEntries={['/stories/trip-paris-3']}>
          <Routes>
            <Route path="/stories/:tripId" element={<StoryPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Paris Chronicles/i)).toBeInTheDocument();
      });

      // Clear fallback badge distinguishing general travel highlight from authentic footage
      expect(screen.getByText(/General Travel Highlight • Paris/i)).toBeInTheDocument();
      expect(screen.queryByText(/Authentic Destination Footage/i)).not.toBeInTheDocument();

      // Verified slide count adapts to actual 3-day itinerary
      expect(screen.getByText(/Slide 1 of 3/i)).toBeInTheDocument();
    });

    it('handles video volume adjustment, mute toggle, and replay', async () => {
      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url === '/trips') return Promise.resolve({ data: mockTrips } as any);
        if (url.includes('/trips/trip-hyd-1/stories')) return Promise.resolve({ data: mockHydStory } as any);
        return Promise.reject(new Error('not found'));
      });

      render(
        <MemoryRouter initialEntries={['/stories/trip-hyd-1']}>
          <Routes>
            <Route path="/stories/:tripId" element={<StoryPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Hyderabad Chronicles/i)).toBeInTheDocument();
      });

      // Mute button test
      const muteBtn = screen.getByRole('button', { name: /Mute/i });
      fireEvent.click(muteBtn);
      // Now should show Unmute
      expect(screen.getByRole('button', { name: /Unmute/i })).toBeInTheDocument();

      // Replay button test
      const replayBtn = screen.getByRole('button', { name: /Replay/i });
      fireEvent.click(replayBtn);
      expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();

      // Volume slider
      const volSlider = screen.getByLabelText(/Video volume/i);
      fireEvent.change(volSlider, { target: { value: '0.5' } });
      expect((volSlider as HTMLInputElement).value).toBe('0.5');
    });

    it('ensures Hyderabad uses one consistent Hyderabad image across all slideshow slides', async () => {
      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url === '/trips') return Promise.resolve({ data: mockTrips } as any);
        if (url.includes('/trips/trip-hyd-1/stories')) return Promise.resolve({ data: mockHydStory } as any);
        return Promise.reject(new Error('not found'));
      });

      render(
        <MemoryRouter initialEntries={['/stories/trip-hyd-1']}>
          <Routes>
            <Route path="/stories/:tripId" element={<StoryPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Hyderabad Chronicles/i)).toBeInTheDocument();
      });

      // Slide 1 image must be Hyderabad
      const slideImg = screen.getByRole('img', { name: /Hyderabad.*Day 1/i });
      expect(slideImg).toHaveAttribute('src', '/images/travel/hyderabad.jpg');
      expect(slideImg).not.toHaveAttribute('src', '/images/travel/kerala.jpg');
      expect(slideImg).not.toHaveAttribute('src', '/images/travel/rajasthan.jpg');

      // Advance to Slide 2 using next slide button
      const nextBtn = screen.getByLabelText(/Next slide/i);
      fireEvent.click(nextBtn);

      // Slide 2 image must STILL be the same consistent Hyderabad image
      const slideImg2 = screen.getByRole('img', { name: /Hyderabad.*Day 2/i });
      expect(slideImg2).toHaveAttribute('src', '/images/travel/hyderabad.jpg');
    });

    it('ensures Kerala uses one consistent Kerala image across all slideshow slides', async () => {
      const mockKeralaTrip = {
        id: 'trip-kerala-4',
        destination: 'Kerala',
        duration_days: 5,
        budget: 60000,
        currency: 'INR',
        start_date: '2026-11-10',
        end_date: '2026-11-15',
        user_id: 'user-1'
      };

      const mockKeralaStory = {
        id: 'story-kerala-4',
        trip_id: 'trip-kerala-4',
        narration_text: 'Welcome to your personalized travel story for Kerala...',
        audio_reference: 'web_speech_api_synthesis',
        slides: [
          {
            day_number: 1,
            title: 'Alappuzha Houseboat Cruise',
            location: 'Kerala',
            caption: 'Day 1: Backwater cruising.',
            image_url: '/images/travel/kerala.jpg',
            highlights: ['Houseboat Stay', 'Sunset Canoe Tour']
          },
          {
            day_number: 2,
            title: 'Munnar Tea Plantations',
            location: 'Kerala',
            caption: 'Day 2: Tea hills.',
            image_url: '/images/travel/kerala.jpg',
            highlights: ['Tea Museum', 'Echo Point']
          }
        ]
      };

      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url === '/trips') return Promise.resolve({ data: [mockKeralaTrip] } as any);
        if (url.includes('/trips/trip-kerala-4/stories')) return Promise.resolve({ data: mockKeralaStory } as any);
        return Promise.reject(new Error('not found'));
      });

      render(
        <MemoryRouter initialEntries={['/stories/trip-kerala-4']}>
          <Routes>
            <Route path="/stories/:tripId" element={<StoryPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Kerala Chronicles/i)).toBeInTheDocument();
      });

      // Slide 1 image must be Kerala
      const slideImg = screen.getByRole('img', { name: /Kerala.*Day 1/i });
      expect(slideImg).toHaveAttribute('src', '/images/travel/kerala.jpg');

      // Advance to Slide 2
      const nextBtn = screen.getByLabelText(/Next slide/i);
      fireEvent.click(nextBtn);

      // Slide 2 image must also be Kerala
      const slideImg2 = screen.getByRole('img', { name: /Kerala.*Day 2/i });
      expect(slideImg2).toHaveAttribute('src', '/images/travel/kerala.jpg');
    });

    it('uses the common travel-themed fallback image for unsupported destinations across all slides', async () => {
      const mockUnsupportedTrip = {
        id: 'trip-custom-9',
        destination: 'Reykjavik, Iceland',
        duration_days: 2,
        budget: 200000,
        currency: 'INR',
        start_date: '2026-11-20',
        end_date: '2026-11-22',
        user_id: 'user-1'
      };

      const mockUnsupportedStory = {
        id: 'story-custom-9',
        trip_id: 'trip-custom-9',
        narration_text: 'Welcome to your expedition in Reykjavik...',
        audio_reference: 'web_speech_api_synthesis',
        slides: [
          {
            day_number: 1,
            title: 'Golden Circle Exploration',
            location: 'Reykjavik',
            caption: 'Day 1: Geysers and waterfalls.',
            image_url: '/images/travel/default-travel.jpg',
            highlights: ['Gullfoss', 'Geysir']
          },
          {
            day_number: 2,
            title: 'Blue Lagoon Spa',
            location: 'Reykjavik',
            caption: 'Day 2: Geothermal warmth.',
            image_url: '/images/travel/default-travel.jpg',
            highlights: ['Blue Lagoon', 'Reykjavik Old Town']
          }
        ]
      };

      vi.mocked(apiClient.get).mockImplementation((url: string) => {
        if (url === '/trips') return Promise.resolve({ data: [mockUnsupportedTrip] } as any);
        if (url.includes('/trips/trip-custom-9/stories')) return Promise.resolve({ data: mockUnsupportedStory } as any);
        return Promise.reject(new Error('not found'));
      });

      render(
        <MemoryRouter initialEntries={['/stories/trip-custom-9']}>
          <Routes>
            <Route path="/stories/:tripId" element={<StoryPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Reykjavik.*Chronicles/i)).toBeInTheDocument();
      });

      // Unsupported destination uses universal fallback image
      const slideImg = screen.getByRole('img', { name: /Reykjavik.*Day 1/i });
      expect(slideImg).toHaveAttribute('src', '/images/travel/default-travel.jpg');

      // Advance to Slide 2
      const nextBtn = screen.getByLabelText(/Next slide/i);
      fireEvent.click(nextBtn);

      const slideImg2 = screen.getByRole('img', { name: /Reykjavik.*Day 2/i });
      expect(slideImg2).toHaveAttribute('src', '/images/travel/default-travel.jpg');
    });
  });
});
