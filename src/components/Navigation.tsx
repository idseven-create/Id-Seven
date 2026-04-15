import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, MapPin, Activity, LogOut, User as UserIcon, Calendar, Bell, Menu, X, Video, Building2, Stethoscope, ChevronDown, Heart, Star, Home, FileText } from 'lucide-react';
import { cn } from '../lib/utils';
import { auth, signOut, FirebaseUser } from '../firebase';
import { NotificationCenter } from './NotificationCenter';
import { ClinicConfig } from '../types';

interface NavbarProps {
  onSearch: (specialty: string, location: string) => void;
  user: FirebaseUser | null;
  onNavigate?: (view: string) => void;
  branding?: ClinicConfig | null;
  onLoginClick?: () => void;
  onLegalClick?: (type: 'terms' | 'privacy') => void;
  onAIConsultantClick?: () => void;
}

export function Navbar({ onSearch, user, onNavigate, branding, onLoginClick, onLegalClick, onAIConsultantClick }: NavbarProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <nav className="sticky top-0 z-50 w-full bg-[#007e65] text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div
            className="flex items-center gap-2 cursor-pointer flex-shrink-0"
            onClick={() => onNavigate?.('home')}
          >
            <Activity size={28} className="text-white" />
            <span className="text-xl font-bold tracking-tight">
              {branding?.name || 'IDMedic'}
            </span>
          </div>

          {/* Desktop Nav Links */}
          <div className="hidden lg:flex items-center gap-6">
            <button onClick={() => onNavigate?.('search')} className="text-sm font-medium hover:text-white/80 transition-colors flex items-center gap-1">
              <Stethoscope size={15} /> Médicos
            </button>
            <button onClick={() => onNavigate?.('search')} className="text-sm font-medium hover:text-white/80 transition-colors flex items-center gap-1">
              <Building2 size={15} /> Clínicas
            </button>
            <button onClick={() => onNavigate?.('search')} className="text-sm font-medium hover:text-white/80 transition-colors flex items-center gap-1">
              <Video size={15} /> Telemedicina
            </button>
            <button onClick={() => onNavigate?.('pricing')} className="text-sm font-medium hover:text-white/80 transition-colors flex items-center gap-1">
              <Star size={15} /> Planos
            </button>
            {onAIConsultantClick && (
              <button onClick={onAIConsultantClick} className="text-sm font-medium hover:text-white/80 transition-colors flex items-center gap-1">
                <Heart size={15} /> IA Médica
              </button>
            )}
          </div>

          {/* Auth Actions */}
          <div className="hidden lg:flex items-center gap-3">
            {user ? (
              <>
                {user && <NotificationCenter userId={user.uid} />}
                <button onClick={() => onNavigate?.('health')} className="flex items-center gap-2 text-sm font-medium hover:text-white/80 transition-colors">
                  <Calendar size={16} /> Minhas consultas
                </button>
                <div className="flex items-center gap-2 bg-white/10 rounded-full px-3 py-1.5">
                  <img
                    src={user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'U')}&background=007e65&color=fff`}
                    alt={user.displayName || ''}
                    className="w-7 h-7 rounded-full object-cover"
                  />
                  <span className="text-sm font-medium">{user.displayName?.split(' ')[0]}</span>
                </div>
                <button onClick={handleLogout} className="p-2 hover:bg-white/10 rounded-full transition-all" title="Sair">
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={onLoginClick}
                  className="text-sm font-medium hover:text-white/80 transition-colors"
                >
                  Entrar
                </button>
                <button
                  onClick={onLoginClick}
                  className="px-4 py-2 bg-white text-[#007e65] rounded-full text-sm font-semibold hover:bg-gray-100 transition-colors"
                >
                  Criar conta grátis
                </button>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            className="lg:hidden p-2 rounded-lg hover:bg-white/10 transition-colors"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="lg:hidden bg-[#006354] overflow-hidden"
          >
            <div className="px-4 py-4 space-y-3">
              <button onClick={() => { onNavigate?.('search'); setIsMobileMenuOpen(false); }} className="w-full text-left text-sm font-medium py-2 hover:text-white/80 flex items-center gap-2">
                <Stethoscope size={16} /> Médicos e Especialistas
              </button>
              <button onClick={() => { onNavigate?.('search'); setIsMobileMenuOpen(false); }} className="w-full text-left text-sm font-medium py-2 hover:text-white/80 flex items-center gap-2">
                <Video size={16} /> Telemedicina
              </button>
              <button onClick={() => { onNavigate?.('pricing'); setIsMobileMenuOpen(false); }} className="w-full text-left text-sm font-medium py-2 hover:text-white/80 flex items-center gap-2">
                <Star size={16} /> Planos e Preços
              </button>
              {onAIConsultantClick && (
                <button onClick={() => { onAIConsultantClick(); setIsMobileMenuOpen(false); }} className="w-full text-left text-sm font-medium py-2 hover:text-white/80 flex items-center gap-2">
                  <Heart size={16} /> IA Médica
                </button>
              )}
              <div className="pt-3 border-t border-white/20">
                {user ? (
                  <>
                    <button onClick={() => { onNavigate?.('health'); setIsMobileMenuOpen(false); }} className="w-full text-left text-sm font-medium py-2 hover:text-white/80 flex items-center gap-2">
                      <Calendar size={16} /> Minhas Consultas
                    </button>
                    <button onClick={() => { handleLogout(); setIsMobileMenuOpen(false); }} className="w-full text-left text-sm font-medium py-2 text-red-300 flex items-center gap-2">
                      <LogOut size={16} /> Sair
                    </button>
                  </>
                ) : (
                  <button onClick={() => { onLoginClick?.(); setIsMobileMenuOpen(false); }} className="w-full px-4 py-2 bg-white text-[#007e65] rounded-full text-sm font-semibold">
                    Entrar / Criar conta
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

// Hero Section moved to HeroSection component
export function Hero({ onSearch }: { onSearch: (s: string, l: string) => void }) {
  return null;
}
