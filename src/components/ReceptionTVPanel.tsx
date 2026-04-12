import { useState, useEffect, useMemo } from 'react';
import { db, collection, onSnapshot, query, where, orderBy } from '../firebase';
import { Appointment } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { Activity, Bell, Clock, User, LogOut } from 'lucide-react';
import { useBranding } from '../hooks/useBranding';

interface ReceptionTVPanelProps {
  onBack?: () => void;
}

export function ReceptionTVPanel({ onBack }: ReceptionTVPanelProps) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [lastCalled, setLastCalled] = useState<Appointment | null>(null);
  const { config: branding } = useBranding();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const tenantId = window.location.hostname;
    const q = query(
      collection(db, 'appointments'),
      where('tenantId', '==', tenantId),
      where('status', 'in', ['arrived', 'in_progress']),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
      
      // Check if someone was just called (moved to in_progress)
      const newlyCalled = data.find(a => a.status === 'in_progress');
      if (newlyCalled && newlyCalled.id !== lastCalled?.id) {
        setLastCalled(newlyCalled);
        playCallSound();
      }
      
      setAppointments(data);
    });

    return () => unsubscribe();
  }, [lastCalled]);

  const playCallSound = () => {
    const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    audio.play().catch(e => console.log('Audio play blocked:', e));
  };

  const waitingList = useMemo(() => 
    appointments.filter(a => a.status === 'arrived'),
  [appointments]);

  const calledList = useMemo(() => 
    appointments.filter(a => a.status === 'in_progress').slice(0, 5),
  [appointments]);

  return (
    <div className="fixed inset-0 bg-gray-900 text-white z-[100] flex flex-col overflow-hidden font-sans">
      {/* Header */}
      <header className="bg-black/40 backdrop-blur-xl border-b border-white/10 p-8 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Activity size={40} />
          </div>
          <div>
            <h1 className="text-4xl font-black tracking-tighter">{branding?.name || 'IDMedic'}</h1>
            <p className="text-blue-400 font-bold uppercase tracking-widest text-sm">Painel de Atendimento</p>
          </div>
        </div>
        
        <div className="flex items-center gap-12">
          <div className="text-right">
            <p className="text-5xl font-black tabular-nums">
              {currentTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </p>
            <p className="text-gray-400 font-bold uppercase tracking-widest text-sm">
              {currentTime.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}
            </p>
          </div>
          {onBack && (
            <button 
              onClick={onBack}
              className="p-4 bg-white/10 hover:bg-white/20 rounded-2xl transition-all"
            >
              <LogOut size={24} />
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex p-8 gap-8 overflow-hidden">
        {/* Left Side: Called Patients */}
        <div className="flex-[1.5] flex flex-col gap-6">
          <div className="flex items-center gap-3 mb-2">
            <Bell className="text-yellow-400 animate-bounce" size={32} />
            <h2 className="text-3xl font-black uppercase tracking-tight text-yellow-400">Últimos Chamados</h2>
          </div>

          <AnimatePresence mode="popLayout">
            {calledList.length > 0 ? (
              calledList.map((apt, index) => (
                <motion.div
                  key={apt.id}
                  initial={{ opacity: 0, x: -50, scale: 0.9 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  className={`relative overflow-hidden rounded-[3rem] p-10 flex items-center justify-between shadow-2xl ${
                    index === 0 
                      ? 'bg-gradient-to-br from-blue-600 to-indigo-700 border-4 border-white/20' 
                      : 'bg-white/5 border border-white/10'
                  }`}
                >
                  {index === 0 && (
                    <div className="absolute top-0 right-0 p-6">
                      <div className="bg-yellow-400 text-black px-6 py-2 rounded-full font-black text-sm uppercase tracking-widest animate-pulse">
                        Chamando Agora
                      </div>
                    </div>
                  )}
                  
                  <div className="flex items-center gap-8">
                    <div className={`w-24 h-24 rounded-3xl flex items-center justify-center ${index === 0 ? 'bg-white/20' : 'bg-blue-600/20 text-blue-400'}`}>
                      <User size={48} />
                    </div>
                    <div>
                      <h3 className={`font-black tracking-tight ${index === 0 ? 'text-6xl' : 'text-4xl'}`}>
                        {apt.patientName.split(' ')[0]} {apt.patientName.split(' ').slice(-1)}
                      </h3>
                      <p className={`font-bold uppercase tracking-widest mt-2 ${index === 0 ? 'text-blue-200' : 'text-gray-400'}`}>
                        {apt.doctorName} • {apt.specialtyName}
                      </p>
                    </div>
                  </div>

                  <div className="text-center">
                    <p className={`font-bold uppercase tracking-widest mb-2 ${index === 0 ? 'text-blue-200' : 'text-gray-400'}`}>Consultório</p>
                    <div className={`text-8xl font-black tabular-nums ${index === 0 ? 'text-white' : 'text-blue-400'}`}>
                      {apt.roomNumber || '--'}
                    </div>
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="flex-1 flex items-center justify-center border-4 border-dashed border-white/5 rounded-[4rem]">
                <p className="text-gray-500 text-2xl font-bold">Aguardando chamadas...</p>
              </div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Side: Waiting Queue */}
        <div className="flex-1 bg-black/20 rounded-[4rem] p-10 border border-white/5 flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <Clock className="text-blue-400" size={28} />
              <h2 className="text-2xl font-black uppercase tracking-tight">Fila de Espera</h2>
            </div>
            <span className="bg-blue-600/20 text-blue-400 px-4 py-1 rounded-full font-bold text-sm">
              {waitingList.length} Pacientes
            </span>
          </div>

          <div className="flex-1 overflow-hidden">
            <div className="space-y-4">
              {waitingList.map((apt, index) => (
                <motion.div
                  key={apt.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="bg-white/5 p-6 rounded-3xl border border-white/5 flex items-center justify-between group hover:bg-white/10 transition-all"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-gray-800 rounded-xl flex items-center justify-center text-gray-400">
                      <User size={20} />
                    </div>
                    <div>
                      <p className="font-bold text-lg">{apt.patientName.split(' ')[0]} {apt.patientName.split(' ').slice(-1)}</p>
                      <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">{apt.protocolNumber}</p>
                    </div>
                  </div>
                  <div className={`w-3 h-3 rounded-full ${
                    apt.priority === 'emergency' ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' :
                    apt.priority === 'preferential' ? 'bg-blue-500' :
                    'bg-green-500'
                  }`} />
                </motion.div>
              ))}
              {waitingList.length === 0 && (
                <div className="py-20 text-center">
                  <p className="text-gray-600 font-bold">Nenhum paciente aguardando.</p>
                </div>
              )}
            </div>
          </div>

          {/* Footer Info */}
          <div className="mt-8 pt-8 border-t border-white/5 text-center">
            <p className="text-gray-500 text-xs font-bold uppercase tracking-[0.2em]">
              Por favor, aguarde ser chamado pelo painel
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
