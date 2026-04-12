import { X, Calendar, Clock, User, Phone, CheckCircle2, Loader2, AlertCircle, Search, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState } from 'react';
import { Lab } from '../types';
import { EXAM_TYPES, EXAM_PREPARATIONS } from '../constants';
import { db, collection, addDoc, Timestamp, handleFirestoreError, OperationType, FirebaseUser } from '../firebase';
import { NotificationService } from '../services/NotificationService';
import { sanitizePhoneNumber, formatDateBR } from '../lib/utils';

interface ExamBookingModalProps {
  lab: Lab | null;
  user: FirebaseUser | null;
  onClose: () => void;
  onSuccess?: (bookingData: any) => void;
}

export function ExamBookingModal({ lab, user, onClose, onSuccess }: ExamBookingModalProps) {
  const [step, setStep] = useState<'details' | 'success'>('details');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState<'real' | 'mocked' | 'error' | null>(null);
  const [apiErrorMessage, setApiErrorMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    examType: '',
    date: '',
    time: '',
    whatsapp: '',
    priority: 'normal' as 'normal' | 'preferential' | 'urgent',
  });
  const [bookingResult, setBookingResult] = useState<any>(null);

  if (!lab) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsSubmitting(true);
    setApiErrorMessage(null);
    try {
      const sanitizedPhone = sanitizePhoneNumber(formData.whatsapp);
      const tenantId = window.location.hostname;
      const protocolNumber = `HM-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}`;
      const roomNumber = `${Math.floor(Math.random() * 12) + 1}`;
      const estimatedDuration = formData.examType.includes('Ressonância') || formData.examType.includes('Tomografia') ? '45 min' : '15 min';
      
      const bookingData = {
        tenantId,
        labId: lab.id,
        labName: lab.name,
        examType: formData.examType,
        date: formData.date,
        time: formData.time,
        patientName: user.displayName || 'Paciente',
        patientUid: user.uid,
        patientWhatsapp: sanitizedPhone,
        status: 'scheduled',
        paymentStatus: 'unpaid',
        price: 150,
        protocolNumber,
        priority: formData.priority,
        estimatedDuration,
        roomNumber,
        trackingHistory: [
          {
            status: 'scheduled',
            timestamp: Timestamp.now(),
            message: 'Exame agendado com sucesso.'
          }
        ],
        createdAt: Timestamp.now()
      };

      setBookingResult(bookingData);
      await addDoc(collection(db, 'exam_bookings'), bookingData);
      
      const preparation = EXAM_PREPARATIONS[formData.examType] || 'Não há preparo específico necessário.';
      const priorityLabel = {
        normal: 'Normal',
        preferential: 'Preferencial',
        urgent: 'Urgente'
      }[formData.priority];

      // Real WhatsApp Notification
      const response = await NotificationService.sendWhatsApp(
        sanitizedPhone, 
        `*✅ AGENDAMENTO CONFIRMADO*

Olá *${user.displayName}*, seu exame foi agendado com sucesso!

🏥 *Laboratório:* ${lab.name}
🧪 *Exame:* ${formData.examType}
📅 *Data:* ${formatDateBR(formData.date)}
🕒 *Horário:* ${formData.time}

🎫 *Protocolo:* ${protocolNumber}
⚖️ *Prioridade:* ${priorityLabel}
⏱️ *Tempo Estimado:* ${estimatedDuration}
🚪 *Consultório:* ${roomNumber}

⚠️ *Preparo:*
${preparation}

📍 *Local:* ${lab.location}

_Apresente seu protocolo na recepção ao chegar. Você receberá atualizações sobre o status do seu exame por aqui!_`
      );

      if (response.status === 'mocked') {
        setNotificationStatus('mocked');
      } else if (response.success) {
        setNotificationStatus('real');
      } else {
        setNotificationStatus('error');
        const errorDetail = response.details?.error || response.details?.message || response.error || 'Erro desconhecido';
        setApiErrorMessage(typeof errorDetail === 'string' ? errorDetail : JSON.stringify(errorDetail));
      }
      
      if (onSuccess) {
        onSuccess({ examType: formData.examType, date: formData.date });
      }

      setStep('success');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'exam_bookings');
    } finally {
      setIsSubmitting(false);
    }
  };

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
        className="relative bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden"
      >
        <AnimatePresence mode="wait">
          {step === 'details' ? (
            <motion.div 
              key="details"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-blue-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white">
                    <Search size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900">Agendar Exame</h3>
                    <p className="text-xs text-gray-500">{lab.name}</p>
                  </div>
                </div>
                <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-100 rounded-full transition-all">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Tipo de Exame</label>
                    <select 
                      required
                      className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                      value={formData.examType}
                      onChange={(e) => setFormData({ ...formData, examType: e.target.value })}
                    >
                      <option value="">Selecione o exame</option>
                      {EXAM_TYPES.map(type => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Data</label>
                      <div className="relative">
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input 
                          type="date" 
                          required
                          className="w-full pl-12 p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                          value={formData.date}
                          onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Horário</label>
                      <div className="relative">
                        <Clock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input 
                          type="time" 
                          required
                          className="w-full pl-12 p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                          value={formData.time}
                          onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">WhatsApp para Rastreamento</label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                      <input 
                        type="tel" 
                        required
                        placeholder="(00) 00000-0000"
                        className="w-full pl-12 p-4 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-2xl text-sm"
                        value={formData.whatsapp}
                        onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Prioridade de Atendimento</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['normal', 'preferential', 'urgent'] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setFormData({ ...formData, priority: p })}
                          className={`py-3 rounded-xl text-xs font-bold border transition-all ${
                            formData.priority === p 
                              ? 'bg-blue-600 border-blue-600 text-white shadow-md' 
                              : 'bg-white border-gray-200 text-gray-500 hover:border-blue-200'
                          }`}
                        >
                          {p === 'normal' ? 'Normal' : p === 'preferential' ? 'Pref.' : 'Urgente'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 className="animate-spin" /> : <CheckCircle2 size={20} />}
                  {isSubmitting ? 'Agendando...' : 'Confirmar Agendamento'}
                </button>
              </form>
            </motion.div>
          ) : (
            <motion.div 
              key="success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-12 text-center space-y-6"
            >
              <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-gray-900">Exame Agendado!</h3>
                <p className="text-gray-500">
                  Seu agendamento para <strong>{formData.examType}</strong> foi realizado com sucesso.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 text-left">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Protocolo</p>
                  <p className="text-sm font-bold text-gray-900">{bookingResult?.protocolNumber}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 text-left">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Consultório</p>
                  <p className="text-sm font-bold text-gray-900">{bookingResult?.roomNumber}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 text-left">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Prioridade</p>
                  <p className="text-sm font-bold text-gray-900 capitalize">{bookingResult?.priority === 'preferential' ? 'Preferencial' : bookingResult?.priority}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 text-left">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Duração Est.</p>
                  <p className="text-sm font-bold text-gray-900">{bookingResult?.estimatedDuration}</p>
                </div>
              </div>

              <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 flex items-start gap-3 text-left">
                <AlertCircle className="text-blue-600 shrink-0" size={20} />
                <div className="space-y-1">
                  <p className="text-xs font-bold text-blue-900">Preparo do Exame:</p>
                  <p className="text-xs text-blue-800 leading-relaxed">
                    {EXAM_PREPARATIONS[formData.examType] || 'Não há preparo específico necessário.'}
                  </p>
                  <p className="text-[10px] text-blue-600 mt-2">
                    {notificationStatus === 'mocked' ? (
                      <span className="text-amber-600 font-bold">
                        Aviso: Notificação simulada. Configure WHATSAPP_API_URL e WHATSAPP_API_KEY nas configurações para envio real.
                      </span>
                    ) : notificationStatus === 'error' ? (
                      <span className="text-red-600 font-bold">
                        Erro ao enviar notificação: {apiErrorMessage || 'Verifique as configurações da API.'}
                      </span>
                    ) : (
                      "Fique atento ao seu WhatsApp! Enviaremos instruções detalhadas e atualizações sobre o seu atendimento."
                    )}
                  </p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="w-full bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-black transition-all"
              >
                Fechar
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
