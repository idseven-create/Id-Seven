import { useState } from 'react';
import { Star, MapPin, Calendar, Clock, DollarSign, ChevronRight, User } from 'lucide-react';
import { motion } from 'motion/react';
import { Doctor } from '../types';
import { cn } from '../lib/utils';

interface DoctorCardProps {
  doctor: Doctor;
  onBook: (doctor: Doctor) => void;
  onViewProfile?: (doctor: Doctor) => void;
}

export function DoctorCard({ doctor, onBook, onViewProfile }: DoctorCardProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="bg-white p-6 rounded-2xl border border-gray-100 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-100/50 transition-all flex flex-col md:flex-row gap-6 group"
    >
      <div className="relative shrink-0">
        <img 
          src={doctor.imageUrl} 
          alt={doctor.name}
          referrerPolicy="no-referrer"
          className="w-24 h-24 md:w-32 md:h-32 rounded-2xl object-cover shadow-md"
        />
        <div className="absolute -bottom-2 -right-2 bg-white px-2 py-1 rounded-lg shadow-sm border border-gray-100 flex items-center gap-1">
          <Star className="text-yellow-400 fill-yellow-400" size={14} />
          <span className="text-xs font-bold text-gray-900">{doctor.rating}</span>
        </div>
      </div>

      <div className="flex-1 space-y-4">
        <div>
          <div className="flex items-start justify-between mb-1">
            <h3 className="text-xl font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{doctor.name}</h3>
            <span className="text-sm font-semibold text-blue-600 bg-blue-50 px-3 py-1 rounded-full">{doctor.specialtyName}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <MapPin size={16} />
            <span>{doctor.location}</span>
            <span className="mx-1">•</span>
            <span>{doctor.reviewCount} opiniões</span>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {doctor.clinicNames.map((clinic, i) => (
              <span key={i} className="text-[10px] font-bold text-blue-500 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 flex items-center gap-1">
                <MapPin size={10} /> {clinic}
              </span>
            ))}
          </div>
        </div>

        <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
          {doctor.bio}
        </p>

        <div className="flex flex-wrap gap-2">
          {doctor.services.slice(0, 3).map((service, i) => (
            <span key={i} className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-1 rounded-md">
              {service}
            </span>
          ))}
        </div>
      </div>

      <div className="shrink-0 md:w-64 flex flex-col justify-between border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-6 gap-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500 flex items-center gap-1"><DollarSign size={16} /> Consulta</span>
            <span className="font-bold text-gray-900">R$ {doctor.price}</span>
          </div>
          <div className="space-y-2">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Próximos horários</span>
            <div className="grid grid-cols-2 gap-2">
              {doctor.availability.slice(0, 2).map((slot, i) => (
                <div key={i} className="text-[10px] font-medium text-blue-700 bg-blue-50 border border-blue-100 px-2 py-1.5 rounded-lg text-center">
                  {slot}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <button 
            onClick={() => onBook(doctor)}
            className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95 flex items-center justify-center gap-2"
          >
            <Calendar size={18} />
            Agendar agora
          </button>
          {onViewProfile && (
            <button 
              onClick={() => onViewProfile(doctor)}
              className="w-full bg-white text-gray-600 py-3 rounded-xl font-bold border border-gray-200 hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
            >
              <User size={18} />
              Ver Perfil
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

interface DoctorListProps {
  doctors: Doctor[];
  onBook: (doctor: Doctor) => void;
  onViewProfile?: (doctor: Doctor) => void;
}

export function DoctorList({ doctors, onBook, onViewProfile }: DoctorListProps) {
  const [sortBy, setSortBy] = useState<'relevance' | 'rating' | 'price'>('relevance');

  const sortedDoctors = [...doctors].sort((a, b) => {
    if (sortBy === 'rating') return b.rating - a.rating;
    if (sortBy === 'price') return a.price - b.price;
    return 0;
  });

  return (
    <section className="py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
            {doctors.length} especialistas encontrados
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Ordenar por:</span>
            <select 
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="text-sm font-semibold text-gray-900 bg-transparent border-none focus:ring-0 cursor-pointer"
            >
              <option value="relevance">Relevância</option>
              <option value="rating">Melhor avaliação</option>
              <option value="price">Menor preço</option>
            </select>
          </div>
        </div>

        <div className="space-y-6">
          {sortedDoctors.map((doctor) => (
            <DoctorCard 
              key={doctor.id} 
              doctor={doctor} 
              onBook={onBook} 
              onViewProfile={onViewProfile} 
            />
          ))}
        </div>
      </div>
    </section>
  );
}

