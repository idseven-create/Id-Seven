import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Clock, CheckCircle, AlertCircle, X, MapPin, Video, ChevronRight, Activity, Phone } from 'lucide-react';
import { Appointment } from '../types';

interface AppointmentTrackingProps {
  appointment: Appointment;
  onClose: () => void;
}

const STATUS_STEPS = [
  { id: 'pending', label: 'Agendado', icon: Calendar, color: 'bg-blue-500', desc: 'Sua consulta foi agendada com sucesso.' },
  { id: 'confirmed', label: 'Confirmado', icon: CheckCircle, color: 'bg-teal-500', desc: 'A clínica confirmou sua consulta.' },
  { id: 'arrived', label: 'Chegou', icon: MapPin, color: 'bg-yellow-500', desc: 'Paciente confirmou chegada.' },
  { id: 'in_progress', label: 'Em atendimento', icon: Activity, color: 'bg-orange-500', desc: 'Em atendimento com o médico.' },
  { id: 'completed', label: 'Concluído', icon: CheckCircle, color: 'bg-green-500', desc: 'Consulta realizada com sucesso.' },
];

const STATUS_ORDER = ['pending', 'confirmed', 'arrived', 'in_progress', 'completed'];

export function AppointmentTracking({ appointment, onClose }: AppointmentTrackingProps) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  const currentStatusIdx = STATUS_ORDER.indexOf(appointment.status);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[300] flex items-center justify-center p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <motion.div
          className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#007e65] to-[#004d40] p-5 text-white">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold">Acompanhar consulta</h2>
              <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg">
                <X size={18} />
              </button>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center text-xl font-bold">
                {appointment.doctorName[0]}
              </div>
              <div>
                <p className="font-semibold">{appointment.doctorName}</p>
                <p className="text-sm text-white/80">{appointment.specialtyName}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="bg-white/10 rounded-lg p-2">
                <div className="flex items-center gap-1.5 text-white/70 mb-0.5"><Calendar size={12} /> Data</div>
                <div className="font-semibold">{appointment.date}</div>
              </div>
              <div className="bg-white/10 rounded-lg p-2">
                <div className="flex items-center gap-1.5 text-white/70 mb-0.5"><Clock size={12} /> Horário</div>
                <div className="font-semibold">{appointment.time}</div>
              </div>
            </div>
          </div>

          {/* Protocol */}
          {appointment.protocolNumber && (
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 text-xs text-gray-500 flex items-center justify-between">
              <span>Protocolo</span>
              <span className="font-mono font-semibold text-gray-900">{appointment.protocolNumber}</span>
            </div>
          )}

          {/* Status Timeline */}
          <div className="p-5">
            <h3 className="font-bold text-gray-900 mb-4">Status da consulta</h3>

            <div className="space-y-0">
              {STATUS_STEPS.filter(s => s.id !== 'no_show').map((step, i) => {
                const stepIdx = STATUS_ORDER.indexOf(step.id);
                const isCompleted = stepIdx <= currentStatusIdx;
                const isCurrent = stepIdx === currentStatusIdx;
                const isLast = i === STATUS_STEPS.length - 1;

                return (
                  <div key={step.id} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                        isCompleted ? step.color : 'bg-gray-200'
                      }`}>
                        <step.icon size={16} className={isCompleted ? 'text-white' : 'text-gray-400'} />
                      </div>
                      {!isLast && (
                        <div className={`w-0.5 flex-1 my-1 ${stepIdx < currentStatusIdx ? 'bg-[#007e65]' : 'bg-gray-200'}`} style={{ minHeight: 20 }} />
                      )}
                    </div>
                    <div className={`pb-4 flex-1 ${isLast ? '' : ''}`}>
                      <div className="flex items-center justify-between">
                        <p className={`font-semibold text-sm ${isCompleted ? 'text-gray-900' : 'text-gray-400'}`}>
                          {step.label}
                        </p>
                        {isCurrent && (
                          <span className="flex items-center gap-1 text-xs bg-teal-50 text-teal-700 px-2 py-0.5 rounded-full font-medium">
                            <div className="w-1.5 h-1.5 bg-teal-500 rounded-full animate-pulse" />
                            Atual
                          </span>
                        )}
                      </div>
                      <p className={`text-xs mt-0.5 ${isCompleted ? 'text-gray-600' : 'text-gray-400'}`}>
                        {isCompleted ? step.desc : 'Aguardando...'}
                      </p>
                      {/* History entries */}
                      {appointment.trackingHistory?.filter(h => h.status === step.id).map((h, hi) => (
                        <p key={hi} className="text-xs text-gray-400 mt-0.5">
                          {h.timestamp?.toDate ? h.timestamp.toDate().toLocaleString('pt-BR') : ''}
                        </p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="px-5 pb-5 flex gap-3">
            {appointment.consultationType === 'telemedicina' && appointment.status === 'confirmed' && (
              <button className="flex-1 py-3 bg-blue-500 text-white rounded-xl font-semibold text-sm flex items-center justify-center gap-2">
                <Video size={16} /> Entrar na videochamada
              </button>
            )}
            <button
              onClick={onClose}
              className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-semibold text-sm"
            >
              Fechar
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
