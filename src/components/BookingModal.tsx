import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X, Calendar, Clock, Video, Stethoscope, ChevronRight, MapPin, CreditCard,
  Shield, CheckCircle, AlertCircle, Phone, User, Mail, Building2,
  ChevronLeft, Heart, Star, DollarSign, Loader2, Info, Hash
} from 'lucide-react';
import { Doctor, UserProfile } from '../types';
import { db, collection, addDoc, Timestamp, FirebaseUser } from '../firebase';
import { cn, formatDateBR } from '../lib/utils';

interface BookingModalProps {
  doctor: Doctor;
  user: FirebaseUser | null;
  userProfile: UserProfile | null;
  onClose: () => void;
  onPayment: (amount: number, title: string, subtitle: string, onSuccess: () => void) => void;
}

type BookingStep = 'type' | 'datetime' | 'info' | 'payment' | 'confirm';

const TIMES = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30'
];

const INSURANCE_PLANS = [
  'Amil', 'Bradesco Saúde', 'SulAmérica', 'Unimed', 'Notre Dame Intermédica',
  'Porto Seguro Saúde', 'Hapvida', 'São Francisco Saúde', 'CASSI', 'Mediservice',
  'Outro convênio', 'Particular (sem convênio)'
];

function getNext14Days() {
  const days: Date[] = [];
  const today = new Date();
  for (let i = 1; i <= 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    if (d.getDay() !== 0) days.push(d);
  }
  return days;
}

