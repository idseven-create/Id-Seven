import { useState } from 'react';
import { motion } from 'motion/react';
import { Search, MapPin, Video, Calendar, Star, Users, ArrowRight, ChevronRight, Stethoscope } from 'lucide-react';
import { Specialty, FirebaseUser } from '../types';
import { CITIES } from '../constants';

interface HeroSectionProps {
  onSearch: (specialty: string, location: string) => void;
  onSpecialtySelect: (specialty: Specialty) => void;
  specialties: Specialty[];
  user: any;
  onLoginClick: () => void;
  onNavigate: (view: string) => void;
}

const QUICK_SPECIALTIES = [
  'Clínico Geral', 'Cardiologista', 'Dermatologista', 'Ginecologista', 'Psiquiatra', 'Ortopedista'
];

export function HeroSection({ onSearch, onSpecialtySelect, specialties, user, onLoginClick, onNavigate }: HeroSectionProps) {
  const [specialty, setSpecialty] = useState('');
  const [location, setLocation] = useState('');
  const [consultationType, setConsultationType] = useState<'presencial' | 'telemedicina'>('presencial');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(specialty, location);
  };

  return (
    <div className="relative bg-gradient-to-br from-[#007e65] via-[#006354] to-[#004d40] overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-10 left-10 w-72 h-72 bg-white rounded-full blur-3xl" />
        <div className="absolute bottom-10 right-10 w-96 h-96 bg-teal-300 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 pb-28">
        {/* Hero Content */}
        <div className="text-center mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 text-white px-4 py-2 rounded-full text-sm font-medium mb-6">
              <Star size={14} className="text-yellow-300" />
              A plataforma de saúde #1 do Brasil
            </div>
            <h1 className="text-4xl md:text-6xl font-extrabold text-white mb-4 leading-tight">
              Cuide da sua saúde<br />
              <span className="text-yellow-300">com quem é especialista</span>
            </h1>
            <p className="text-white/90 text-lg md:text-xl mb-8 max-w-2xl mx-auto">
              Encontre médicos, agende consultas e cuide da sua saúde — tudo online, rápido e seguro.
            </p>
          </motion.div>
        </div>

        {/* Search Box */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="max-w-4xl mx-auto"
        >
          {/* Toggle Presencial / Telemedicina */}
          <div className="flex justify-center mb-4">
            <div className="bg-white/10 backdrop-blur-sm rounded-full p-1 flex gap-1">
              <button
                onClick={() => setConsultationType('presencial')}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                  consultationType === 'presencial'
                    ? 'bg-white text-[#007e65] shadow-md'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-1.5"><Stethoscope size={14} /> Presencial</span>
              </button>
              <button
                onClick={() => setConsultationType('telemedicina')}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                  consultationType === 'telemedicina'
                    ? 'bg-white text-[#007e65] shadow-md'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-1.5"><Video size={14} /> Telemedicina</span>
              </button>
            </div>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-2xl p-3 flex flex-col md:flex-row gap-3">
            <div className="flex-1 flex items-center gap-3 px-3 border-b md:border-b-0 md:border-r border-gray-200 pb-3 md:pb-0">
              <Search size={20} className="text-[#007e65] flex-shrink-0" />
              <div className="flex-1">
                <label className="text-xs font-semibold text-gray-500 block">Especialidade ou médico</label>
                <input
                  type="text"
                  value={specialty}
                  onChange={e => setSpecialty(e.target.value)}
                  placeholder="Ex: Cardiologista, Dr. Silva..."
                  className="w-full text-gray-900 placeholder-gray-400 outline-none text-sm font-medium"
                  list="specialty-suggestions"
                />
                <datalist id="specialty-suggestions">
                  {specialties.map(s => <option key={s.id} value={s.name} />)}
                </datalist>
              </div>
            </div>

            {consultationType === 'presencial' && (
              <div className="flex-1 flex items-center gap-3 px-3 border-b md:border-b-0 md:border-r border-gray-200 pb-3 md:pb-0">
                <MapPin size={20} className="text-[#007e65] flex-shrink-0" />
                <div className="flex-1">
                  <label className="text-xs font-semibold text-gray-500 block">Localização</label>
                  <input
                    type="text"
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    placeholder="Cidade ou bairro..."
                    className="w-full text-gray-900 placeholder-gray-400 outline-none text-sm font-medium"
                    list="city-suggestions"
                  />
                  <datalist id="city-suggestions">
                    {CITIES.map(c => <option key={c} value={c} />)}
                  </datalist>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="px-8 py-3 bg-[#007e65] text-white rounded-xl font-bold text-base hover:bg-[#006354] transition-colors flex items-center justify-center gap-2 flex-shrink-0"
            >
              <Search size={18} />
              Buscar
            </button>
          </form>

          {/* Quick Specialties */}
          <div className="flex flex-wrap gap-2 justify-center mt-4">
            <span className="text-white/70 text-sm py-1">Popular:</span>
            {QUICK_SPECIALTIES.map(name => (
              <button
                key={name}
                onClick={() => { setSpecialty(name); onSearch(name, location); }}
                className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white text-sm rounded-full transition-colors border border-white/20"
              >
                {name}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Quick Stats */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="flex flex-wrap justify-center gap-6 mt-12 text-white"
        >
          {[
            { icon: Users, text: '2M+ pacientes' },
            { icon: Stethoscope, text: '50K+ médicos' },
            { icon: Star, text: 'Avaliação 4.8★' },
            { icon: Calendar, text: 'Agendamento 24h' },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2 text-sm font-medium">
              <item.icon size={16} className="text-yellow-300" />
              {item.text}
            </div>
          ))}
        </motion.div>
      </div>

      {/* Wave divider */}
      <div className="absolute bottom-0 left-0 right-0">
        <svg viewBox="0 0 1440 60" xmlns="http://www.w3.org/2000/svg" className="w-full">
          <path d="M0,60 C360,0 1080,0 1440,60 L1440,60 L0,60 Z" fill="white" />
        </svg>
      </div>
    </div>
  );
}
