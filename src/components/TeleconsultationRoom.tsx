import { motion, AnimatePresence } from 'motion/react';
import { X, Maximize2, Minimize2, Mic, MicOff, Video, VideoOff, PhoneOff, MessageSquare, FileText, User, Activity, ClipboardList, ChevronRight, ChevronLeft } from 'lucide-react';
import { useState, useEffect } from 'react';
import { MedicalRecordModal } from './MedicalRecordModal';
import { ChatRoom } from './ChatRoom';
import { Appointment } from '../types';

interface TeleconsultationRoomProps {
  appointment: Appointment;
  onClose: () => void;
  currentUserId: string;
  currentUserName: string;
}

export function TeleconsultationRoom({ appointment, onClose, currentUserId, currentUserName }: TeleconsultationRoomProps) {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showEHR, setShowEHR] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const roomName = `IDMedic_${appointment.id}`;
  const jitsiUrl = `https://meet.jit.si/${roomName}#config.prejoinPageEnabled=false&interfaceConfig.TOOLBAR_BUTTONS=["microphone","camera","closedcaptions","desktop","fullscreen","fodeviceselection","hangup","profile","info","chat","recording","livestreaming","etherpad","sharedvideo","settings","raisehand","videoquality","filmstrip","invite","feedback","stats","shortcuts","tileview","videobackgroundblur","download","help","mute-everyone","e2ee"]`;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-gray-950 flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-gray-900 border-b border-gray-800 z-10">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-900/20">
            <Video size={20} />
          </div>
          <div>
            <h3 className="text-white font-bold text-sm md:text-base">Teleconsulta Premium</h3>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">
                {currentUserId === appointment.doctorId ? `Paciente: ${appointment.patientName}` : `Médico: ${appointment.doctorName}`}
              </p>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="hidden md:flex items-center gap-2 px-4 py-2 bg-gray-800 text-gray-300 hover:text-white rounded-xl transition-all text-xs font-bold"
          >
            {sidebarOpen ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            {sidebarOpen ? 'Ocultar Painel' : 'Mostrar Painel'}
          </button>
          
          <div className="h-6 w-px bg-gray-800 mx-2" />
          
          <button 
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-all"
          >
            {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
          </button>
          <button 
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Video Area */}
        <div className={`flex-1 bg-black relative flex flex-col transition-all duration-500`}>
          <iframe
            src={jitsiUrl}
            allow="camera; microphone; display-capture; autoplay; clipboard-write"
            className="w-full h-full border-none"
            title="Teleconsultation Room"
          />
          
          {/* Floating Controls */}
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-4 px-8 py-5 bg-gray-900/90 backdrop-blur-2xl rounded-[2.5rem] border border-white/10 shadow-2xl z-20">
            <button 
              onClick={() => setIsMuted(!isMuted)}
              className={`p-4 rounded-2xl transition-all ${isMuted ? 'bg-red-500 text-white' : 'bg-gray-800 text-white hover:bg-gray-700'}`}
            >
              {isMuted ? <MicOff size={24} /> : <Mic size={24} />}
            </button>
            <button 
              onClick={() => setIsVideoOff(!isVideoOff)}
              className={`p-4 rounded-2xl transition-all ${isVideoOff ? 'bg-red-500 text-white' : 'bg-gray-800 text-white hover:bg-gray-700'}`}
            >
              {isVideoOff ? <VideoOff size={24} /> : <Video size={24} />}
            </button>
            
            <div className="w-px h-8 bg-gray-700 mx-2" />
            
            <button 
              onClick={() => setShowChat(true)}
              className="p-4 bg-gray-800 text-white rounded-2xl hover:bg-gray-700 transition-all relative"
            >
              <MessageSquare size={24} />
              <span className="absolute top-3 right-3 w-3 h-3 bg-blue-500 border-2 border-gray-900 rounded-full" />
            </button>

            {currentUserId === appointment.doctorId && (
              <button 
                onClick={() => setShowEHR(true)}
                className="p-4 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-900/20"
              >
                <ClipboardList size={24} />
              </button>
            )}

            <button 
              onClick={onClose}
              className="p-4 bg-red-600 text-white rounded-2xl hover:bg-red-700 transition-all shadow-lg shadow-red-900/40"
            >
              <PhoneOff size={24} />
            </button>
          </div>
        </div>

        {/* Sidebar Panel */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div 
              initial={{ x: 400, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 400, opacity: 0 }}
              className="w-96 bg-gray-900 border-l border-gray-800 flex flex-col hidden lg:flex"
            >
              <div className="p-6 border-b border-gray-800">
                <h4 className="text-white font-bold mb-4 flex items-center gap-2">
                  <User size={18} className="text-blue-400" /> Detalhes da Sessão
                </h4>
                
                <div className="space-y-4">
                  <div className="bg-gray-800/50 p-4 rounded-2xl border border-gray-700">
                    <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">Paciente</p>
                    <p className="text-white font-bold">{appointment.patientName}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[10px] px-2 py-0.5 bg-blue-500/10 text-blue-400 rounded-full border border-blue-500/20">ID: {appointment.patientUid.slice(0, 8)}</span>
                    </div>
                  </div>

                  <div className="bg-gray-800/50 p-4 rounded-2xl border border-gray-700">
                    <p className="text-[10px] text-gray-500 uppercase font-bold tracking-widest mb-1">Motivo da Consulta</p>
                    <p className="text-gray-300 text-sm">{appointment.reason || 'Consulta de rotina'}</p>
                  </div>

                  {currentUserId === appointment.doctorId && (
                    <div className="grid grid-cols-2 gap-3">
                      <button 
                        onClick={() => setShowEHR(true)}
                        className="flex flex-col items-center justify-center p-4 bg-blue-600/10 text-blue-400 rounded-2xl border border-blue-500/20 hover:bg-blue-600/20 transition-all"
                      >
                        <FileText size={20} className="mb-2" />
                        <span className="text-[10px] font-bold uppercase">Abrir PEP</span>
                      </button>
                      <button 
                        className="flex flex-col items-center justify-center p-4 bg-purple-600/10 text-purple-400 rounded-2xl border border-purple-500/20 hover:bg-purple-600/20 transition-all"
                      >
                        <Activity size={20} className="mb-2" />
                        <span className="text-[10px] font-bold uppercase">Sinais Vitais</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 p-6 overflow-y-auto">
                <h4 className="text-white font-bold mb-4 flex items-center gap-2">
                  <MessageSquare size={18} className="text-green-400" /> Chat Rápido
                </h4>
                <div className="h-full max-h-[300px] bg-gray-800/30 rounded-2xl border border-gray-800 p-4 flex flex-col items-center justify-center text-center">
                  <MessageSquare size={32} className="text-gray-700 mb-2" />
                  <p className="text-xs text-gray-500">O chat completo está disponível no botão flutuante.</p>
                </div>
              </div>

              <div className="p-6 bg-gray-950/50 border-t border-gray-800">
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  <ShieldCheck size={16} className="text-green-500" />
                  Protocolo HIPAA/LGPD Ativo
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {showEHR && (
          <MedicalRecordModal 
            appointment={appointment}
            onClose={() => setShowEHR(false)}
          />
        )}
        {showChat && (
          <ChatRoom 
            appointment={appointment}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            onClose={() => setShowChat(false)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ShieldCheck({ size, className }: { size?: number, className?: string }) {
  return (
    <svg 
      width={size || 24} 
      height={size || 24} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
