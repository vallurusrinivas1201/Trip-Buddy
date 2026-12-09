import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { apiClient } from '@/lib/apiClient';
import { Trip, TravelStory, StorySlide } from '@/types';
import { ImageWithFallback } from '@/components/common/ImageWithFallback';
import { TravelBackground } from '@/components/common/TravelBackground';
import { getDestinationMedia, DestinationMedia } from '@/config/mediaRegistry';
import { getDestinationTheme, UNIVERSAL_TRAVEL_FALLBACK } from '@/config/destinations';
import { 
  Compass, Volume2, VolumeX, Play, Pause, ChevronLeft, 
  ChevronRight, Sparkles, BookOpen, MapPin, Film, 
  RotateCcw, CheckCircle2, AlertCircle, Square, Maximize 
} from 'lucide-react';

export const StoryPage: React.FC = () => {
  const { tripId } = useParams<{ tripId: string }>();
  const navigate = useNavigate();

  // Trips and Story state
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [story, setStory] = useState<TravelStory | null>(null);
  const [loading, setLoading] = useState(true);

  // Slideshow state
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isPlayingSlideshow, setIsPlayingSlideshow] = useState(false);

  // Speech Narration state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSpeechPaused, setIsSpeechPaused] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Destination Video & Music state
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isVideoLoading, setIsVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(30);
  const [videoVolume, setVideoVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoContainerRef = useRef<HTMLDivElement | null>(null);

  // Destination media configuration
  const media: DestinationMedia = getDestinationMedia(selectedTrip?.destination);

  // Destination theme and consistent slideshow image for all slides of this destination
  const destinationTheme = getDestinationTheme(selectedTrip?.destination || '');
  const destinationImage = destinationTheme.imageUrl || UNIVERSAL_TRAVEL_FALLBACK.imageUrl;

  // Female voice selection helper
  const findPreferredFemaleVoice = (voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null => {
    if (!voices || voices.length === 0) return null;

    // 1. Indian English female voices (e.g., Microsoft Heera, Neerja, Veena, Sangeeta, Google UK/IN English Female)
    const inFemale = voices.find(v => {
      const name = v.name.toLowerCase();
      const lang = v.lang.toLowerCase();
      const isIndian = lang.includes('en-in') || lang.includes('en_in');
      const isFemale = name.includes('female') || name.includes('heera') || name.includes('neerja') || 
                       name.includes('veena') || name.includes('sangeeta') || name.includes('priya');
      return isIndian && isFemale;
    });
    if (inFemale) return inFemale;

    // 2. Any Indian English voice
    const inVoice = voices.find(v => {
      const lang = v.lang.toLowerCase();
      return lang.includes('en-in') || lang.includes('en_in');
    });
    if (inVoice) return inVoice;

    // 3. Known natural female voices in English
    const femaleKeywords = ['female', 'zira', 'jenny', 'samantha', 'victoria', 'karen', 'fiona', 'moira', 'tessa', 'ava', 'allison', 'serena', 'susan', 'cynthia'];
    const englishFemale = voices.find(v => {
      const name = v.name.toLowerCase();
      const lang = v.lang.toLowerCase();
      const isEn = lang.startsWith('en');
      const isFemale = femaleKeywords.some(kw => name.includes(kw));
      return isEn && isFemale;
    });
    if (englishFemale) return englishFemale;

    // 4. Any English voice
    const enVoice = voices.find(v => v.lang.toLowerCase().startsWith('en'));
    if (enVoice) return enVoice;

    return voices[0] || null;
  };

  // Populate Speech Synthesis voices
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;

    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setAvailableVoices(voices);
        const best = findPreferredFemaleVoice(voices);
        setSelectedVoice(best);
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  // Fetch trips and initial story
  useEffect(() => {
    let isMounted = true;

    const fetchTripsAndStory = async () => {
      try {
        setLoading(true);
        const tripRes = await apiClient.get<Trip[]>('/trips');
        const userTrips = tripRes.data || [];
        if (!isMounted) return;
        setTrips(userTrips);

        let target = userTrips[0];
        if (tripId) {
          const found = userTrips.find(t => t.id === tripId);
          if (found) target = found;
        }

        if (target) {
          setSelectedTrip(target);
          const storyRes = await apiClient.get<TravelStory>(`/trips/${target.id}/stories`);
          if (isMounted) {
            setStory(storyRes.data);
            setCurrentSlideIndex(0);
          }
        }
      } catch (err) {
        console.warn('Failed to load travel story:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchTripsAndStory();

    return () => {
      isMounted = false;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [tripId]);

  // Reset video and audio when selected destination changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsVideoPlaying(false);
    setIsVideoLoading(false);
    setVideoError(false);
    setVideoCurrentTime(0);

    // Stop narration when switching destinations
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsSpeechPaused(false);
  }, [selectedTrip?.id]);

  // Slideshow auto-advance effect
  useEffect(() => {
    let interval: any;
    if (isPlayingSlideshow && story && story.slides.length > 1) {
      interval = setInterval(() => {
        setCurrentSlideIndex((prev) => (prev + 1) % story.slides.length);
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [isPlayingSlideshow, story]);

  // Audio / Speech Narration Handler (Female voice, moderately slow rate)
  const handleToggleNarration = () => {
    if (!('speechSynthesis' in window) || !story) {
      alert('Speech synthesis is not supported on this device/browser.');
      return;
    }

    // STRICT AUDIO SEPARATION: Pause destination video and its background music
    if (isVideoPlaying && videoRef.current) {
      videoRef.current.pause();
      setIsVideoPlaying(false);
    }
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }

    if (isSpeaking && !isSpeechPaused) {
      window.speechSynthesis.pause();
      setIsSpeechPaused(true);
      return;
    }

    if (isSpeechPaused) {
      window.speechSynthesis.resume();
      setIsSpeechPaused(false);
      setIsSpeaking(true);
      return;
    }

    // Start fresh narration
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(story.narration_text);
    
    // Configure voice
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    // Calm, clear, moderately slow storyteller pace (0.88 target)
    utterance.rate = 0.88;
    utterance.pitch = 1.05;

    utterance.onend = () => {
      setIsSpeaking(false);
      setIsSpeechPaused(false);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setIsSpeechPaused(false);
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
    setIsSpeechPaused(false);
  };

  const handleStopNarration = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsSpeechPaused(false);
  };

  // Video Controls Handlers
  const handleToggleVideoPlay = () => {
    if (!videoRef.current) return;

    if (isVideoPlaying) {
      videoRef.current.pause();
      if (audioRef.current) audioRef.current.pause();
      setIsVideoPlaying(false);
    } else {
      // STRICT AUDIO SEPARATION: Stop speech narration immediately before playing video
      if (isSpeaking || isSpeechPaused) {
        handleStopNarration();
      }

      videoRef.current.play().then(() => {
        setIsVideoPlaying(true);
        if (audioRef.current) {
          audioRef.current.currentTime = videoRef.current ? videoRef.current.currentTime : 0;
          audioRef.current.volume = isMuted ? 0 : videoVolume * 0.65;
          audioRef.current.play().catch(() => {
            // Autoplay policies might restrict background audio
          });
        }
      }).catch(err => {
        console.warn('Video playback was prevented:', err);
      });
    }
  };

  const handleVideoReplay = () => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = 0;
    if (audioRef.current) audioRef.current.currentTime = 0;
    
    if (isSpeaking || isSpeechPaused) {
      handleStopNarration();
    }

    videoRef.current.play().then(() => {
      setIsVideoPlaying(true);
      if (audioRef.current) {
        audioRef.current.volume = isMuted ? 0 : videoVolume * 0.65;
        audioRef.current.play().catch(() => {});
      }
    }).catch(err => {
      console.warn('Replay failed:', err);
    });
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
    if (audioRef.current) audioRef.current.muted = next;
  };

  const handleVolumeChange = (newVol: number) => {
    setVideoVolume(newVol);
    const muted = newVol === 0;
    setIsMuted(muted);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
      videoRef.current.muted = muted;
    }
    if (audioRef.current) {
      audioRef.current.volume = newVol * 0.65;
      audioRef.current.muted = muted;
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setVideoCurrentTime(videoRef.current.currentTime);
      if (videoRef.current.duration && !isNaN(videoRef.current.duration)) {
        setVideoDuration(videoRef.current.duration);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setVideoCurrentTime(time);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = time;
    }
  };

  const handleFullscreen = () => {
    if (!videoContainerRef.current) return;
    if (!document.fullscreenElement) {
      videoContainerRef.current.requestFullscreen().catch(err => {
        console.warn('Error enabling fullscreen:', err);
      });
    } else {
      document.exitFullscreen().catch(err => {
        console.warn('Error exiting fullscreen:', err);
      });
    }
  };

  const formatVideoTime = (seconds: number) => {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Trip selection switcher
  const handleSelectTrip = async (trip: Trip) => {
    if (trip.id === selectedTrip?.id) return;
    handleStopNarration();
    setSelectedTrip(trip);
    try {
      const storyRes = await apiClient.get<TravelStory>(`/trips/${trip.id}/stories`);
      setStory(storyRes.data);
      setCurrentSlideIndex(0);
    } catch (err) {
      console.warn('Failed to load story on trip switch:', err);
    }
    navigate(`/stories/${trip.id}`);
  };

  const nextSlide = () => {
    if (story) {
      setCurrentSlideIndex((prev) => (prev + 1) % story.slides.length);
    }
  };

  const prevSlide = () => {
    if (story) {
      setCurrentSlideIndex((prev) => (prev - 1 + story.slides.length) % story.slides.length);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-beige-100 flex flex-col items-center justify-center p-4 text-center">
        <Compass className="w-12 h-12 text-sage-600 animate-spin mb-3" />
        <h2 className="text-xl font-bold text-charcoal">Curating Your Travel Story...</h2>
      </div>
    );
  }

  if (!story || story.slides.length === 0) {
    return (
      <div className="min-h-screen bg-beige-100 flex flex-col items-center justify-center p-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-white border border-beige-300 flex items-center justify-center mx-auto mb-4 text-sage-600 shadow-sm">
          <BookOpen className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-charcoal">No Travel Story Available</h2>
        <p className="text-sm text-charcoal-muted mt-1 mb-5">Create a trip with an itinerary to unlock visual storytelling.</p>
        <Link to="/plan" className="px-5 py-2.5 rounded-xl bg-sage hover:bg-sage-600 text-white text-xs font-semibold shadow-sm transition-colors">
          Plan a Trip
        </Link>
      </div>
    );
  }

  const currentSlide: StorySlide = story.slides[currentSlideIndex];

  return (
    <div className="relative min-h-screen text-charcoal py-8 px-4 sm:px-6 lg:px-8 overflow-hidden">
      {/* Travel Background (25-40% Visibility) */}
      <TravelBackground imageUrl="/images/travel/travel-story-bg.jpg" opacity={0.34} overlayOpacity={0.50} />

      <div className="relative z-10 max-w-4xl mx-auto space-y-6">
        
        {/* Header Bar & Trip Switcher */}
        <div className="bg-white border border-beige-300 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-sage-700 uppercase tracking-wider">
                <Sparkles className="w-4 h-4" />
                <span>Visual Travel Story</span>
              </div>
              <h1 className="text-2xl font-black text-charcoal mt-0.5">
                {selectedTrip?.destination} Chronicles
              </h1>
            </div>

            {/* Audio Narration Toggle Buttons */}
            <div className="flex items-center flex-wrap gap-2">
              <button
                onClick={handleToggleNarration}
                className={`py-2.5 px-4 rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-all ${
                  isSpeaking && !isSpeechPaused
                    ? 'bg-amber-600 text-white hover:bg-amber-700 animate-pulse' 
                    : isSpeechPaused
                    ? 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
                    : 'bg-sage hover:bg-sage-600 text-white'
                }`}
              >
                {isSpeaking && !isSpeechPaused ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pause Narration</span>
                  </>
                ) : isSpeechPaused ? (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Resume Narration</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Listen to Your Travel Story</span>
                  </>
                )}
              </button>

              {(isSpeaking || isSpeechPaused) && (
                <button
                  onClick={handleStopNarration}
                  className="p-2.5 rounded-xl bg-beige-200 hover:bg-beige-300 text-charcoal text-xs font-bold transition-colors"
                  title="Stop Narration"
                  aria-label="Stop narration"
                >
                  <Square className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Sub-header: Trip Selector & Voice Quality Pill */}
          <div className="pt-2 border-t border-beige-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            {/* Trip Switcher */}
            {trips.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-charcoal-muted font-medium">Selected Trip:</span>
                <select
                  value={selectedTrip?.id}
                  onChange={(e) => {
                    const found = trips.find(t => t.id === e.target.value);
                    if (found) handleSelectTrip(found);
                  }}
                  className="bg-beige-50 border border-beige-300 text-charcoal font-semibold rounded-lg px-2.5 py-1 text-xs focus:ring-1 focus:ring-sage focus:outline-none"
                >
                  {trips.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.destination} ({t.duration_days} Days)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Female Voice Quality Pill */}
            <div className="flex items-center gap-1.5 text-[11px] text-charcoal-muted bg-beige-50 px-2.5 py-1 rounded-lg border border-beige-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              <span>Voice:</span>
              <span className="font-semibold text-charcoal">
                {selectedVoice 
                  ? (selectedVoice.lang.includes('IN') || selectedVoice.name.toLowerCase().includes('in')
                      ? 'Indian English (Female)' 
                      : `${selectedVoice.name.replace(/Microsoft|Google/gi, '').trim()} (Female)`)
                  : 'Natural Female Voice'}
              </span>
              <span className="text-stone-400">• 0.88x Calm Storyteller</span>
            </div>
          </div>
        </div>

        {/* 1. Dedicated Destination Video Section (~30 seconds with Background Score) */}
        <div className="bg-white border border-beige-300 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Film className="w-4 h-4 text-sage-600" />
              <h2 className="text-base sm:text-lg font-black text-charcoal">
                {media.title}
              </h2>
            </div>

            {/* Authenticity / Fallback Badge */}
            <div>
              {media.isSpecific ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Destination Highlight • {media.destinationName}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                  <span>General Travel Highlight • {selectedTrip?.destination}</span>
                </span>
              )}
            </div>
          </div>

          <p className="text-xs text-charcoal-muted">
            {media.description}
          </p>

          {/* Video Container */}
          <div 
            ref={videoContainerRef} 
            className="relative rounded-2xl overflow-hidden bg-black shadow-md aspect-video max-h-[420px] w-full flex items-center justify-center group"
          >
            {videoError ? (
              <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center text-white bg-charcoal">
                <img 
                  src={media.posterUrl} 
                  alt={media.title} 
                  className="absolute inset-0 w-full h-full object-cover opacity-30" 
                />
                <AlertCircle className="w-10 h-10 text-amber-400 mb-2 relative z-10" />
                <h3 className="text-sm font-bold relative z-10">Video Preview Unavailable</h3>
                <p className="text-xs text-stone-300 max-w-sm mt-1 relative z-10">
                  Falling back gracefully to the photographic slideshow below.
                </p>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  src={media.videoUrl}
                  poster={media.posterUrl}
                  playsInline
                  preload="metadata"
                  onTimeUpdate={handleTimeUpdate}
                  onWaiting={() => setIsVideoLoading(true)}
                  onPlaying={() => {
                    setIsVideoLoading(false);
                    setIsVideoPlaying(true);
                  }}
                  onPause={() => {
                    setIsVideoPlaying(false);
                    if (audioRef.current && !audioRef.current.paused) {
                      audioRef.current.pause();
                    }
                  }}
                  onEnded={() => {
                    setIsVideoPlaying(false);
                    if (audioRef.current) audioRef.current.pause();
                  }}
                  onError={() => {
                    setVideoError(true);
                    setIsVideoLoading(false);
                  }}
                  className="w-full h-full object-cover cursor-pointer"
                  onClick={handleToggleVideoPlay}
                />

                {/* Separate Ambient Background Music Element */}
                <audio
                  ref={audioRef}
                  src={media.audioUrl}
                  preload="auto"
                  loop
                />

                {/* Buffering Loading Indicator */}
                {isVideoLoading && (
                  <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-white pointer-events-none">
                    <Compass className="w-8 h-8 text-sage-300 animate-spin mb-2" />
                    <span className="text-xs font-medium">Buffering footage...</span>
                  </div>
                )}

                {/* Big Center Play Button Overlay when Paused */}
                {!isVideoPlaying && !isVideoLoading && (
                  <button
                    onClick={handleToggleVideoPlay}
                    className="absolute inset-0 w-full h-full flex items-center justify-center bg-black/35 hover:bg-black/25 transition-colors group/overlay"
                    aria-label="Play video"
                  >
                    <div className="w-16 h-16 rounded-full bg-sage/90 hover:bg-sage text-white flex items-center justify-center shadow-xl transform transition-transform group-hover/overlay:scale-110">
                      <Play className="w-7 h-7 ml-1 fill-white" />
                    </div>
                  </button>
                )}

                {/* Bottom Custom Video Controls Overlay */}
                <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent transition-opacity opacity-100 sm:opacity-90 sm:hover:opacity-100 space-y-2">
                  {/* Scrubber Range */}
                  <input
                    type="range"
                    min="0"
                    max={videoDuration || 30}
                    step="0.1"
                    value={videoCurrentTime}
                    onChange={handleSeek}
                    className="w-full h-1.5 bg-white/30 rounded-lg appearance-none cursor-pointer accent-sage transition-all hover:h-2"
                    aria-label="Video scrubber"
                  />

                  <div className="flex items-center justify-between text-white text-xs">
                    <div className="flex items-center gap-3">
                      {/* Play / Pause */}
                      <button
                        onClick={handleToggleVideoPlay}
                        className="p-1 rounded hover:bg-white/20 transition-colors"
                        title={isVideoPlaying ? 'Pause' : 'Play'}
                        aria-label={isVideoPlaying ? 'Pause' : 'Play'}
                      >
                        {isVideoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
                      </button>

                      {/* Replay */}
                      <button
                        onClick={handleVideoReplay}
                        className="p-1 rounded hover:bg-white/20 transition-colors"
                        title="Replay from start"
                        aria-label="Replay"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>

                      {/* Time display */}
                      <span className="font-mono text-[11px] text-white/90">
                        {formatVideoTime(videoCurrentTime)} / {formatVideoTime(videoDuration)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Mute/Unmute & Volume Slider */}
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={handleToggleMute}
                          className="p-1 rounded hover:bg-white/20 transition-colors"
                          title={isMuted ? 'Unmute' : 'Mute'}
                          aria-label={isMuted ? 'Unmute' : 'Mute'}
                        >
                          {isMuted ? <VolumeX className="w-4 h-4 text-amber-300" /> : <Volume2 className="w-4 h-4" />}
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={isMuted ? 0 : videoVolume}
                          onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                          className="w-16 sm:w-20 h-1 bg-white/30 rounded appearance-none cursor-pointer accent-sage"
                          aria-label="Video volume"
                        />
                      </div>

                      {/* Fullscreen */}
                      <button
                        onClick={handleFullscreen}
                        className="p-1 rounded hover:bg-white/20 transition-colors"
                        title="Fullscreen"
                        aria-label="Fullscreen"
                      >
                        <Maximize className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* License & Separation Notice */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-charcoal-muted pt-1">
            <span>
              {media.attribution ? `Footage attribution: ${media.attribution}` : 'Royalty-free travel media.'}
            </span>
            <span className="text-sage-700 italic">
              * Video soundtrack and spoken itinerary narration operate independently without overlapping audio.
            </span>
          </div>
        </div>

        {/* 2. Cinematic Day-Wise Slideshow Viewer */}
        <div className="relative rounded-3xl overflow-hidden bg-white border border-beige-300 shadow-lg">
          
          {/* Main Visual Image */}
          <div className="relative h-[380px] sm:h-[480px] w-full overflow-hidden">
            <ImageWithFallback
              src={destinationImage}
              fallbackSrc={UNIVERSAL_TRAVEL_FALLBACK.imageUrl}
              fallbackGradient={destinationTheme.fallbackGradient}
              alt={`${selectedTrip?.destination || 'Destination'} Travel Story - Day ${currentSlide.day_number}`}
              className="w-full h-full object-cover transition-all duration-700"
              loading="eager"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-charcoal/90 via-charcoal/40 to-transparent" />
            
            {/* Slide Details Overlay */}
            <div className="absolute bottom-6 left-6 right-6 space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-sage text-white text-[11px] font-extrabold uppercase tracking-wider shadow-sm">
                  Day {currentSlide.day_number}
                </span>
                <span className="text-xs text-white/90 font-semibold flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-sage-300" />
                  <span>{currentSlide.location}</span>
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white drop-shadow-md">
                {currentSlide.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-100 max-w-2xl leading-relaxed drop-shadow">
                {currentSlide.caption}
              </p>

              {currentSlide.highlights && currentSlide.highlights.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {currentSlide.highlights.map((h, idx) => (
                    <span key={idx} className="px-2 py-0.5 rounded-md bg-charcoal/70 backdrop-blur-md border border-white/20 text-[10px] text-white">
                      • {h}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Navigation Arrows */}
            <button
              onClick={prevSlide}
              className="absolute left-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-charcoal/60 hover:bg-charcoal/80 border border-white/20 text-white backdrop-blur-md transition-colors"
              aria-label="Previous slide"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={nextSlide}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-charcoal/60 hover:bg-charcoal/80 border border-white/20 text-white backdrop-blur-md transition-colors"
              aria-label="Next slide"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Slide Controls & Progress Bar */}
          <div className="p-4 bg-beige-50 border-t border-beige-200 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsPlayingSlideshow(!isPlayingSlideshow)}
                className="p-2 rounded-xl bg-white hover:bg-beige-100 border border-beige-300 text-charcoal text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
              >
                {isPlayingSlideshow ? <Pause className="w-4 h-4 text-sage-700" /> : <Play className="w-4 h-4 text-sage-700" />}
                <span>{isPlayingSlideshow ? 'Pause Slideshow' : 'Auto Play'}</span>
              </button>

              <span className="text-xs text-charcoal-muted">
                Slide {currentSlideIndex + 1} of {story.slides.length}
              </span>
            </div>

            {/* Progress Dots */}
            <div className="flex items-center gap-1.5">
              {story.slides.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentSlideIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === currentSlideIndex 
                      ? 'w-6 bg-sage' 
                      : 'w-2 bg-beige-300 hover:bg-beige-400'
                  }`}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
            </div>
          </div>

        </div>

        {/* 3. Itinerary Narration Text Card */}
        <div className="bg-white border border-beige-300 rounded-3xl p-6 space-y-3 shadow-sm">
          <h3 className="text-xs font-bold uppercase tracking-wider text-charcoal-muted flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sage-600" />
            <span>Itinerary Narration Script</span>
          </h3>
          <p className="text-xs text-charcoal leading-relaxed italic bg-beige-50 p-4 rounded-2xl border border-beige-200">
            "{story.narration_text}"
          </p>
        </div>

      </div>
    </div>
  );
};
