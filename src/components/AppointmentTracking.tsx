import { motion } from 'motion/react';
import { CheckCircle2, Clock, Loader2, AlertCircle, MapPin, ChevronRight, Phone, MessageSquare, Calendar, User, Shield, Hash } from 'lucide-react';
import { Appointment } from '../types';
import { formatDateBR } from '../lib/utils';

interface AppointmentTrackingProps {
  appointment: Appointment;
  onClose: () => void;
}

export function AppointmentTracking({ appointment, onClose }: AppointmentTrackingProps) {
  const steps = [
    { id: 'pending', label: 'Agendado', icon: Calendar, color: 'blue' },
    { id: 'confirmed', label: 'Confirmado', icon: CheckCircle2, color: 'green' },
    { id: 'arrived', label: 'Na Recepção', icon: MapPin, color: 'yellow' },
    { id: 'in_progress', label: 'Em Consulta', icon: Loader2, color: 'purple' },
    { id: 'completed', label: 'Concluído', icon: CheckCircle2, color: 'green' },
  ];

  const currentStepIndex = steps.findIndex(s => s.id === appointment.status);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative bg-white w-full max-w-3xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col md:flex-row h-[650px]"
      >
        {/* Left Side: Status Timeline */}
        <div className="flex-1 p-8 bg-gray-50/50 overflow-y-auto custom-scrollbar">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-2xl font-extrabold text-gray-900 tracking-tight">Rastreamento da Consulta</h3>
              <p className="text-xs text-blue-600 font-bold uppercase tracking-widest">Protocolo: {appointment.protocolNumber}</p>
            </div>
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-100">
              <Activity size={24} />
            </div>
          </div>

          <div className="space-y-8 relative">
            <div className="absolute left-6 top-2 bottom-2 w-0.5 bg-gray-200" />
            
            {steps.map((step, index) => {
              const isCompleted = index <= currentStepIndex;
              const isCurrent = index === currentStepIndex;
              
              return (
                <div key={step.id} className="flex gap-6 relative">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center z-10 transition-all duration-500 ${
                    isCompleted ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'bg-white text-gray-300 border border-gray-200'
                  }`}>
                    {isCurrent && index < steps.length - 1 ? <Loader2 className="animate-spin" size={20} /> : <step.icon size={20} />}
                  </div>
                  <div className="flex-1 pt-1">
                    <h4 className={`font-bold transition-colors duration-500 ${isCompleted ? 'text-gray-900' : 'text-gray-400'}`}>
                      {step.label}
                    </h4>
                    {isCurrent && (
                      <motion.div 
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-1"
                      >
                        <p className="text-xs text-blue-600 font-medium">Status atual • Atualizado agora</p>
                        <p className="text-[10px] text-gray-500 mt-1 italic">
                          {appointment.trackingHistory?.[appointment.trackingHistory.length - 1]?.message}
                        </p>
                      </motion.div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side: Details & WhatsApp Simulation */}
        <div className="w-full md:w-96 bg-white p-8 border-t md:border-t-0 md:border-l border-gray-100 flex flex-col">
          <div className="flex-1 space-y-6 overflow-y-auto custom-scrollbar pr-2">
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Informações da Consulta</h4>
              <div className="grid grid-cols-1 gap-3">
                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex items-center gap-3">
                  <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-600 shadow-sm">
                    <User size={20} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Médico</p>
                    <p className="text-sm font-bold text-gray-900">{appointment.doctorName}</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Consultório</p>
                    <p className="text-sm font-bold text-gray-900">{appointment.roomNumber || 'A definir'}</p>
                  </div>
                  <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Duração Est.</p>
                    <p className="text-sm font-bold text-gray-900">{appointment.estimatedDuration} min</p>
                  </div>
                </div>

                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex items-center gap-3">
                  <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-600 shadow-sm">
                    <Shield size={20} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Prioridade</p>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: appointment.priorityColor }} />
                      <p className="text-sm font-bold text-gray-900 uppercase">{appointment.priority}</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex items-center gap-3">
                  <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-600 shadow-sm">
                    <Calendar size={20} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase">Data e Hora</p>
                    <p className="text-sm font-bold text-gray-900">{appointment.date} às {appointment.time}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">WhatsApp Notificações</h4>
              <div className="p-4 bg-green-50 rounded-2xl border border-green-100 flex items-start gap-3">
                <Phone className="text-green-600 shrink-0" size={18} />
                <div>
                  <p className="text-xs font-bold text-green-900">{(appointment as any).patientPhone || 'Não informado'}</p>
                  <p className="text-[10px] text-green-700 mt-1">Status: Ativo • Recebendo atualizações</p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-6">
            <button 
              onClick={() => {
                const phone = (appointment as any).patientPhone?.replace(/\D/g, '');
                if (phone) window.open(`https://wa.me/${phone}`, '_blank');
              }}
              className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold hover:bg-green-700 transition-all shadow-lg shadow-green-100 flex items-center justify-center gap-2"
            >
              <MessageSquare size={18} />
              Abrir no WhatsApp
            </button>
            <button 
              onClick={onClose}
              className="w-full bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-black transition-all"
            >
              Fechar
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

import { Activity } from 'lucide-react';
