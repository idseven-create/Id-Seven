import { Search, MapPin, Menu, User, Calendar, Activity, LogOut, Loader2, Bell, Microscope, Heart, ChevronDown, CheckCircle, Video, Building2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { cn } from '../lib/utils';
import { auth, googleProvider, signInWithPopup, signOut, FirebaseUser } from '../firebase';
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
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <nav className="sticky top-0 z-50 w-full bg-[#007e65] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => onNavigate?.('home')}>
            <div className="flex items-center gap-2">
              <Activity size={28} className="text-white" />
              <span className="text-2xl font-bold tracking-tight">
                {branding?.name || 'IDMedic'}
              </span>
            </div>
          </div>
          
          <div className="hidden lg:flex items-center gap-6">
            <button 
              onClick={() => onLegalClick?.('privacy')}
              className="text-sm font-medium hover:text-white/80 transition-colors"
            >
              Segurança de dados
            </button>
            <button 
              onClick={() => onAIConsultantClick?.()}
              className="text-sm font-medium hover:text-white/80 transition-colors"
            >
              Pergunte ao especialista
            </button>
            
            {user ? (
              <>
                <button 
                  onClick={() => onNavigate?.('exams')}
                  className="text-sm font-medium hover:text-white/80 transition-colors"
                >
                  Exames
                </button>
                <button 
                  onClick={() => onNavigate?.('health')}
                  className="text-sm font-medium hover:text-white/80 transition-colors"
                >
                  Minha Saúde
                </button>
              </>
            ) : (
              <button 
                onClick={onLoginClick}
                className="text-sm font-medium hover:text-white/80 transition-colors"
              >
                Criar perfil gratuito
              </button>
            )}
            
            {user ? (
              <div className="flex items-center gap-4">
                <NotificationCenter userId={user.uid} />
                <div className="flex items-center gap-2">
                  <img 
                    src={user.photoURL || ''} 
                    alt={user.displayName || ''} 
                    className="w-8 h-8 rounded-full border border-white/20"
                  />
                  <span className="text-sm font-medium">{user.displayName?.split(' ')[0]}</span>
                </div>
                <button 
                  onClick={handleLogout}
                  className="p-2 hover:bg-white/10 rounded-lg transition-all"
                  title="Sair"
                >
                  <LogOut size={20} />
                </button>
              </div>
            ) : (
              <button 
                onClick={onLoginClick}
                className="text-sm font-medium hover:text-white/80 transition-colors"
              >
                Entrar
              </button>
            )}

            <button 
              onClick={() => onNavigate?.('pro')}
              className="flex items-center gap-2 px-4 py-2 bg-white text-[#007e65] text-sm font-bold rounded-full hover:bg-white/90 transition-colors"
            >
              Você atua na área da saúde? <ChevronDown size={16} />
            </button>
          </div>

          <button 
            className="lg:hidden p-2 text-white"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            <Menu size={24} />
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <motion.div 
        initial={false}
        animate={{ height: isMobileMenuOpen ? 'auto' : 0, opacity: isMobileMenuOpen ? 1 : 0 }}
        className="lg:hidden overflow-hidden bg-[#006b56]"
      >
        <div className="px-4 py-6 space-y-4">
          <button 
            onClick={() => { onLegalClick?.('privacy'); setIsMobileMenuOpen(false); }}
            className="block w-full text-left px-4 py-2 text-base font-medium hover:bg-white/10 rounded-xl transition-all"
          >
            Segurança de dados
          </button>
          <button 
            onClick={() => { onAIConsultantClick?.(); setIsMobileMenuOpen(false); }}
            className="block w-full text-left px-4 py-2 text-base font-medium hover:bg-white/10 rounded-xl transition-all"
          >
            Pergunte ao especialista
          </button>
          
          {user ? (
            <>
              <button 
                onClick={() => { onNavigate?.('exams'); setIsMobileMenuOpen(false); }}
                className="block w-full text-left px-4 py-2 text-base font-medium hover:bg-white/10 rounded-xl transition-all"
              >
                Exames
              </button>
              <button 
                onClick={() => { onNavigate?.('health'); setIsMobileMenuOpen(false); }}
                className="block w-full text-left px-4 py-2 text-base font-medium hover:bg-white/10 rounded-xl transition-all"
              >
                Minha Saúde
              </button>
            </>
          ) : (
            <button 
              onClick={() => { onLoginClick?.(); setIsMobileMenuOpen(false); }}
              className="block w-full text-left px-4 py-2 text-base font-medium hover:bg-white/10 rounded-xl transition-all"
            >
              Criar perfil gratuito
            </button>
          )}
          
          <button 
            onClick={() => { onNavigate?.('pro'); setIsMobileMenuOpen(false); }}
            className="block w-full text-left px-4 py-2 text-base font-bold bg-white text-[#007e65] rounded-xl transition-all"
          >
            Você atua na área da saúde?
          </button>
        </div>
      </motion.div>
    </nav>
  );
}

