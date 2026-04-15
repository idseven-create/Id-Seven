import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, MapPin, Star, Filter, Video, Stethoscope, ChevronDown,
  ChevronUp, X, DollarSign, Calendar, Shield, Clock, CheckCircle,
  SortAsc, Map, List, AlertCircle, Loader2, ChevronRight
} from 'lucide-react';
import { Doctor, Specialty, SearchFilters } from '../types';
import { DoctorMap } from './DoctorMap';
import { cn } from '../lib/utils';

interface SearchPageProps {
  doctors: Doctor[];
  specialties: Specialty[];
  initialFilters: SearchFilters;
  onDoctorSelect: (doctor: Doctor) => void;
  onBookDoctor: (doctor: Doctor) => void;
  onFilterChange: (filters: SearchFilters) => void;
}

const INSURANCE_OPTIONS = [
  'Amil', 'Bradesco Saúde', 'SulAmérica', 'Unimed', 'Notre Dame Intermédica',
  'Porto Seguro Saúde', 'Hapvida', 'CASSI', 'Particular'
];

const SORT_OPTIONS = [
  { value: 'rating', label: 'Melhor Avaliação' },
  { value: 'price_asc', label: 'Menor Preço' },
  { value: 'price_desc', label: 'Maior Preço' },
  { value: 'reviews', label: 'Mais Avaliações' },
];

