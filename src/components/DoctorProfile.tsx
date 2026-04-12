import { motion } from 'motion/react';
import { X, Star, MapPin, GraduationCap, Briefcase, Languages, CheckCircle2, Calendar, Clock, ArrowLeft } from 'lucide-react';
import { Doctor } from '../types';

interface DoctorProfileProps {
  doctor: Doctor;
  onClose: () => void;
  onBook: (doctor: Doctor) => void;
}

export function DoctorProfile({ doctor, onClose, onBook }: DoctorProfileProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="fixed inset-0 z-[60] bg-white overflow-y-auto"
    >
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <button 
            onClick={onClose}
            className="flex items-center gap-2 text-gray-600 hover:text-blue-600 font-bold transition-all"
          >
            <ArrowLeft size={20} />
            <span>Voltar</span>
          </button>
          <button 
            onClick={() => onBook(doctor)}
            className="bg-blue-600 text-white px-6 py-2 rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
          >
            Agendar Agora
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-12 space-y-12">
        {/* Profile Header */}
        <div className="flex flex-col md:flex-row gap-8 items-start">
          <motion.img 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            src={doctor.imageUrl} 
            alt={doctor.name}
            className="w-48 h-48 rounded-[2.5rem] object-cover shadow-2xl border-4 border-white"
            referrerPolicy="no-referrer"
          />
          <div className="space-y-4 flex-1">
            <div>
              <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">{doctor.name}</h1>
              <p className="text-xl text-blue-600 font-bold">{doctor.specialtyName}</p>
            </div>
            
            <div className="flex flex-wrap gap-4 items-center text-sm text-gray-500">
              <div className="flex items-center gap-1">
                <Star className="text-yellow-400 fill-yellow-400" size={18} />
                <span className="font-bold text-gray-900 text-lg">{doctor.rating}</span>
                <span>({doctor.reviewCount} avaliações)</span>
              </div>
              <div className="flex items-center gap-1">
                <MapPin size={18} />
                <span>{doctor.location}</span>
              </div>
            </div>

            <p className="text-gray-600 leading-relaxed text-lg italic">
              "{doctor.bio}"
            </p>

            {/* Clinics List */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                <Briefcase size={14} /> Atende em:
              </h4>
              <div className="flex flex-wrap gap-3">
                {doctor.clinicNames.map((clinic, i) => (
                  <div key={i} className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-xl text-sm font-bold border border-blue-100">
                    <MapPin size={14} />
                    {clinic}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          {/* Main Info */}
          <div className="md:col-span-2 space-y-12">
            {/* Education */}
            {doctor.education && doctor.education.length > 0 && (
              <section className="space-y-4">
                <h3 className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
                  <GraduationCap size={16} /> Formação Acadêmica
                </h3>
                <div className="space-y-3">
                  {doctor.education.map((edu, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-2" />
                      <p className="text-gray-700 font-medium">{edu}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Experience */}
            {doctor.experience && doctor.experience.length > 0 && (
              <section className="space-y-4">
                <h3 className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
                  <Briefcase size={16} /> Experiência Profissional
                </h3>
                <div className="space-y-3">
                  {doctor.experience.map((exp, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-2" />
                      <p className="text-gray-700 font-medium">{exp}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Services */}
            <section className="space-y-4">
              <h3 className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
                <CheckCircle2 size={16} /> Serviços Prestados
              </h3>
              <div className="flex flex-wrap gap-2">
                {doctor.services.map((service, i) => (
                  <span key={i} className="px-4 py-2 bg-gray-50 text-gray-700 rounded-xl text-sm font-bold border border-gray-100">
                    {service}
                  </span>
                ))}
              </div>
            </section>
          </div>

          {/* Sidebar Info */}
          <div className="space-y-8">
            {/* Languages */}
            {doctor.languages && doctor.languages.length > 0 && (
              <section className="p-6 bg-gray-50 rounded-3xl space-y-4 border border-gray-100">
                <h3 className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
                  <Languages size={16} /> Idiomas
                </h3>
                <div className="flex flex-wrap gap-2">
                  {doctor.languages.map((lang, i) => (
                    <span key={i} className="text-gray-700 font-bold text-sm">{lang}{i < doctor.languages!.length - 1 ? ',' : ''}</span>
                  ))}
                </div>
              </section>
            )}

            {/* Availability Summary */}
            <section className="p-6 bg-blue-50 rounded-3xl space-y-4 border border-blue-100">
              <h3 className="flex items-center gap-2 text-xs font-bold text-blue-600 uppercase tracking-widest">
                <Calendar size={16} /> Próximos Horários
              </h3>
              <div className="space-y-3">
                {doctor.availability.slice(0, 3).map((slot, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="text-blue-700 font-medium">{slot.split(', ')[0]}</span>
                    <span className="text-blue-900 font-bold">{slot.split(', ')[1]}</span>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => onBook(doctor)}
                className="w-full mt-4 bg-blue-600 text-white py-3 rounded-2xl text-sm font-bold hover:bg-blue-700 transition-all"
              >
                Ver todos os horários
              </button>
            </section>

            {/* Price Info */}
            <div className="p-6 bg-gray-900 rounded-3xl text-white space-y-2">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Valor da Consulta</p>
              <p className="text-3xl font-extrabold">R$ {doctor.price}</p>
              <p className="text-[10px] text-gray-400">Aceitamos cartões de crédito e PIX</p>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