const DAYS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export function BookingModal({ doctor, user, userProfile, onClose, onPayment }: BookingModalProps) {
  const [step, setStep] = useState<BookingStep>('type');
  const [consultationType, setConsultationType] = useState<'presencial' | 'telemedicina'>('presencial');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState('');
  const [reason, setReason] = useState('');
  const [patientName, setPatientName] = useState(userProfile?.name || user?.displayName || '');
  const [patientEmail, setPatientEmail] = useState(userProfile?.email || user?.email || '');
  const [patientPhone, setPatientPhone] = useState(userProfile?.phone || '');
  const [patientCpf, setPatientCpf] = useState(userProfile?.cpf || '');
  const [paymentMethod, setPaymentMethod] = useState<'online' | 'local' | 'insurance'>('online');
  const [insuranceName, setInsuranceName] = useState('');
  const [insuranceId, setInsuranceId] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [bookingDone, setBookingDone] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [protocolNumber, setProtocolNumber] = useState('');

  const price = consultationType === 'telemedicina' && doctor.teleconsultationPrice
    ? doctor.teleconsultationPrice
    : doctor.price;

  const availableDays = getNext14Days();

  const canProceedToDatetime = true;
  const canProceedToInfo = selectedDate && selectedTime;
  const canProceedToPayment = patientName && patientEmail && patientPhone;

  const handleBook = async () => {
    if (!user || !selectedDate || !selectedTime) return;
    setIsBooking(true);
    setBookingError('');

    const doBook = async () => {
      const proto = `IDM-${Date.now().toString().slice(-8).toUpperCase()}`;
      setProtocolNumber(proto);

      await addDoc(collection(db, 'appointments'), {
        tenantId: window.location.hostname,
        doctorId: doctor.id,
        doctorName: doctor.name,
        doctorUid: doctor.id,
        patientUid: user.uid,
        patientName,
        patientEmail,
        patientPhone,
        patientCpf,
        specialtyName: doctor.specialtyName,
        clinicId: doctor.clinicIds?.[0] || '',
        clinicName: doctor.clinicNames?.[0] || '',
        location: doctor.location,
        date: selectedDate.toISOString().split('T')[0],
        time: selectedTime,
        consultationType,
        reason,
        status: paymentMethod === 'online' ? 'confirmed' : 'pending',
        paymentStatus: paymentMethod === 'online' ? 'paid' : 'unpaid',
        price,
        insuranceName: paymentMethod === 'insurance' ? insuranceName : '',
        insuranceId: paymentMethod === 'insurance' ? insuranceId : '',
        protocolNumber: proto,
        priority: 'normal',
        trackingHistory: [{
          status: 'created',
          timestamp: Timestamp.now(),
          message: 'Consulta agendada com sucesso',
        }],
        createdAt: Timestamp.now(),
      });

      setIsBooking(false);
      setBookingDone(true);
      setStep('confirm');
    };

    try {
      if (paymentMethod === 'online') {
        onPayment(price, `Consulta com ${doctor.name}`, `${DAYS_PT[selectedDate.getDay()]}, ${selectedDate.getDate()} de ${MONTHS_PT[selectedDate.getMonth()]} às ${selectedTime}`, doBook);
        setIsBooking(false);
      } else {
        await doBook();
      }
    } catch (err: any) {
      setIsBooking(false);
      setBookingError(err.message || 'Erro ao agendar. Tente novamente.');
    }
  };

  const steps = [
    { id: 'type', label: 'Tipo' },
    { id: 'datetime', label: 'Data' },
    { id: 'info', label: 'Dados' },
    { id: 'payment', label: 'Pagamento' },
  ];
  const stepIndex = ['type', 'datetime', 'info', 'payment', 'confirm'].indexOf(step);

  return (
    <AnimatePresence>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
        <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 60 }}
          className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[95vh] flex flex-col">

          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-gray-100 flex-shrink-0">
            <div className="flex items-center gap-3">
              {step !== 'type' && step !== 'confirm' && (
                <button onClick={() => {
                  if (step === 'datetime') setStep('type');
                  else if (step === 'info') setStep('datetime');
                  else if (step === 'payment') setStep('info');
                }} className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors">
                  <ChevronLeft size={18} className="text-gray-600" />
                </button>
              )}
              <div>
                <h2 className="font-bold text-gray-900">
                  {step === 'confirm' ? 'Consulta Agendada!' : 'Agendar Consulta'}
                </h2>
                <p className="text-sm text-gray-500">Dr. {doctor.name} · {doctor.specialtyName}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
              <X size={20} className="text-gray-500" />
            </button>
          </div>

          {/* Progress bar */}
          {step !== 'confirm' && (
            <div className="px-5 pt-4 flex-shrink-0">
              <div className="flex items-center gap-2">
                {steps.map((s, i) => (
                  <div key={s.id} className="flex items-center flex-1">
                    <div className={cn('w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-all',
                      i < stepIndex ? 'bg-[#007e65] text-white' :
                      i === stepIndex ? 'bg-[#007e65] text-white ring-4 ring-[#007e65]/20' :
                      'bg-gray-100 text-gray-400')}>
                      {i < stepIndex ? <CheckCircle size={13} /> : i + 1}
                    </div>
                    {i < steps.length - 1 && (
                      <div className={cn('flex-1 h-0.5 mx-1', i < stepIndex ? 'bg-[#007e65]' : 'bg-gray-200')} />
                    )}
                  </div>
                ))}
              </div>
              <div className="flex justify-between mt-1">
                {steps.map(s => (
                  <span key={s.id} className="text-xs text-gray-500 flex-1 text-center first:text-left last:text-right">{s.label}</span>
                ))}
              </div>
            </div>
          )}

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5">

            {/* STEP 1: Type */}
            {step === 'type' && (
              <div className="space-y-4">
                {/* Doctor card */}
                <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl">
                  <img src={doctor.imageUrl} alt={doctor.name} className="w-14 h-14 rounded-xl object-cover" />
                  <div>
                    <p className="font-bold text-gray-900">{doctor.name}</p>
                    <p className="text-sm text-gray-500">{doctor.specialtyName}</p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <Star size={12} className="text-yellow-400 fill-yellow-400" />
                      <span className="text-xs font-medium text-gray-600">{doctor.rating} ({doctor.reviewCount} avaliações)</span>
                    </div>
                  </div>
                </div>

                <div>
                  <p className="font-semibold text-gray-900 mb-3">Tipo de Consulta</p>
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setConsultationType('presencial')}
                      className={cn('p-4 rounded-2xl border-2 text-left transition-all',
                        consultationType === 'presencial' ? 'border-[#007e65] bg-[#007e65]/5' : 'border-gray-200 hover:border-gray-300')}>
                      <MapPin size={22} className={consultationType === 'presencial' ? 'text-[#007e65]' : 'text-gray-400'} />
                      <p className="font-bold text-gray-900 mt-2">Presencial</p>
                      <p className="text-xs text-gray-500 mt-0.5">{doctor.location}</p>
                      <p className="font-bold text-[#007e65] mt-2">R$ {doctor.price}</p>
                    </button>
                    <button onClick={() => setConsultationType('telemedicina')}
                      className={cn('p-4 rounded-2xl border-2 text-left transition-all',
                        consultationType === 'telemedicina' ? 'border-blue-500 bg-blue-50/50' : 'border-gray-200 hover:border-gray-300')}>
                      <Video size={22} className={consultationType === 'telemedicina' ? 'text-blue-500' : 'text-gray-400'} />
                      <p className="font-bold text-gray-900 mt-2">Telemedicina</p>
                      <p className="text-xs text-gray-500 mt-0.5">Vídeo em HD</p>
                      <p className="font-bold text-blue-600 mt-2">R$ {doctor.teleconsultationPrice || doctor.price}</p>
                    </button>
                  </div>
                </div>

                {doctor.services && doctor.services.length > 0 && (
                  <div>
                    <p className="font-semibold text-gray-900 mb-2 text-sm">Procedimentos disponíveis</p>
                    <div className="flex flex-wrap gap-2">
                      {doctor.services.map(s => (
                        <span key={s} className="px-3 py-1 bg-[#007e65]/10 text-[#007e65] rounded-full text-xs font-medium">{s}</span>
                      ))}
                    </div>
                  </div>
                )}

                <button onClick={() => setStep('datetime')}
                  className="w-full py-3.5 bg-[#007e65] text-white rounded-2xl font-bold hover:bg-[#006354] flex items-center justify-center gap-2 transition-colors">
                  Continuar <ChevronRight size={18} />
                </button>
              </div>
            )}

            {/* STEP 2: Date & Time */}
            {step === 'datetime' && (
              <div className="space-y-5">
                <div>
                  <p className="font-semibold text-gray-900 mb-3">Escolha a Data</p>
                  <div className="grid grid-cols-4 gap-2">
                    {availableDays.map(day => (
                      <button key={day.toISOString()} onClick={() => setSelectedDate(day)}
                        className={cn('p-2.5 rounded-xl text-center transition-all border',
                          selectedDate?.toDateString() === day.toDateString()
                            ? 'bg-[#007e65] text-white border-[#007e65] shadow-md'
                            : 'bg-white border-gray-200 hover:border-[#007e65]/50 hover:bg-[#007e65]/5')}>
                        <div className="text-xs font-medium">{DAYS_PT[day.getDay()]}</div>
                        <div className="text-base font-bold mt-0.5">{day.getDate()}</div>
                        <div className="text-xs">{MONTHS_PT[day.getMonth()]}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {selectedDate && (
                  <div>
                    <p className="font-semibold text-gray-900 mb-3">Horário Disponível</p>
                    <div className="grid grid-cols-4 gap-2">
                      {TIMES.map(time => (
                        <button key={time} onClick={() => setSelectedTime(time)}
                          className={cn('py-2.5 rounded-xl text-sm font-medium transition-all border',
                            selectedTime === time
                              ? 'bg-[#007e65] text-white border-[#007e65]'
                              : 'bg-white border-gray-200 hover:border-[#007e65]/50')}>
                          {time}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button onClick={() => canProceedToInfo && setStep('info')} disabled={!canProceedToInfo}
                  className="w-full py-3.5 bg-[#007e65] text-white rounded-2xl font-bold hover:bg-[#006354] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors">
                  Continuar <ChevronRight size={18} />
                </button>
              </div>
            )}

            {/* STEP 3: Patient Info */}
            {step === 'info' && (
              <div className="space-y-4">
                <p className="font-semibold text-gray-900">Seus Dados</p>

                {[
                  { label: 'Nome completo *', value: patientName, onChange: setPatientName, icon: User, placeholder: 'João da Silva' },
                  { label: 'E-mail *', value: patientEmail, onChange: setPatientEmail, icon: Mail, type: 'email', placeholder: 'joao@email.com' },
                  { label: 'Telefone *', value: patientPhone, onChange: setPatientPhone, icon: Phone, type: 'tel', placeholder: '(11) 99999-9999' },
                  { label: 'CPF', value: patientCpf, onChange: setPatientCpf, icon: Hash, placeholder: '000.000.000-00' },
                ].map(f => (
                  <div key={f.label}>
                    <label className="text-sm font-medium text-gray-700 block mb-1">{f.label}</label>
                    <div className="relative">
                      <f.icon size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        value={f.value}
                        type={f.type || 'text'}
                        placeholder={f.placeholder}
                        onChange={e => f.onChange(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]"
                      />
                    </div>
                  </div>
                ))}

                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">Motivo da Consulta</label>
                  <textarea value={reason} onChange={e => setReason(e.target.value)}
                    placeholder="Descreva brevemente o motivo da consulta..."
                    rows={2}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65] resize-none" />
                </div>

                <button onClick={() => canProceedToPayment && setStep('payment')} disabled={!canProceedToPayment}
                  className="w-full py-3.5 bg-[#007e65] text-white rounded-2xl font-bold hover:bg-[#006354] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors">
                  Continuar <ChevronRight size={18} />
                </button>
              </div>
            )}

            {/* STEP 4: Payment */}
            {step === 'payment' && (
              <div className="space-y-5">
                {/* Summary */}
                <div className="bg-gray-50 rounded-2xl p-4">
                  <p className="font-semibold text-gray-900 mb-3">Resumo da Consulta</p>
                  <div className="space-y-2">
                    {[
                      { label: 'Médico', value: doctor.name },
                      { label: 'Especialidade', value: doctor.specialtyName },
                      { label: 'Tipo', value: consultationType === 'telemedicina' ? '📹 Telemedicina' : '🏥 Presencial' },
                      { label: 'Data', value: selectedDate ? `${formatDateBR(selectedDate.toISOString().split('T')[0])} às ${selectedTime}` : '' },
                      { label: 'Valor', value: `R$ ${price}`, bold: true, color: 'text-[#007e65]' },
                    ].map(item => (
                      <div key={item.label} className="flex justify-between text-sm">
                        <span className="text-gray-500">{item.label}</span>
                        <span className={cn('font-medium', item.bold ? item.color : 'text-gray-900')}>{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="font-semibold text-gray-900 mb-3">Forma de Pagamento</p>
                  <div className="space-y-2">
                    {[
                      { id: 'online', label: 'Cartão Online', desc: 'Pague agora com segurança via Stripe', icon: CreditCard, color: 'text-blue-600' },
                      { id: 'insurance', label: 'Convênio', desc: 'Pague via plano de saúde', icon: Shield, color: 'text-green-600' },
                      { id: 'local', label: 'Pagar na Clínica', desc: 'Pague diretamente no consultório', icon: Building2, color: 'text-gray-600' },
                    ].map(pm => (
                      <button key={pm.id} onClick={() => setPaymentMethod(pm.id as any)}
                        className={cn('w-full flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all text-left',
                          paymentMethod === pm.id ? 'border-[#007e65] bg-[#007e65]/5' : 'border-gray-200 hover:border-gray-300')}>
                        <pm.icon size={20} className={pm.color} />
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 text-sm">{pm.label}</p>
                          <p className="text-xs text-gray-500">{pm.desc}</p>
                        </div>
                        <div className={cn('w-4 h-4 rounded-full border-2 flex items-center justify-center',
                          paymentMethod === pm.id ? 'border-[#007e65]' : 'border-gray-300')}>
                          {paymentMethod === pm.id && <div className="w-2 h-2 bg-[#007e65] rounded-full" />}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'insurance' && (
                  <div className="space-y-3">
                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1">Convênio *</label>
                      <select value={insuranceName} onChange={e => setInsuranceName(e.target.value)}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]">
                        <option value="">Selecione o convênio...</option>
                        {INSURANCE_PLANS.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1">Número da Carteirinha</label>
                      <input value={insuranceId} onChange={e => setInsuranceId(e.target.value)}
                        placeholder="0000000000000"
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                    </div>
                  </div>
                )}

                {bookingError && (
                  <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                    <AlertCircle size={15} />
                    {bookingError}
                  </div>
                )}

                <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl text-xs text-blue-700">
                  <Shield size={14} />
                  Seus dados são protegidos por criptografia SSL. Pagamentos processados com segurança via Stripe.
                </div>

                <button onClick={handleBook} disabled={isBooking || (paymentMethod === 'insurance' && !insuranceName)}
                  className="w-full py-3.5 bg-[#007e65] text-white rounded-2xl font-bold hover:bg-[#006354] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors">
                  {isBooking ? (
                    <><Loader2 size={18} className="animate-spin" />Processando...</>
                  ) : (
                    <>{paymentMethod === 'online' ? <CreditCard size={18} /> : <CheckCircle size={18} />}
                    {paymentMethod === 'online' ? `Pagar R$ ${price}` : 'Confirmar Agendamento'}</>
                  )}
                </button>
              </div>
            )}

            {/* STEP 5: Confirm */}
            {step === 'confirm' && (
              <div className="text-center py-4">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', duration: 0.5 }}
                  className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle size={40} className="text-green-600" />
                </motion.div>
                <h3 className="text-2xl font-bold text-gray-900 mb-2">Consulta Agendada!</h3>
                <p className="text-gray-500 mb-5">
                  Você receberá uma confirmação por e-mail e WhatsApp
                </p>

                <div className="bg-gray-50 rounded-2xl p-5 text-left space-y-3 mb-5">
                  <p className="font-semibold text-gray-900 text-center mb-4">Resumo do Agendamento</p>
                  {[
                    { label: '🩺 Médico', value: doctor.name },
                    { label: '📅 Data', value: selectedDate ? `${DAYS_PT[selectedDate.getDay()]}, ${selectedDate.getDate()} de ${MONTHS_PT[selectedDate.getMonth()]}` : '' },
                    { label: '⏰ Horário', value: selectedTime },
                    { label: '📍 Tipo', value: consultationType === 'telemedicina' ? 'Telemedicina (vídeo)' : 'Presencial' },
                    ...(protocolNumber ? [{ label: '🔖 Protocolo', value: protocolNumber }] : []),
                  ].map(item => (
                    <div key={item.label} className="flex justify-between text-sm">
                      <span className="text-gray-500">{item.label}</span>
                      <span className="font-medium text-gray-900">{item.value}</span>
                    </div>
                  ))}
                </div>

                {consultationType === 'telemedicina' && (
                  <div className="flex items-start gap-3 p-4 bg-blue-50 rounded-2xl text-left mb-5">
                    <Video size={18} className="text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-blue-900 text-sm">Consulta por Vídeo</p>
                      <p className="text-blue-700 text-xs mt-1">O link de acesso aparecerá no seu portal do paciente no dia da consulta.</p>
                    </div>
                  </div>
                )}

                <button onClick={onClose}
                  className="w-full py-3.5 bg-[#007e65] text-white rounded-2xl font-bold hover:bg-[#006354] transition-colors">
                  Ir para Meu Portal
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