export function SearchPage({ doctors, specialties, initialFilters, onDoctorSelect, onBookDoctor, onFilterChange }: SearchPageProps) {
  const [filters, setFilters] = useState<SearchFilters>(initialFilters);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [showFilters, setShowFilters] = useState(false);
  const [searchInput, setSearchInput] = useState(initialFilters.specialty || '');

  useEffect(() => {
    setFilters(initialFilters);
    setSearchInput(initialFilters.specialty || '');
  }, [initialFilters]);

  const updateFilter = (key: keyof SearchFilters, value: any) => {
    const updated = { ...filters, [key]: value };
    setFilters(updated);
    onFilterChange(updated);
  };

  const clearFilters = () => {
    const cleared: SearchFilters = { specialty: '', location: '' };
    setFilters(cleared);
    setSearchInput('');
    onFilterChange(cleared);
  };

  const filteredDoctors = useMemo(() => {
    let result = [...doctors];

    if (filters.specialty) {
      result = result.filter(d =>
        d.specialtyName.toLowerCase().includes(filters.specialty.toLowerCase()) ||
        d.name.toLowerCase().includes(filters.specialty.toLowerCase()) ||
        d.subSpecialties?.some(s => s.toLowerCase().includes(filters.specialty.toLowerCase()))
      );
    }

    if (filters.location) {
      result = result.filter(d =>
        d.location.toLowerCase().includes(filters.location.toLowerCase())
      );
    }

    if (filters.consultationType && filters.consultationType !== 'all') {
      if (filters.consultationType === 'telemedicina') {
        result = result.filter(d => d.teleconsultationPrice !== undefined);
      }
    }

    if (filters.maxPrice) {
      result = result.filter(d => d.price <= (filters.maxPrice || Infinity));
    }

    if (filters.minRating) {
      result = result.filter(d => d.rating >= (filters.minRating || 0));
    }

    if (filters.gender) {
      result = result.filter(d => d.gender === filters.gender);
    }

    if (filters.insurance) {
      result = result.filter(d =>
        d.acceptsInsurance && d.insurancePlans?.includes(filters.insurance || '') ||
        !filters.insurance
      );
    }

    // Sort
    switch (filters.sortBy) {
      case 'rating': result.sort((a, b) => b.rating - a.rating); break;
      case 'price_asc': result.sort((a, b) => a.price - b.price); break;
      case 'price_desc': result.sort((a, b) => b.price - a.price); break;
      case 'reviews': result.sort((a, b) => b.reviewCount - a.reviewCount); break;
      default: result.sort((a, b) => b.rating - a.rating);
    }

    return result;
  }, [doctors, filters]);

  const activeFilterCount = [
    filters.consultationType && filters.consultationType !== 'all',
    filters.maxPrice,
    filters.minRating,
    filters.gender,
    filters.insurance,
    filters.location,
  ].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Search Header */}
      <div className="bg-white border-b border-gray-200 sticky top-16 z-20 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Main search */}
            <div className="flex-1 min-w-60 relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={searchInput}
                onChange={e => { setSearchInput(e.target.value); updateFilter('specialty', e.target.value); }}
                placeholder="Especialidade ou nome do médico..."
                className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65] bg-gray-50"
              />
              {searchInput && (
                <button onClick={() => { setSearchInput(''); updateFilter('specialty', ''); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Location */}
            <div className="relative min-w-44">
              <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={filters.location}
                onChange={e => updateFilter('location', e.target.value)}
                placeholder="Cidade ou estado..."
                className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65] bg-gray-50"
              />
            </div>

            {/* Type filter */}
            <div className="flex rounded-xl border border-gray-200 overflow-hidden bg-white">
              {[
                { id: undefined, label: 'Todos' },
                { id: 'presencial', label: '🏥 Presencial' },
                { id: 'telemedicina', label: '📹 Telemed.' },
              ].map(opt => (
                <button key={opt.id || 'all'} onClick={() => updateFilter('consultationType', opt.id)}
                  className={cn('px-3 py-2 text-xs font-medium transition-colors',
                    filters.consultationType === opt.id || (!opt.id && !filters.consultationType) || (opt.id === undefined && filters.consultationType === 'all')
                      ? 'bg-[#007e65] text-white'
                      : 'text-gray-600 hover:bg-gray-50')}>
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Sort */}
            <select value={filters.sortBy || 'rating'} onChange={e => updateFilter('sortBy', e.target.value)}
              className="px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#007e65]">
              {SORT_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>

            {/* Filter toggle */}
            <button onClick={() => setShowFilters(v => !v)}
              className={cn('flex items-center gap-2 px-3 py-2.5 border rounded-xl text-sm font-medium transition-colors',
                showFilters ? 'bg-[#007e65] text-white border-[#007e65]' : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300')}>
              <Filter size={15} />
              Filtros
              {activeFilterCount > 0 && <span className="bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">{activeFilterCount}</span>}
            </button>

            {/* View toggle */}
            <div className="flex rounded-xl border border-gray-200 overflow-hidden">
              <button onClick={() => setViewMode('list')} className={cn('px-3 py-2.5 text-sm transition-colors', viewMode === 'list' ? 'bg-[#007e65] text-white' : 'bg-white text-gray-600 hover:bg-gray-50')}>
                <List size={16} />
              </button>
              <button onClick={() => setViewMode('map')} className={cn('px-3 py-2.5 text-sm transition-colors', viewMode === 'map' ? 'bg-[#007e65] text-white' : 'bg-white text-gray-600 hover:bg-gray-50')}>
                <Map size={16} />
              </button>
            </div>
          </div>

          {/* Advanced Filters */}
          <AnimatePresence>
            {showFilters && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden">
                <div className="pt-4 pb-2 border-t border-gray-100 mt-3 grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1.5">Preço máximo</label>
                    <select value={filters.maxPrice || ''} onChange={e => updateFilter('maxPrice', e.target.value ? Number(e.target.value) : undefined)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#007e65]">
                      <option value="">Qualquer valor</option>
                      <option value="150">Até R$ 150</option>
                      <option value="300">Até R$ 300</option>
                      <option value="500">Até R$ 500</option>
                      <option value="800">Até R$ 800</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1.5">Avaliação mínima</label>
                    <select value={filters.minRating || ''} onChange={e => updateFilter('minRating', e.target.value ? Number(e.target.value) : undefined)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#007e65]">
                      <option value="">Qualquer avaliação</option>
                      <option value="4.5">4.5+ estrelas</option>
                      <option value="4.0">4.0+ estrelas</option>
                      <option value="3.5">3.5+ estrelas</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1.5">Gênero</label>
                    <select value={filters.gender || ''} onChange={e => updateFilter('gender', e.target.value || undefined)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#007e65]">
                      <option value="">Qualquer gênero</option>
                      <option value="female">Feminino</option>
                      <option value="male">Masculino</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1.5">Convênio</label>
                    <select value={filters.insurance || ''} onChange={e => updateFilter('insurance', e.target.value || undefined)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#007e65]">
                      <option value="">Qualquer convênio</option>
                      {INSURANCE_OPTIONS.map(ins => <option key={ins} value={ins}>{ins}</option>)}
                    </select>
                  </div>
                  {activeFilterCount > 0 && (
                    <div className="col-span-4 flex justify-end">
                      <button onClick={clearFilters} className="text-sm text-red-500 hover:text-red-700 flex items-center gap-1">
                        <X size={13} /> Limpar todos os filtros
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Specialty chips */}
      {specialties.length > 0 && (
        <div className="bg-white border-b border-gray-100">
          <div className="max-w-6xl mx-auto px-4 py-2 flex gap-2 overflow-x-auto scrollbar-hide">
            <button onClick={() => updateFilter('specialty', '')}
              className={cn('flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border',
                !filters.specialty ? 'bg-[#007e65] text-white border-[#007e65]' : 'border-gray-200 text-gray-600 hover:border-[#007e65]/50')}>
              Todos
            </button>
            {specialties.slice(0, 16).map(s => (
              <button key={s.id} onClick={() => { setSearchInput(s.name); updateFilter('specialty', s.name); }}
                className={cn('flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors border',
                  filters.specialty === s.name ? 'bg-[#007e65] text-white border-[#007e65]' : 'border-gray-200 text-gray-600 hover:border-[#007e65]/50')}>
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="font-semibold text-gray-900">
              {filteredDoctors.length} médico{filteredDoctors.length !== 1 ? 's' : ''} encontrado{filteredDoctors.length !== 1 ? 's' : ''}
            </p>
            {filters.specialty && (
              <p className="text-sm text-gray-500">para "{filters.specialty}"</p>
            )}
          </div>
        </div>

        {viewMode === 'map' ? (
          <div className="h-[600px] rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
            <DoctorMap doctors={filteredDoctors} onDoctorSelect={onDoctorSelect} />
          </div>
        ) : (
          filteredDoctors.length === 0 ? (
            <div className="text-center py-20">
              <Search size={48} className="mx-auto mb-4 text-gray-300" />
              <h3 className="font-bold text-gray-900 text-xl mb-2">Nenhum médico encontrado</h3>
              <p className="text-gray-500 mb-4">Tente ajustar seus filtros ou buscar por outra especialidade</p>
              <button onClick={clearFilters} className="px-5 py-2.5 bg-[#007e65] text-white rounded-xl font-medium hover:bg-[#006354]">
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDoctors.map(doctor => (
                <DoctorCard key={doctor.id} doctor={doctor} onSelect={onDoctorSelect} onBook={onBookDoctor} />
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}

function DoctorCard({ doctor, onSelect, onBook }: { doctor: Doctor; onSelect: (d: Doctor) => void; onBook: (d: Doctor) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-lg transition-all overflow-hidden">
      <div className="p-4">
        <div className="flex items-start gap-3 mb-3">
          <img
            src={doctor.imageUrl}
            alt={doctor.name}
            className="w-16 h-16 rounded-xl object-cover flex-shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
            onClick={() => onSelect(doctor)}
          />
          <div className="flex-1 min-w-0">
            <button onClick={() => onSelect(doctor)} className="text-left hover:text-[#007e65] transition-colors">
              <h3 className="font-bold text-gray-900 leading-tight">{doctor.name}</h3>
            </button>
            <p className="text-sm text-[#007e65] font-medium mt-0.5">{doctor.specialtyName}</p>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex items-center gap-1">
                <Star size={12} className="text-yellow-400 fill-yellow-400" />
                <span className="text-xs font-bold text-gray-700">{doctor.rating}</span>
                <span className="text-xs text-gray-400">({doctor.reviewCount})</span>
              </div>
              {doctor.isVerified && (
                <span className="flex items-center gap-0.5 text-xs text-[#007e65]">
                  <Shield size={11} />
                  Verificado
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-sm text-gray-500 mb-2">
          <MapPin size={13} className="text-gray-400" />
          <span className="truncate">{doctor.location}</span>
        </div>

        <div className="flex flex-wrap gap-1.5 mb-3">
          <span className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded-lg text-xs text-gray-600">
            <Stethoscope size={11} />
            R$ {doctor.price}
          </span>
          {doctor.teleconsultationPrice && (
            <span className="flex items-center gap-1 px-2 py-1 bg-blue-50 rounded-lg text-xs text-blue-700">
              <Video size={11} />
              R$ {doctor.teleconsultationPrice}
            </span>
          )}
          {doctor.acceptsInsurance && (
            <span className="flex items-center gap-1 px-2 py-1 bg-green-50 rounded-lg text-xs text-green-700">
              <Shield size={11} />
              Convênio
            </span>
          )}
        </div>

        {doctor.availability && doctor.availability.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {doctor.availability.slice(0, 2).map(slot => (
              <span key={slot} className="flex items-center gap-1 px-2 py-1 bg-[#007e65]/5 border border-[#007e65]/20 rounded-lg text-xs text-[#007e65]">
                <Clock size={10} />
                {slot}
              </span>
            ))}
            {doctor.availability.length > 2 && (
              <span className="px-2 py-1 bg-gray-50 rounded-lg text-xs text-gray-500">+{doctor.availability.length - 2}</span>
            )}
          </div>
        )}

        <div className="flex gap-2 pt-3 border-t border-gray-50">
          <button onClick={() => onSelect(doctor)}
            className="flex-1 py-2 border border-gray-200 text-gray-700 rounded-xl text-xs font-medium hover:bg-gray-50 transition-colors">
            Ver Perfil
          </button>
          <button onClick={() => onBook(doctor)}
            className="flex-1 py-2 bg-[#007e65] text-white rounded-xl text-xs font-bold hover:bg-[#006354] transition-colors">
            Agendar
          </button>
        </div>
      </div>
    </motion.div>
  );
}
