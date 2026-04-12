import { motion, AnimatePresence } from 'motion/react';
import { X, FileText, Calendar, User, ClipboardList, CheckCircle2, ShieldCheck, Globe } from 'lucide-react';
import { Appointment } from '../types';
import { useEffect } from 'react';
import { logAudit } from '../firebase';

interface MedicalHistoryModalProps {
  appointment: Appointment;
  onClose: () => void;
}

export function MedicalHistoryModal({ appointment, onClose }: MedicalHistoryModalProps) {
  useEffect(() => {
    logAudit(
      'VIEW_MEDICAL_HISTORY',
      appointment.id,
      'appointment',
      `Histórico médico visualizado para a consulta de ${appointment.date}`
    );
  }, [appointment.id, appointment.date]);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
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
          className="relative bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden"
        >
          <div className="p-8 space-y-6">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 text-green-600 rounded-xl flex items-center justify-center">
                  <ClipboardList size={20} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Resumo da Consulta</h3>
                  <p className="text-xs text-gray-500">Médico: {appointment.doctorName}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {appointment.digitalSignature && (
                  <div className="flex items-center gap-1 bg-green-50 text-green-600 px-3 py-1 rounded-full text-[10px] font-bold border border-green-100">
                    <ShieldCheck size={12} /> Assinado ICP-BR
                  </div>
                )}
                {appointment.rndsSyncStatus?.status === 'synced' && (
                  <div className="flex items-center gap-1 bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-[10px] font-bold border border-blue-100">
                    <Globe size={12} /> RNDS Sincronizado
                  </div>
                )}
                <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-100 rounded-full transition-all">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Notes Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
                  <FileText size={14} /> Notas do Médico
                </div>
                <div className="p-6 bg-gray-50 rounded-2xl text-sm text-gray-700 leading-relaxed min-h-[200px]">
                  {appointment.medicalNotes || 'Nenhuma observação registrada para esta consulta.'}
                </div>
              </div>

              {/* Prescriptions Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-400 uppercase tracking-widest">
                  <CheckCircle2 size={14} /> Prescrições e Orientações
                </div>
                <div className="space-y-2">
                  {appointment.prescriptions && appointment.prescriptions.length > 0 ? (
                    appointment.prescriptions.map((p, i) => (
                      <div key={i} className="p-4 bg-blue-50 text-blue-700 rounded-xl text-sm font-medium border border-blue-100">
                        {p}
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-100 rounded-2xl">
                      <p className="text-xs">Nenhuma prescrição registrada</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-gray-100 flex justify-between items-center">
              <div className="flex items-center gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1"><Calendar size={14} /> {appointment.date}</span>
                <span className="flex items-center gap-1"><User size={14} /> {appointment.doctorName}</span>
              </div>
              <button
                onClick={onClose}
                className="bg-gray-900 text-white px-8 py-3 rounded-xl font-bold hover:bg-black transition-all shadow-lg shadow-gray-100"
              >
                Fechar
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
