import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Pill, CheckCircle2, Clock, Calendar, AlertCircle, ChevronRight, History } from 'lucide-react';
import { db, collection, onSnapshot, query, where, updateDoc, doc, Timestamp, handleFirestoreError, OperationType } from '../firebase';
import { MedicationSchedule, MedicationLog } from '../types';

interface MedicationTrackerProps {
  patientUid: string;
}

export function MedicationTracker({ patientUid }: MedicationTrackerProps) {
  const [schedules, setSchedules] = useState<MedicationSchedule[]>([]);
  const [selectedSchedule, setSelectedSchedule] = useState<MedicationSchedule | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'medication_schedules'),
      where('patientUid', '==', patientUid),
      where('active', '==', true)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MedicationSchedule));
      setSchedules(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'medication_schedules'));

    return () => unsubscribe();
  }, [patientUid]);

  const handleMarkTaken = async (schedule: MedicationSchedule) => {
    try {
      const now = new Date();
      const newLog: MedicationLog = {
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        taken: true,
        takenAt: Timestamp.now()
      };

      await updateDoc(doc(db, 'medication_schedules', schedule.id), {
        logs: [...schedule.logs, newLog]
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `medication_schedules/${schedule.id}`);
    }
  };

  const calculateAdherence = (schedule: MedicationSchedule) => {
    if (schedule.logs.length === 0) return 0;
    // Simple adherence: taken doses / expected doses (simplified for MVP)
    // In a real app, we'd calculate expected doses based on startDate and frequency
    return Math.min(100, (schedule.logs.length / 10) * 100); // Mock target of 10 doses
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {schedules.map((schedule) => (
          <motion.div 
            key={schedule.id}
            layout
            className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm hover:shadow-xl hover:shadow-blue-100 transition-all group"
          >
            <div className="flex items-start justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600">
                  <Pill size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">{schedule.medicationName}</h3>
                  <p className="text-xs text-gray-500">Prescrito por {schedule.doctorName}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-blue-600 uppercase tracking-widest">{schedule.frequency}</p>
                <p className="text-[10px] text-gray-400 mt-1">{schedule.dosage}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Adesão ao Tratamento</span>
                <span className="font-bold text-blue-600">{calculateAdherence(schedule).toFixed(0)}%</span>
              </div>
              <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${calculateAdherence(schedule)}%` }}
                  className="h-full bg-blue-500 rounded-full"
                />
              </div>
            </div>

            <div className="mt-8 flex items-center gap-3">
              <button 
                onClick={() => handleMarkTaken(schedule)}
                className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold text-sm hover:bg-blue-700 transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={18} /> Marcar como Tomado
              </button>
              <button 
                onClick={() => setSelectedSchedule(schedule)}
                className="p-3 bg-gray-50 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
              >
                <History size={20} />
              </button>
            </div>
          </motion.div>
        ))}

        {schedules.length === 0 && (
          <div className="col-span-full py-20 text-center bg-white rounded-[2.5rem] border border-dashed border-gray-200">
            <AlertCircle className="mx-auto text-gray-300 mb-4" size={48} />
            <p className="text-gray-500 font-medium">Nenhum tratamento ativo no momento.</p>
            <p className="text-sm text-gray-400 mt-1">Suas prescrições digitais aparecerão aqui automaticamente.</p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {selectedSchedule && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white w-full max-w-md rounded-[2.5rem] overflow-hidden shadow-2xl"
            >
              <div className="p-8 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Histórico de Doses</h2>
                  <p className="text-sm text-gray-500">{selectedSchedule.medicationName}</p>
                </div>
                <button onClick={() => setSelectedSchedule(null)} className="p-2 hover:bg-white rounded-xl transition-colors">
                  <X size={24} className="text-gray-400" />
                </button>
              </div>
              <div className="p-8 max-h-[50vh] overflow-y-auto space-y-4">
                {selectedSchedule.logs.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">Nenhuma dose registrada ainda.</p>
                ) : (
                  selectedSchedule.logs.slice().reverse().map((log, i) => (
                    <div key={i} className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-green-100 text-green-600 rounded-lg flex items-center justify-center">
                          <CheckCircle2 size={16} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-gray-900">Dose Tomada</p>
                          <p className="text-xs text-gray-500">{log.takenAt.toDate().toLocaleDateString()} às {log.time}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function X({ size, className }: { size: number, className?: string }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}
