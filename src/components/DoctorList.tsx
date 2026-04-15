import { motion } from 'motion/react';
import { Star, MapPin, Clock, Video, Calendar, ChevronRight, Shield, Award, Stethoscope, CheckCircle } from 'lucide-react';
import { Doctor, Specialty } from '../types';
import { cn } from '../lib/utils';

interface DoctorListProps {
  doctors: Doctor[];
  specialties: Specialty[];
  onDoctorSelect: (doctor: Doctor) => void;
  onBookDoctor: (doctor: Doctor) => void;
  isLoading: boolean;
  compact?: boolean;
}

export function DoctorList({ doctors, specialties, onDoctorSelect, onBookDoctor, isLoading, compact }: DoctorListProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl p-5 border border-gray-100 animate-pulse">
            <div className="flex gap-4">
              <div className="w-20 h-20 bg-gray-200 rounded-xl flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4" />
                <div className="h-3 bg-gray-200 rounded w-1/2" />
                <div className="h-3 bg-gray-200 rounded w-2/3" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (doctors.length === 0) {
    return (
      <div className="text-center py-20">
        <Stethoscope size={48} className="text-gray-300 mx-auto mb-4" />
        <h3 className="text-xl font-semibold text-gray-700 mb-2">Nenhum médico encontrado</h3>
        <p className="text-gray-500">Tente ajustar os filtros de busca</p>
      </div>
    );
  }

  return (
    <div className={cn('grid gap-4', compact ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2 lg:grid-cols-3')}>
      {doctors.map((doctor, idx) => (
        <motion.div
          key={doctor.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: idx * 0.05 }}
        >
          <DoctorCard
            doctor={doctor}
            onSelect={() => onDoctorSelect(doctor)}
            onBook={() => onBookDoctor(doctor)}
          />
        </motion.div>
      ))}
    </div>
  );
}

interface DoctorCardProps {
  doctor: Doctor;
  onSelect: () => void;
  onBook: () => void;
}

function DoctorCard({ doctor, onSelect, onBook }: DoctorCardProps) {
  return (
    <div
      className="bg-white rounded-2xl border border-gray-100 hover:border-[#007e65]/30 hover:shadow-lg transition-all duration-200 overflow-hidden group cursor-pointer"
      onClick={onSelect}
    >
      {/* Card Header */}
      <div className="p-5">
        <div className="flex gap-4">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <img
              src={doctor.imageUrl}
              alt={doctor.name}
              className="w-20 h-20 rounded-xl object-cover border-2 border-gray-100"
            />
            {doctor.isVerified && (
              <div className="absolute -bottom-1 -right-1 bg-[#007e65] rounded-full p-0.5">
                <CheckCircle size={14} className="text-white" />
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-gray-900 text-base leading-tight mb-1 group-hover:text-[#007e65] transition-colors">
              {doctor.name}
            </h3>
            <p className="text-[#007e65] font-medium text-sm mb-2">{doctor.specialtyName}</p>

            {/* Rating */}
            <div className="flex items-center gap-1.5 mb-2">
              <div className="flex items-center gap-1 bg-yellow-50 px-2 py-0.5 rounded-full">
                <Star size={13} className="text-yellow-400 fill-yellow-400" />
                <span className="text-yellow-700 font-bold text-xs">{doctor.rating.toFixed(1)}</span>
              </div>
              <span className="text-gray-400 text-xs">({doctor.reviewCount} avaliações)</span>
            </div>

            {/* Location */}
            {doctor.location && (
              <div className="flex items-center gap-1 text-gray-500 text-xs">
                <MapPin size={12} className="flex-shrink-0" />
                <span className="truncate">{doctor.location}</span>
              </div>
            )}
          </div>
        </div>

        {/* Tags */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {doctor.teleconsultationPrice !== undefined && (
            <span className="flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">
              <Video size={11} /> Telemedicina
            </span>
          )}
          {doctor.acceptsInsurance && (
            <span className="flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded-full text-xs font-medium">
              <Shield size={11} /> Aceita convênio
            </span>
          )}
          {doctor.clinicNames?.[0] && (
            <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-xs">
              {doctor.clinicNames[0]}
            </span>
          )}
        </div>

        {/* Next Availability */}
        {doctor.availability?.[0] && (
          <div className="flex items-center gap-1.5 mt-3 text-gray-600 text-xs">
            <Clock size={13} className="text-[#007e65]" />
            <span>Próximo horário: <strong className="text-gray-900">{doctor.availability[0]}</strong></span>
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="px-5 pb-4 pt-3 border-t border-gray-50 flex items-center justify-between">
        <div>
          <span className="text-gray-400 text-xs">Consulta a partir de</span>
          <div className="text-[#007e65] font-bold text-lg">
            R$ {doctor.price.toFixed(2).replace('.', ',')}
          </div>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onBook(); }}
          className="px-5 py-2.5 bg-[#007e65] text-white rounded-xl font-semibold text-sm hover:bg-[#006354] active:scale-95 transition-all flex items-center gap-1.5"
        >
          <Calendar size={15} />
          Agendar
        </button>
      </div>
    </div>
  );
}
