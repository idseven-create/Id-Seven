import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Star, MapPin, Clock, Video, Calendar, X, CheckCircle, Shield, Award, ChevronRight, Phone, MessageSquare, Building2, Globe, Heart, Stethoscope, GraduationCap, Briefcase, Languages } from 'lucide-react';
import { Doctor } from '../types';
import { cn } from '../lib/utils';

interface DoctorProfileProps {
  doctor: Doctor;
  onBook: (doctor: Doctor) => void;
  onClose: () => void;
  user: any;
}

type ProfileTab = 'sobre' | 'servicos' | 'locais' | 'avaliacoes';

export function DoctorProfile({ doctor, onBook, onClose, user }: DoctorProfileProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>('sobre');

  const FAKE_REVIEWS = [
    { id: '1', author: 'Maria S.', rating: 5, comment: 'Médica excelente! Muito atenciosa, explicou tudo com clareza e paciência. Super recomendo!', date: '15/03/2025', isVerified: true },
    { id: '2', author: 'João P.', rating: 5, comment: 'Ótimo profissional. Atendimento rápido e eficiente. Diagnóstico preciso e tratamento eficaz.', date: '02/03/2025', isVerified: true },
    { id: '3', author: 'Ana L.', rating: 4, comment: 'Muito boa médica, atendimento humanizado. Só achei que a espera foi um pouco longa, mas valeu a pena.', date: '18/02/2025', isVerified: false },
    { id: '4', author: 'Carlos M.', rating: 5, comment: 'Profissional excepcional. Conseguiu resolver um problema que eu tinha há meses. Recomendo demais!', date: '10/02/2025', isVerified: true },
  ];

  const tabs: { id: ProfileTab; label: string }[] = [
    { id: 'sobre', label: 'Sobre' },
    { id: 'servicos', label: 'Serviços' },
    { id: 'locais', label: 'Locais' },
    { id: 'avaliacoes', label: `Avaliações (${doctor.reviewCount})` },
  ];

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[100] flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <motion.div
          className="relative ml-auto w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25 }}
        >
          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-10 w-10 h-10 bg-white/90 backdrop-blur-sm rounded-full shadow-md flex items-center justify-center hover:bg-gray-100 transition-colors"
          >
            <X size={20} />
          </button>

          {/* Cover Photo */}
          <div className="h-48 bg-gradient-to-br from-[#007e65] to-[#004d40] relative overflow-hidden">
            <div className="absolute inset-0 opacity-20">
              <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full blur-3xl" />
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-black/30 to-transparent" />
          </div>

          {/* Doctor Info */}
          <div className="px-6 pb-6">
            {/* Avatar */}
            <div className="flex items-end justify-between -mt-14 mb-4">
              <div className="relative">
                <img
                  src={doctor.imageUrl}
                  alt={doctor.name}
                  className="w-28 h-28 rounded-2xl object-cover border-4 border-white shadow-xl"
                />
                {doctor.isVerified && (
                  <div className="absolute -bottom-1 -right-1 bg-[#007e65] rounded-full p-1">
                    <CheckCircle size={16} className="text-white" />
                  </div>
                )}
              </div>
              <button
                onClick={() => onBook(doctor)}
                className="px-6 py-3 bg-[#007e65] text-white rounded-xl font-bold text-sm hover:bg-[#006354] transition-colors shadow-lg flex items-center gap-2"
              >
                <Calendar size={16} />
                Agendar consulta
              </button>
            </div>

            {/* Name & Specialty */}
            <div className="mb-4">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900">{doctor.name}</h1>
                {doctor.isVerified && (
                  <span className="flex items-center gap-1 text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                    <CheckCircle size={11} /> Verificado
                  </span>
                )}
              </div>
              <p className="text-[#007e65] font-semibold text-lg">{doctor.specialtyName}</p>
              {doctor.crm && <p className="text-gray-500 text-sm">CRM: {doctor.crm}/{doctor.crmState || 'SP'}</p>}
            </div>

            {/* Stats Bar */}
            <div className="grid grid-cols-3 gap-3 p-4 bg-gray-50 rounded-xl mb-6">
              <div className="text-center">
                <div className="flex items-center justify-center gap-1 mb-0.5">
                  <Star size={16} className="text-yellow-400 fill-yellow-400" />
                  <span className="font-bold text-gray-900 text-lg">{doctor.rating.toFixed(1)}</span>
                </div>
                <span className="text-xs text-gray-500">{doctor.reviewCount} avaliações</span>
              </div>
              <div className="text-center border-x border-gray-200">
                <div className="font-bold text-gray-900 text-lg mb-0.5">R$ {doctor.price}</div>
                <span className="text-xs text-gray-500">consulta</span>
              </div>
              <div className="text-center">
                <div className="font-bold text-gray-900 text-lg mb-0.5">
                  {doctor.availability?.length || 0}
                </div>
                <span className="text-xs text-gray-500">horários disp.</span>
              </div>
            </div>

            {/* Tags */}
            <div className="flex flex-wrap gap-2 mb-6">
              {doctor.teleconsultationPrice !== undefined && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-full text-sm font-medium">
                  <Video size={14} /> Telemedicina — R$ {doctor.teleconsultationPrice}
                </span>
              )}
              {doctor.acceptsInsurance && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-700 rounded-full text-sm font-medium">
                  <Shield size={14} /> Aceita convênio
                </span>
              )}
              {doctor.location && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-full text-sm">
                  <MapPin size={14} /> {doctor.location}
                </span>
              )}
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex-1 py-2 text-sm font-semibold rounded-lg transition-all',
                    activeTab === tab.id
                      ? 'bg-white text-[#007e65] shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'sobre' && (
              <div className="space-y-6">
                {/* Bio */}
                {doctor.bio && (
                  <div>
                    <h3 className="font-bold text-gray-900 mb-2">Sobre</h3>
                    <p className="text-gray-600 text-sm leading-relaxed">{doctor.bio}</p>
                  </div>
                )}

                {/* Education */}
                {doctor.education && doctor.education.length > 0 && (
                  <div>
                    <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                      <GraduationCap size={18} className="text-[#007e65]" />
                      Formação
                    </h3>
                    <div className="space-y-2">
                      {doctor.education.map((edu, i) => (
                        <div key={i} className="flex items-start gap-3 text-sm">
                          <div className="w-1.5 h-1.5 bg-[#007e65] rounded-full mt-1.5 flex-shrink-0" />
                          <span className="text-gray-700">{edu}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Experience */}
                {doctor.experience && doctor.experience.length > 0 && (
                  <div>
                    <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                      <Briefcase size={18} className="text-[#007e65]" />
                      Experiência
                    </h3>
                    <div className="space-y-2">
                      {doctor.experience.map((exp, i) => (
                        <div key={i} className="flex items-start gap-3 text-sm">
                          <div className="w-1.5 h-1.5 bg-[#007e65] rounded-full mt-1.5 flex-shrink-0" />
                          <span className="text-gray-700">{exp}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Languages */}
                {doctor.languages && doctor.languages.length > 0 && (
                  <div>
                    <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                      <Languages size={18} className="text-[#007e65]" />
                      Idiomas
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {doctor.languages.map((lang, i) => (
                        <span key={i} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm">{lang}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Insurance */}
                {doctor.acceptsInsurance && doctor.insurancePlans && doctor.insurancePlans.length > 0 && (
                  <div>
                    <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                      <Shield size={18} className="text-[#007e65]" />
                      Convênios aceitos
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {doctor.insurancePlans.map((plan, i) => (
                        <span key={i} className="px-3 py-1 bg-green-50 text-green-700 rounded-full text-sm">{plan}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'servicos' && (
              <div>
                <h3 className="font-bold text-gray-900 mb-4">Serviços oferecidos</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(doctor.services || []).map((service, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                      <CheckCircle size={16} className="text-[#007e65] flex-shrink-0" />
                      <span className="text-sm text-gray-700">{service}</span>
                    </div>
                  ))}
                </div>

                {/* Availability */}
                {doctor.availability && doctor.availability.length > 0 && (
                  <div className="mt-6">
                    <h3 className="font-bold text-gray-900 mb-4">Próximos horários disponíveis</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {doctor.availability.map((slot, i) => (
                        <button
                          key={i}
                          onClick={() => onBook(doctor)}
                          className="flex items-center gap-2 p-3 bg-teal-50 border border-teal-200 text-teal-700 rounded-xl hover:bg-teal-100 transition-colors text-sm font-medium"
                        >
                          <Clock size={14} />
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'locais' && (
              <div>
                <h3 className="font-bold text-gray-900 mb-4">Locais de atendimento</h3>
                {doctor.clinicNames.map((clinic, i) => (
                  <div key={i} className="p-4 bg-gray-50 rounded-xl border border-gray-200 mb-3">
                    <div className="flex items-start gap-3">
                      <Building2 size={20} className="text-[#007e65] mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-semibold text-gray-900">{clinic}</p>
                        <p className="text-sm text-gray-500 mt-0.5">{doctor.location}</p>
                      </div>
                    </div>
                  </div>
                ))}

                {doctor.teleconsultationPrice !== undefined && (
                  <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                    <div className="flex items-start gap-3">
                      <Video size={20} className="text-blue-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-semibold text-gray-900">Telemedicina</p>
                        <p className="text-sm text-gray-500 mt-0.5">Consulta online por videochamada — R$ {doctor.teleconsultationPrice}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'avaliacoes' && (
              <div>
                {/* Rating Summary */}
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 mb-6">
                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <div className="text-5xl font-black text-gray-900">{doctor.rating.toFixed(1)}</div>
                      <div className="flex items-center justify-center gap-0.5 mt-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            size={14}
                            className={i < Math.round(doctor.rating) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">{doctor.reviewCount} avaliações</p>
                    </div>
                    <div className="flex-1">
                      {[5, 4, 3, 2, 1].map(star => {
                        const pct = star === 5 ? 72 : star === 4 ? 20 : star === 3 ? 6 : 2;
                        return (
                          <div key={star} className="flex items-center gap-2 mb-1">
                            <span className="text-xs text-gray-500 w-4">{star}</span>
                            <Star size={10} className="text-yellow-400 fill-yellow-400" />
                            <div className="flex-1 bg-gray-200 rounded-full h-2">
                              <div className="bg-yellow-400 h-2 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs text-gray-500 w-8">{pct}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Reviews List */}
                <div className="space-y-4">
                  {FAKE_REVIEWS.map(review => (
                    <div key={review.id} className="border-b border-gray-100 pb-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-9 h-9 bg-[#007e65] rounded-full flex items-center justify-center text-white font-bold text-sm">
                            {review.author[0]}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-semibold text-gray-900 text-sm">{review.author}</p>
                              {review.isVerified && (
                                <span className="text-xs text-green-600 flex items-center gap-0.5">
                                  <CheckCircle size={11} /> Verificado
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-400">{review.date}</p>
                          </div>
                        </div>
                        <div className="flex gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} size={13} className={i < review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'} />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 leading-relaxed">{review.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Fixed Bottom CTA */}
          <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Consulta a partir de</p>
                <p className="text-2xl font-bold text-[#007e65]">R$ {doctor.price.toFixed(2).replace('.', ',')}</p>
              </div>
              <button
                onClick={() => onBook(doctor)}
                className="px-8 py-3 bg-[#007e65] text-white rounded-xl font-bold text-base hover:bg-[#006354] transition-colors flex items-center gap-2 shadow-lg"
              >
                <Calendar size={18} />
                Agendar consulta
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
