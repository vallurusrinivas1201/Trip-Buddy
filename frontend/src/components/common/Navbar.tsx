import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { 
  Compass, Calendar, MessageSquare, BookOpen, 
  Settings, LogOut, Menu, X, PlusCircle 
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const navLinks = [
    { name: 'Dashboard', path: '/dashboard', icon: Compass },
    { name: 'Plan Trip', path: '/plan', icon: PlusCircle },
    { name: 'My Trips', path: '/trips', icon: Calendar },
    { name: 'Trip Companion', path: '/companion', icon: MessageSquare },
    { name: 'Travel Story', path: '/stories', icon: BookOpen },
    { name: 'Preferences', path: '/preferences', icon: Settings },
  ];

  const isActive = (path: string) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard';
    }
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  return (
    <nav className="sticky top-0 z-50 backdrop-blur-xl bg-beige-50/95 border-b border-[#E5DED2] shadow-[0_1px_3px_rgba(41,40,36,0.05)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Brand Name */}
          <Link 
            to="/dashboard" 
            className="flex items-center gap-2.5 group rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78866B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
          >
            <div className="w-10 h-10 rounded-xl bg-sage hover:bg-sage-hover text-white flex items-center justify-center shadow-md shadow-sage/20 group-hover:scale-105 transition-transform duration-150">
              <Compass className="w-6 h-6 animate-pulse" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-lg text-charcoal tracking-tight flex items-center gap-1">
                Trip Buddy <span className="text-sage">✈️</span>
              </span>
              <span className="text-[10px] text-charcoal/70 tracking-wider uppercase font-bold">
                AI Travel Companion
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden md:flex items-center gap-1 lg:gap-1.5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78866B] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F6] ${
                    active 
                      ? 'bg-[#E5E9DF] text-[#43513C] border border-[#AAB69D] font-bold shadow-xs'
                      : 'text-[#292824] font-semibold border border-transparent hover:bg-[#EAEFE6] hover:text-[#292824]'
                  }`}
                >
                  <Icon 
                    className={`w-[19px] h-[19px] shrink-0 transition-colors duration-150 ${
                      active ? 'text-[#43513C]' : 'text-charcoal/80'
                    }`} 
                  />
                  <span>{link.name}</span>
                </Link>
              );
            })}
          </div>

          {/* User Menu / Profile */}
          <div className="hidden md:flex items-center gap-3">
            <div className="relative">
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2.5 p-1.5 pr-3 rounded-full bg-white border border-[#E5DED2] hover:border-[#AAB69D] transition-colors duration-150 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78866B] focus-visible:ring-offset-1"
                aria-expanded={userDropdownOpen}
                aria-label="User profile menu"
              >
                <div className="w-8 h-8 rounded-full bg-sage flex items-center justify-center text-white text-xs font-bold uppercase shadow-xs">
                  {profile?.full_name ? profile.full_name[0] : (user?.email ? user.email[0] : 'U')}
                </div>
                <span className="text-xs font-semibold text-[#292824] max-w-[120px] truncate">
                  {profile?.full_name || user?.email?.split('@')[0] || 'Traveler'}
                </span>
              </button>

              {userDropdownOpen && (
                <div 
                  className="absolute right-0 mt-2 w-52 rounded-2xl bg-white border border-[#E5DED2] shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                  onMouseLeave={() => setUserDropdownOpen(false)}
                >
                  <div className="px-4 py-2 border-b border-[#E5DED2]">
                    <p className="text-xs font-bold text-[#292824] truncate">{profile?.full_name || 'Traveler'}</p>
                    <p className="text-[11px] text-charcoal-muted truncate">{user?.email}</p>
                  </div>
                  <Link
                    to="/preferences"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#292824] hover:bg-[#EAEFE6] transition-colors duration-150"
                  >
                    <Settings className="w-4 h-4 text-sage" />
                    <span>Traveler Preferences</span>
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors duration-150"
                  >
                    <LogOut className="w-4 h-4 text-rose-500" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl text-[#292824] hover:bg-[#EAEFE6] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78866B]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[#E5DED2] bg-beige-50/98 backdrop-blur-2xl px-4 pt-2 pb-4 space-y-1 shadow-lg">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.path);
            return (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#78866B] ${
                  active 
                    ? 'bg-[#E5E9DF] text-[#43513C] border border-[#AAB69D] font-bold' 
                    : 'text-[#292824] font-semibold border border-transparent hover:bg-[#EAEFE6] hover:text-[#292824]'
                }`}
              >
                <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#43513C]' : 'text-charcoal/80'}`} />
                <span>{link.name}</span>
              </Link>
            );
          })}
          <div className="pt-3 border-t border-[#E5DED2] mt-2">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors duration-150"
            >
              <LogOut className="w-5 h-5 text-rose-500" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </nav>
  );
};
