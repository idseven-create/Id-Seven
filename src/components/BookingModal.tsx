import { X, Calendar, Clock, User, Mail, Phone, CheckCircle2, ChevronRight, Loader2, AlertCircle, CreditCard, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState, useEffect } from 'react';
import { Doctor, Appointment } from '../types';
import { cn, sanitizePhoneNumber } from '../lib/utils';
import { db, collection, addDoc, Timestamp, FirebaseUser, handleFirestoreError, OperationType, auth, googleProvider, signInWithPopup, query, where, getDocs } from '../firebase';
import { PaymentForm } from './PaymentForm';
import { sendNotification } from './NotificationCenter';
import { NotificationService } from '../services/NotificationService';

interface BookingModalProps {
  doctor: Doctor | null;
  user: FirebaseUser | null;
  onClose: () => void;
  onSuccess?: (appointmentData: any) => void;
}

export function BookingModal({ doctor, user, onClose, onSuccess }: BookingModalProps) {
  const [step, setStep] = useState<'details' | 'payment' | 'success'>('details');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState<'real' | 'mocked' | 'error' | null>(null);
  const [apiErrorMessage, setApiErrorMessage] = useState<string | null>(null);
  const [existingAppointments, setExistingAppointments] = useState<string[]>([]);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.displayName || '',
    email: user?.email || '',
    phone: '',
    date: '',
    time: '',
    clinicId: '',
    clinicName: ''
  });

  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: user.displayName || '',
        email: user.email || ''
      }));
    }
  }, [user]);

  // Fetch existing appointments for the selected doctor and date
  useEffect(() => {
    if (!doctor || !formData.date) return;

    const fetchAvailability = async () => {
      setIsLoadingAvailability(true);
      try {
        const q = query(
          collection(db, 'appointments'),
          where('doctorId', '==', doctor.id),
          where('date', '==', formData.date),
          where('status', 'in', ['pending', 'confirmed'])
        );
        const snapshot = await getDocs(q);
        const occupiedTimes = snapshot.docs.map(doc => (doc.data() as Appointment).time);
        setExistingAppointments(occupiedTimes);
      } catch (error) {
        console.error('Error fetching availability:', error);
      } finally {
        setIsLoadingAvailability(false);
      }
    };

    fetchAvailability();
  }, [doctor, formData.date]);

  if (!doctor) return null;

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Login error:', error);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setStep('payment');
  };

  const handlePaymentSuccess = async () => {
    if (!doctor || !user) return;
    
    setIsSubmitting(true);
    try {
      // Final check for availability before booking
      const q = query(
        collection(db, 'appointments'),
        where('doctorId', '==', doctor.id),
        where('date', '==', formData.date),
        where('time', '==', formData.time),
        where('status', 'in', ['pending', 'confirmed'])
      );
      const snapshot = await getDocs(q);
      
      if (!snapshot.empty) {
        alert('Este horário acabou de ser reservado. Por favor, escolha outro.');
        setStep('details');
        setIsSubmitting(false);
        return;
      }

      const sanitizedPhone = sanitizePhoneNumber(formData.phone);
      const tenantId = window.location.hostname;
      const protocolNumber = `APT-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
      const priority = 'normal';
      const priorityColor = '#3b82f6'; // Blue
      const roomNumber = Math.floor(Math.random() * 20) + 1;
      const estimatedDuration = 30;

      await addDoc(collection(db, 'appointments'), {
        tenantId,
        doctorId: doctor.id,
        doctorName: doctor.name,
        clinicId: formData.clinicId || doctor.clinicIds[0],
        clinicName: formData.clinicName || doctor.clinicNames[0],
        date: formData.date,
        time: formData.time,
        patientName: formData.name,
        patientEmail: formData.email,
        patientPhone: sanitizedPhone,
        patientUid: user.uid,
        status: 'pending',
        paymentStatus: 'paid',
        price: doctor.price,
        teleconsultationLink: `https://meet.google.com/idmedic-${Math.random().toString(36).substring(7)}`,
        protocolNumber,
        priority,
        priorityColor,
        roomNumber: String(roomNumber),
        consultationType: 'presencial',
        estimatedDuration,
        trackingHistory: [{
          status: 'pending',
          timestamp: Timestamp.now(),
          message: 'Agendamento solicitado e aguardando confirmação.'
        }],
        createdAt: Timestamp.now()
      });

      await sendNotification(
        user.uid,
        'Agendamento Solicitado',
        `Sua consulta com ${doctor.name} para o dia ${formData.date} às ${formData.time} foi solicitada com sucesso. Protocolo: ${protocolNumber}`,
        'success'
      );

      // Real WhatsApp Notification
      if (sanitizedPhone) {
        const message = `*✅ AGENDAMENTO CONFIRMADO*

Olá *${formData.name}*, seu agendamento foi realizado com sucesso!

🆔 *Protocolo:* ${protocolNumber}
🚨 *Prioridade:* ${priority.toUpperCase()}
🚪 *Consultório:* ${roomNumber}
👨‍⚕️ *Médico:* ${doctor.name}
🏥 *Unidade:* ${formData.clinicName || doctor.clinicNames[0]}
📅 *Data:* ${formData.date}
⏰ *Horário:* ${formData.time}
⏳ *Tempo Estimado:* ${estimatedDuration} min

Você receberá atualizações em tempo real sobre o status da sua consulta por aqui!`;

        const response = await NotificationService.sendWhatsApp(sanitizedPhone, message);

        if (response.status === 'mocked') {
          setNotificationStatus('mocked');
        } else if (response.success) {
          setNotificationStatus('real');
        } else {
          setNotificationStatus('error');
          const errorDetail = response.details?.error || response.details?.message || response.error || 'Erro desconhecido';
          setApiErrorMessage(typeof errorDetail === 'string' ? errorDetail : JSON.stringify(errorDetail));
        }
      }

      if (onSuccess) {
        onSuccess({ date: formData.date, time: formData.time });
      }

      setStep('success');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'appointments');
    } finally {
      setIsSubmitting(false);
    }
  };

  const availableSlots = doctor.availability.filter(slot => {
    const time = slot.split(', ')[1];
    return !existingAppointments.includes(time);
  });

  return (
    <AnimatePresence>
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
          className="relative bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden"
        >
          {step === 'details' ? (
            <>
              <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-blue-50/50">
                <div className="flex items-center gap-4">
                  <img 
                    src={doctor.imageUrl} 
                    alt={doctor.name}
                    className="w-12 h-12 rounded-xl object-cover border-2 border-white shadow-sm"
                  />
                  <div>
                    <h3 className="font-bold text-gray-900">{doctor.name}</h3>
                    <p className="text-xs text-blue-600 font-semibold">{doctor.specialtyName}</p>
                  </div>
                </div>
                <button onClick={onClose} className="p-2 hover:bg-white rounded-full transition-colors">
                  <X size={20} className="text-gray-400" />
                </button>
              </div>

              {!user ? (
                <div className="p-12 text-center space-y-6">
                  <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto">
                    <User size={32} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Faça login para agendar</h3>
                    <p className="text-sm text-gray-500">
                      Você precisa estar logado para realizar um agendamento e gerenciar suas consultas.
                    </p>
                  </div>
                  <button 
                    onClick={handleLogin}
                    disabled={isLoggingIn}
                    className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
                  >
                    {isLoggingIn ? <Loader2 className="animate-spin" /> : <Icons.Activity size={20} />}
                    {isLoggingIn ? 'Entrando...' : 'Entrar com Google'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="p-6 space-y-6">
                  {/* Clinic Selection */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Unidade de Atendimento</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                      <select 
                        required
                        className="w-full pl-10 pr-4 py-3 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-xl text-sm"
                        value={formData.clinicId}
                        onChange={(e) => {
                          const id = e.target.value;
                          const name = doctor.clinicNames[doctor.clinicIds.indexOf(id)];
                          setFormData({...formData, clinicId: id, clinicName: name});
                        }}
                      >
                        <option value="">Selecione a Unidade</option>
                        {doctor.clinicIds.map((id, i) => (
                          <option key={id} value={id}>{doctor.clinicNames[i]}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Data</label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <select 
                          required
                          className="w-full pl-10 pr-4 py-3 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-xl text-sm"
                          value={formData.date}
                          onChange={(e) => setFormData({...formData, date: e.target.value, time: ''})}
                        >
                          <option value="">Selecione</option>
                          <option>Segunda, 07 Abr</option>
                          <option>Terça, 08 Abr</option>
                          <option>Quarta, 09 Abr</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Horário</label>
                      <div className="relative">
                        <Clock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <select 
                          required
                          disabled={!formData.date || isLoadingAvailability}
                          className="w-full pl-10 pr-4 py-3 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-xl text-sm disabled:opacity-50"
                          value={formData.time}
                          onChange={(e) => setFormData({...formData, time: e.target.value})}
                        >
                          <option value="">{isLoadingAvailability ? 'Carregando...' : 'Selecione'}</option>
                          {availableSlots.map((slot, i) => (
                            <option key={i}>{slot.split(', ')[1]}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Nome Completo</label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input 
                          required
                          type="text"
                          placeholder="Seu nome"
                          className="w-full pl-10 pr-4 py-3 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-xl text-sm"
                          value={formData.name}
                          onChange={(e) => setFormData({...formData, name: e.target.value})}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">E-mail</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input 
                          required
                          type="email"
                          placeholder="seu@email.com"
                          className="w-full pl-10 pr-4 py-3 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-xl text-sm"
                          value={formData.email}
                          onChange={(e) => setFormData({...formData, email: e.target.value})}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Telefone</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input 
                          required
                          type="tel"
                          placeholder="(00) 00000-0000"
                          className="w-full pl-10 pr-4 py-3 bg-gray-50 border-none focus:ring-2 focus:ring-blue-500 rounded-xl text-sm"
                          value={formData.phone}
                          onChange={(e) => setFormData({...formData, phone: e.target.value})}
                        />
                      </div>
                    </div>
                  </div>

                  <button 
                    type="submit"
                    disabled={isSubmitting || !formData.time}
                    className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 className="animate-spin" /> : <CreditCard size={20} />}
                    {isSubmitting ? 'Processando...' : 'Ir para Pagamento'}
                  </button>
                </form>
              )}
            </>
          ) : step === 'payment' ? (
            <div className="p-8">
              <PaymentForm 
                amount={doctor.price}
                onSuccess={handlePaymentSuccess}
                onCancel={() => setStep('details')}
              />
            </div>
          ) : (
            <div className="p-12 text-center space-y-6">
              <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 size={40} />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-gray-900 mb-2">Agendamento Solicitado!</h3>
                <p className="text-gray-600 mb-4">
                  Enviamos um e-mail de confirmação para <span className="font-semibold">{formData.email}</span>. 
                  O Dr(a). {doctor.name} entrará em contato em breve.
                </p>
                {notificationStatus === 'mocked' && (
                  <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 text-amber-800 text-xs text-left">
                    <span className="font-bold">
                      Aviso: Notificação simulada. Configure WHATSAPP_API_URL e WHATSAPP_API_KEY nas configurações para envio real.
                    </span>
                  </div>
                )}
                {notificationStatus === 'error' && (
                  <div className="bg-red-50 p-4 rounded-2xl border border-red-100 text-red-800 text-xs text-left">
                    <p className="font-bold mb-1">Erro de Notificação:</p>
                    {apiErrorMessage || 'Ocorreu um erro ao tentar enviar a mensagem de WhatsApp. Verifique os logs do servidor.'}
                  </div>
                )}
              </div>
              <button 
                onClick={onClose}
                className="w-full bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-black transition-all"
              >
                Fechar
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

import * as Icons from 'lucide-react';

