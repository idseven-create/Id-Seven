import { Activity, Heart, Brain, Baby, Eye, Bone, Zap, Sparkles, Apple, Stethoscope, Droplets, Smile, Shield } from 'lucide-react';
import { Specialty } from '../types';
import { cn } from '../lib/utils';

const ICON_MAP: Record<string, any> = {
  Baby, Brain, Smile, Bone, Sparkles, Activity, Eye, Heart, Droplets, Zap, Stethoscope, Apple, Shield,
};

interface SpecialtiesGridProps {
  specialties: Specialty[];
  onSpecialtySelect: (specialty: Specialty) => void;
}

const SPECIALTY_COLORS = [
  'bg-pink-50 text-pink-600 hover:bg-pink-100',
  'bg-purple-50 text-purple-600 hover:bg-purple-100',
  'bg-indigo-50 text-indigo-600 hover:bg-indigo-100',
  'bg-blue-50 text-blue-600 hover:bg-blue-100',
  'bg-cyan-50 text-cyan-600 hover:bg-cyan-100',
  'bg-teal-50 text-teal-600 hover:bg-teal-100',
  'bg-green-50 text-green-600 hover:bg-green-100',
  'bg-yellow-50 text-yellow-600 hover:bg-yellow-100',
  'bg-orange-50 text-orange-600 hover:bg-orange-100',
  'bg-red-50 text-red-600 hover:bg-red-100',
  'bg-rose-50 text-rose-600 hover:bg-rose-100',
  'bg-violet-50 text-violet-600 hover:bg-violet-100',
];

export function SpecialtiesGrid({ specialties, onSpecialtySelect }: SpecialtiesGridProps) {
  const displaySpecialties = specialties.slice(0, 12);

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
      {displaySpecialties.map((specialty, idx) => {
        const Icon = ICON_MAP[specialty.icon] || Stethoscope;
        const colorClass = SPECIALTY_COLORS[idx % SPECIALTY_COLORS.length];

        return (
          <button
            key={specialty.id}
            onClick={() => onSpecialtySelect(specialty)}
            className={cn(
              'flex flex-col items-center gap-2 p-4 rounded-2xl border border-transparent cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5',
              colorClass
            )}
          >
            <div className="w-10 h-10 rounded-xl bg-white/60 flex items-center justify-center">
              <Icon size={20} />
            </div>
            <span className="text-xs font-semibold text-center leading-tight">{specialty.name}</span>
          </button>
        );
      })}
    </div>
  );
}