export function Hero({ onSearch, user, onNavigate }: { onSearch: (specialty: string, location: string) => void, user: FirebaseUser | null, onNavigate?: (view: string) => void }) {
  const [specialty, setSpecialty] = useState('');
  const [location, setLocation] = useState('');
  const [searchType, setSearchType] = useState<'local' | 'tele'>('local');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(specialty, location);
  };

  return (
    <section className="bg-[#007e65] pt-12 pb-24 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="flex flex-col items-center justify-center text-center">
          <div className="max-w-3xl text-white">
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 leading-tight"
            >
              Agende agora sua consulta
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-lg md:text-xl opacity-90 mb-12"
            >
              Mais de 950 mil especialistas de saúde estão prontos para te ajudar
            </motion.p>

            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className="bg-white/95 backdrop-blur-sm p-2 rounded-3xl shadow-2xl mx-auto"
            >
              <div className="flex gap-2 p-1 mb-2">
                <button 
                  onClick={() => setSearchType('local')}
                  className={cn(
                    "flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold transition-all",
                    searchType === 'local' ? "bg-[#f5f2ed] text-[#007e65]" : "text-gray-500 hover:bg-gray-50"
                  )}
                >
                  <Building2 size={18} /> No local
                </button>
                <button 
                  onClick={() => setSearchType('tele')}
                  className={cn(
                    "flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold transition-all",
                    searchType === 'tele' ? "bg-[#f5f2ed] text-[#007e65]" : "text-gray-500 hover:bg-gray-50"
                  )}
                >
                  <Video size={18} /> Teleconsulta
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-2">
                <div className="flex-1 flex items-center px-4 py-3 bg-white border border-gray-200 rounded-2xl">
                  <input 
                    type="text" 
                    placeholder="especialidade, doença ou nome"
                    className="w-full bg-transparent border-none focus:ring-0 text-gray-900 placeholder:text-gray-400 text-sm"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                  />
                  <ChevronDown size={18} className="text-gray-400" />
                </div>
                <div className="flex-1 flex items-center px-4 py-3 bg-white border border-gray-200 rounded-2xl">
                  <input 
                    type="text" 
                    placeholder="cidade ou região"
                    className="w-full bg-transparent border-none focus:ring-0 text-gray-900 placeholder:text-gray-400 text-sm"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                  <ChevronDown size={18} className="text-gray-400" />
                </div>
                <button 
                  type="submit"
                  className="bg-[#007e65] text-white px-8 py-4 rounded-2xl font-bold hover:bg-[#006b56] transition-all flex items-center justify-center gap-2"
                >
                  <Search size={20} /> Pesquisar
                </button>
              </form>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Decorative background elements */}
      <div className="absolute top-0 right-0 w-1/3 h-full bg-white/5 -skew-x-12 translate-x-1/2" />
    </section>
  );
}

import * as Icons from 'lucide-react';

