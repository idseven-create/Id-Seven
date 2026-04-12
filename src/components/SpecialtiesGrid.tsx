import { motion } from 'motion/react';
import { SpecialtyIcon } from './SpecialtyIcon';
import { Specialty } from '../types';

interface SpecialtiesGridProps {
  specialties: Specialty[];
  onSelect: (specialty: Specialty) => void;
}

export function SpecialtiesGrid({ specialties, onSelect }: SpecialtiesGridProps) {
  return (
    <section className="py-16 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-end mb-10">
          <div>
            <h2 className="text-3xl font-bold text-gray-900 tracking-tight mb-2">Especialidades mais populares</h2>
            <p className="text-gray-600">Encontre o especialista ideal para o que você precisa.</p>
          </div>
          <button className="text-blue-600 font-semibold hover:underline">Ver todas</button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {specialties.map((specialty, index) => (
            <motion.button
              key={specialty.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.05 }}
              onClick={() => onSelect(specialty)}
              className="group bg-white p-6 rounded-2xl border border-gray-100 hover:border-blue-200 hover:shadow-lg hover:shadow-blue-100/50 transition-all text-center flex flex-col items-center gap-4"
            >
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <SpecialtyIcon name={specialty.icon} size={24} />
              </div>
              <span className="text-sm font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                {specialty.name}
              </span>
            </motion.button>
          ))}
        </div>
      </div>
    </section>
  );
}

