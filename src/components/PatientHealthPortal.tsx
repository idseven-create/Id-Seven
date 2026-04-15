import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar, Clock, User, FileText, Star, Video, Activity, TrendingUp,
  ChevronRight, Bell, Settings, LogOut, Heart, Pill, FlaskConical,
  CheckCircle, AlertCircle, X, Plus, MessageSquare, Download, Eye,
  MapPin, Phone, Edit3, Save, Loader2, Upload, Shield, Stethoscope,
  ChevronDown, ChevronUp, ArrowRight, DollarSign, RefreshCw, Hash,
  BarChart3, Weight, Ruler, Droplets, Thermometer, Camera
} from 'lucide-react';
import { Appointment, UserProfile, ExamBooking, MedicalRecord } from '../types';
import { FirebaseUser } from '../firebase';
import { db, collection, query, where, orderBy, onSnapshot, Timestamp, doc, updateDoc, addDoc } from '../firebase';
import { formatDateBR, cn } from '../lib/utils';

interface PatientHealthPortalProps {
  user: any;
  userProfile: UserProfile | null;
  appointments: Appointment[];
  examBookings: ExamBooking[];
  onBookAppointment: () => void;
  onPayment: (amount: number, title: string, subtitle: string, onSuccess: () => void) => void;
  onOpenChat: (appt: Appointment) => void;
  onOpenCall: (appt: Appointment) => void;
  onOpenReview: (appt: Appointment) => void;
  onOpenHistory: () => void;
  onOpenExamTracking: (booking: ExamBooking) => void;
  onTrackAppointment: (appt: Appointment) => void;
}

type PortalTab = 'overview' | 'appointments' | 'exams' | 'health' | 'medications' | 'profile';

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pendente', color: 'bg-yellow-100 text-yellow-700' },
  confirmed: { label: 'Confirmado', color: 'bg-blue-100 text-blue-700' },
  arrived: { label: 'Chegou', color: 'bg-purple-100 text-purple-700' },
  in_progress: { label: 'Em atendimento', color: 'bg-orange-100 text-orange-700' },
  completed: { label: 'Concluído', color: 'bg-green-100 text-green-700' },
  cancelled: { label: 'Cancelado', color: 'bg-red-100 text-red-700' },
  no_show: { label: 'Não compareceu', color: 'bg-gray-100 text-gray-700' },
};

export function PatientHealthPortal({
  user, userProfile, appointments, examBookings,
  onBookAppointment, onPayment, onOpenChat, onOpenCall, onOpenReview,
  onOpenHistory, onOpenExamTracking, onTrackAppointment
}: PatientHealthPortalProps) {
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>([]);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    phone: userProfile?.phone || '',
    birthDate: userProfile?.birthDate || '',
    cpf: userProfile?.cpf || '',
    bloodType: userProfile?.bloodType || '',
    height: userProfile?.height || '',
    weight: userProfile?.weight || '',
    allergies: userProfile?.allergies?.join(', ') || '',
    medications: userProfile?.medications?.join(', ') || '',
    address: userProfile?.address || {},
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [newWeight, setNewWeight] = useState('');
  const [showWeightEntry, setShowWeightEntry] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'medical_records'),
      where('patientUid', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, snap => setMedicalRecords(snap.docs.map(d => ({ id: d.id, ...d.data() } as MedicalRecord))));
  }, [user]);

  const upcomingAppts = appointments.filter(a => ['pending', 'confirmed', 'arrived', 'in_progress'].includes(a.status));
  const pastAppts = appointments.filter(a => ['completed', 'cancelled', 'no_show'].includes(a.status));
  const pendingReviews = pastAppts.filter(a => a.status === 'completed' && !a.reviewId);
  const pendingPayments = appointments.filter(a => a.paymentStatus === 'unpaid' && a.status !== 'cancelled');

  const handleSaveProfile = async () => {
    if (!user) return;
    setIsSavingProfile(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        phone: profileForm.phone,
        birthDate: profileForm.birthDate,
        cpf: profileForm.cpf,
        bloodType: profileForm.bloodType,
        height: Number(profileForm.height) || null,
        weight: Number(profileForm.weight) || null,
        allergies: profileForm.allergies.split(',').map(s => s.trim()).filter(Boolean),
        medications: profileForm.medications.split(',').map(s => s.trim()).filter(Boolean),
        updatedAt: Timestamp.now()
      });
      setIsEditingProfile(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAddWeight = async () => {
    if (!user || !newWeight) return;
    const weight = Number(newWeight);
    if (isNaN(weight) || weight <= 0) return;
    try {
      const history = [
        ...(userProfile?.weightHistory || []),
        { date: new Date().toISOString().split('T')[0], value: weight }
      ];
      await updateDoc(doc(db, 'users', user.uid), {
        weight, weightHistory: history, updatedAt: Timestamp.now()
      });
      setNewWeight('');
      setShowWeightEntry(false);
    } catch (err) {
      console.error(err);
    }
  };

  const tabs: { id: PortalTab; label: string; icon: any; badge?: number }[] = [
    { id: 'overview', label: 'Resumo', icon: Activity },
    { id: 'appointments', label: 'Consultas', icon: Calendar, badge: upcomingAppts.length || undefined },
    { id: 'exams', label: 'Exames', icon: FlaskConical },
    { id: 'health', label: 'Saúde', icon: Heart },
    { id: 'medications', label: 'Medicamentos', icon: Pill },
    { id: 'profile', label: 'Perfil', icon: User },
  ];

  const bmi = userProfile?.height && userProfile?.weight
    ? (userProfile.weight / Math.pow(userProfile.height / 100, 2)).toFixed(1)
    : null;

  const bmiCategory = bmi ? (
    Number(bmi) < 18.5 ? { label: 'Abaixo do peso', color: 'text-yellow-600' } :
    Number(bmi) < 25 ? { label: 'Peso normal', color: 'text-green-600' } :
    Number(bmi) < 30 ? { label: 'Sobrepeso', color: 'text-orange-600' } :
    { label: 'Obesidade', color: 'text-red-600' }
  ) : null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#007e65] to-[#004d40] text-white py-8 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-4">
            <img
              src={user?.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(userProfile?.name || 'P')}&background=006354&color=fff&size=80`}
              alt={userProfile?.name}
              className="w-16 h-16 rounded-full border-2 border-white/30 object-cover"
            />
            <div className="flex-1">
              <h1 className="text-2xl font-bold">Olá, {userProfile?.name?.split(' ')[0]}!</h1>
              <p className="text-white/80 text-sm">
                {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              {pendingReviews.length > 0 && (
                <div className="flex items-center gap-1.5 bg-yellow-400/20 border border-yellow-400/30 px-3 py-1.5 rounded-full text-sm text-yellow-200">
                  <Star size={13} />
                  {pendingReviews.length} avaliação pendente
                </div>
              )}
              {pendingPayments.length > 0 && (
                <div className="flex items-center gap-1.5 bg-red-400/20 border border-red-400/30 px-3 py-1.5 rounded-full text-sm text-red-200">
                  <DollarSign size={13} />
                  {pendingPayments.length} pagamento(s) pendente
                </div>
              )}
            </div>
          </div>

          {/* Quick stats */}
          <div className="grid grid-cols-3 gap-4 mt-6">
            {[
              { label: 'Próximas', value: upcomingAppts.length, icon: Calendar },
              { label: 'Realizadas', value: pastAppts.filter(a => a.status === 'completed').length, icon: CheckCircle },
              { label: 'Exames', value: examBookings.length, icon: FlaskConical },
            ].map((s, i) => (
              <div key={i} className="bg-white/10 backdrop-blur-sm rounded-xl p-3 text-center border border-white/20">
                <s.icon size={18} className="mx-auto mb-1 text-white/80" />
                <div className="text-xl font-bold">{s.value}</div>
                <div className="text-xs text-white/70">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex gap-1 overflow-x-auto scrollbar-hide py-1">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors relative',
                  activeTab === tab.id
                    ? 'text-[#007e65] border-b-2 border-[#007e65]'
                    : 'text-gray-500 hover:text-gray-800'
                )}
              >
                <tab.icon size={16} />
                {tab.label}
                {tab.badge && (
                  <span className="bg-[#007e65] text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">{tab.badge}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-6">

        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            {/* Quick Action */}
            <button onClick={onBookAppointment}
              className="w-full flex items-center gap-4 bg-gradient-to-r from-[#007e65] to-[#00a080] text-white rounded-2xl p-5 shadow-lg hover:shadow-xl transition-all">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <Plus size={24} />
              </div>
              <div className="text-left">
                <p className="font-bold text-lg">Agendar Consulta</p>
                <p className="text-white/80 text-sm">Encontre o médico ideal</p>
              </div>
              <ChevronRight size={20} className="ml-auto" />
            </button>

            {/* Next appointment */}
            {upcomingAppts.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-50 flex items-center justify-between">
                  <h3 className="font-bold text-gray-900">Próxima Consulta</h3>
                  <button onClick={() => setActiveTab('appointments')} className="text-sm text-[#007e65] hover:underline">Ver todas →</button>
                </div>
                {(() => {
                  const next = upcomingAppts[0];
                  const status = STATUS_LABELS[next.status];
                  return (
                    <div className="p-4">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 bg-[#007e65]/10 rounded-xl flex items-center justify-center">
                          <Stethoscope size={22} className="text-[#007e65]" />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-bold text-gray-900">{next.doctorName}</h4>
                          <p className="text-sm text-gray-500">{next.specialtyName}</p>
                          <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
                            <span className="flex items-center gap-1"><Calendar size={13} />{formatDateBR(next.date)}</span>
                            <span className="flex items-center gap-1"><Clock size={13} />{next.time}</span>
                            <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', status.color)}>{status.label}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-4">
                        {next.consultationType === 'telemedicina' && ['confirmed', 'arrived', 'in_progress'].includes(next.status) && (
                          <button onClick={() => onOpenCall(next)}
                            className="flex items-center gap-2 px-4 py-2 bg-[#007e65] text-white rounded-xl text-sm font-medium hover:bg-[#006354]">
                            <Video size={15} /> Entrar na Consulta
                          </button>
                        )}
                        <button onClick={() => onOpenChat(next)}
                          className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200">
                          <MessageSquare size={15} /> Chat
                        </button>
                        <button onClick={() => onTrackAppointment(next)}
                          className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200">
                          <MapPin size={15} /> Rastrear
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Pending reviews */}
            {pendingReviews.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4">
                <h3 className="font-bold text-yellow-900 mb-3 flex items-center gap-2">
                  <Star size={16} className="text-yellow-500" />
                  Avalie suas consultas recentes
                </h3>
                <div className="space-y-2">
                  {pendingReviews.slice(0, 2).map(appt => (
                    <div key={appt.id} className="flex items-center gap-3 bg-white rounded-xl p-3">
                      <div className="flex-1">
                        <p className="font-medium text-sm text-gray-900">{appt.doctorName}</p>
                        <p className="text-xs text-gray-500">{formatDateBR(appt.date)}</p>
                      </div>
                      <button onClick={() => onOpenReview(appt)}
                        className="px-3 py-1.5 bg-yellow-400 text-yellow-900 rounded-lg text-xs font-bold hover:bg-yellow-500">
                        Avaliar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Health summary */}
            {(userProfile?.bloodType || userProfile?.allergies?.length || bmi) && (
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-gray-900">Minha Saúde</h3>
                  <button onClick={() => setActiveTab('health')} className="text-sm text-[#007e65] hover:underline">Ver detalhes →</button>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Tipo Sanguíneo', value: userProfile?.bloodType || '—', icon: Droplets, color: 'text-red-500 bg-red-50' },
                    { label: 'IMC', value: bmi ? `${bmi}` : '—', icon: BarChart3, color: 'text-blue-500 bg-blue-50', sub: bmiCategory?.label },
                    { label: 'Peso', value: userProfile?.weight ? `${userProfile.weight} kg` : '—', icon: Weight, color: 'text-green-500 bg-green-50' },
                  ].map((item, i) => (
                    <div key={i} className="text-center p-3 bg-gray-50 rounded-xl">
                      <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center mx-auto mb-2', item.color.split(' ')[1])}>
                        <item.icon size={16} className={item.color.split(' ')[0]} />
                      </div>
                      <p className="font-bold text-gray-900">{item.value}</p>
                      <p className="text-xs text-gray-500">{item.sub || item.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* APPOINTMENTS */}
        {activeTab === 'appointments' && (
          <div className="space-y-4">
            <div className="flex gap-3">
              <button onClick={onBookAppointment}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#007e65] text-white rounded-xl text-sm font-medium hover:bg-[#006354]">
                <Plus size={16} /> Nova Consulta
              </button>
            </div>

            {upcomingAppts.length > 0 && (
              <div>
                <h3 className="font-bold text-gray-900 mb-3">Próximas Consultas</h3>
                <div className="space-y-3">
                  {upcomingAppts.map(appt => {
                    const status = STATUS_LABELS[appt.status];
                    return (
                      <motion.div key={appt.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                        className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
                        <div className="flex items-start gap-4">
                          <div className="w-12 h-12 bg-[#007e65]/10 rounded-xl flex items-center justify-center flex-shrink-0">
                            <Stethoscope size={22} className="text-[#007e65]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-bold text-gray-900">{appt.doctorName}</h4>
                                <p className="text-sm text-gray-500">{appt.specialtyName}</p>
                              </div>
                              <span className={cn('px-2 py-1 rounded-full text-xs font-medium flex-shrink-0', status.color)}>{status.label}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-gray-500">
                              <span className="flex items-center gap-1"><Calendar size={13} />{formatDateBR(appt.date)}</span>
                              <span className="flex items-center gap-1"><Clock size={13} />{appt.time}</span>
                              <span className="flex items-center gap-1">
                                {appt.consultationType === 'telemedicina' ? <><Video size={13} className="text-blue-500" />Telemedicina</> : <><MapPin size={13} />Presencial</>}
                              </span>
                            </div>
                            {appt.protocolNumber && (
                              <p className="text-xs text-gray-400 mt-1 font-mono">Protocolo: {appt.protocolNumber}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-50">
                          {appt.consultationType === 'telemedicina' && ['confirmed', 'arrived', 'in_progress'].includes(appt.status) && (
                            <button onClick={() => onOpenCall(appt)}
                              className="flex items-center gap-1.5 px-3 py-2 bg-[#007e65] text-white rounded-xl text-xs font-medium hover:bg-[#006354]">
                              <Video size={13} /> Entrar
                            </button>
                          )}
                          <button onClick={() => onOpenChat(appt)}
                            className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 text-gray-600 rounded-xl text-xs font-medium hover:bg-gray-200">
                            <MessageSquare size={13} /> Chat
                          </button>
                          <button onClick={() => onTrackAppointment(appt)}
                            className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 text-gray-600 rounded-xl text-xs font-medium hover:bg-gray-200">
                            <MapPin size={13} /> Rastrear
                          </button>
                          {appt.paymentStatus === 'unpaid' && (
                            <button onClick={() => onPayment(appt.price, 'Pagamento de Consulta', appt.doctorName, () => {})}
                              className="flex items-center gap-1.5 px-3 py-2 bg-orange-50 text-orange-600 rounded-xl text-xs font-medium hover:bg-orange-100 border border-orange-200">
                              <DollarSign size={13} /> Pagar R$ {appt.price}
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}

            {pastAppts.length > 0 && (
              <div>
                <h3 className="font-bold text-gray-900 mb-3">Histórico</h3>
                <div className="space-y-3">
                  {pastAppts.map(appt => {
                    const status = STATUS_LABELS[appt.status];
                    return (
                      <div key={appt.id} className="bg-white rounded-2xl border border-gray-200 p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center">
                            <Stethoscope size={18} className="text-gray-500" />
                          </div>
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">{appt.doctorName}</p>
                            <div className="flex items-center gap-3 text-sm text-gray-500 mt-0.5">
                              <span>{formatDateBR(appt.date)}</span>
                              <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', status.color)}>{status.label}</span>
                            </div>
                          </div>
                          {appt.status === 'completed' && !appt.reviewId && (
                            <button onClick={() => onOpenReview(appt)}
                              className="flex items-center gap-1.5 px-3 py-2 bg-yellow-50 text-yellow-700 border border-yellow-200 rounded-xl text-xs font-medium hover:bg-yellow-100">
                              <Star size={13} /> Avaliar
                            </button>
                          )}
                        </div>
                        {appt.prescriptions && appt.prescriptions.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-gray-50">
                            <p className="text-xs font-medium text-gray-500 mb-1">Prescrições:</p>
                            <div className="flex flex-wrap gap-1">
                              {appt.prescriptions.map((p, i) => (
                                <span key={i} className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded-lg">{p}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {appointments.length === 0 && (
              <div className="text-center py-16">
                <Calendar size={48} className="mx-auto mb-4 text-gray-300" />
                <h3 className="font-bold text-gray-900 mb-2">Sem consultas ainda</h3>
                <p className="text-gray-500 mb-4">Agende sua primeira consulta com um de nossos médicos</p>
                <button onClick={onBookAppointment} className="px-6 py-3 bg-[#007e65] text-white rounded-xl font-medium hover:bg-[#006354]">
                  Agendar Agora
                </button>
              </div>
            )}
          </div>
        )}

        {/* EXAMS */}
        {activeTab === 'exams' && (
          <div className="space-y-4">
            {examBookings.length === 0 ? (
              <div className="text-center py-16">
                <FlaskConical size={48} className="mx-auto mb-4 text-gray-300" />
                <h3 className="font-bold text-gray-900 mb-2">Sem exames agendados</h3>
                <p className="text-gray-500">Seus exames aparecerão aqui quando agendados</p>
              </div>
            ) : (
              examBookings.map(exam => (
                <div key={exam.id} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center">
                      <FlaskConical size={22} className="text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-bold text-gray-900">{exam.examType}</h4>
                          <p className="text-sm text-gray-500">{exam.labName}</p>
                        </div>
                        <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">{exam.status}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-2 text-sm text-gray-500">
                        <span><Calendar size={13} className="inline mr-1" />{formatDateBR(exam.date)}</span>
                        <span><Clock size={13} className="inline mr-1" />{exam.time}</span>
                        <span className="font-mono text-xs"># {exam.protocolNumber}</span>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <button onClick={() => onOpenExamTracking(exam)}
                          className="flex items-center gap-1.5 px-3 py-2 bg-blue-50 text-blue-700 rounded-xl text-xs font-medium hover:bg-blue-100">
                          <MapPin size={13} /> Acompanhar
                        </button>
                        {exam.resultUrl && (
                          <a href={exam.resultUrl} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-3 py-2 bg-green-50 text-green-700 rounded-xl text-xs font-medium hover:bg-green-100">
                            <Download size={13} /> Ver Resultado
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* HEALTH */}
        {activeTab === 'health' && (
          <div className="space-y-5">
            {/* Health vitals */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-gray-900">Informações de Saúde</h3>
                <button onClick={() => setIsEditingProfile(true)} className="text-sm text-[#007e65] hover:underline flex items-center gap-1">
                  <Edit3 size={14} /> Editar
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Tipo Sanguíneo', value: userProfile?.bloodType || 'Não informado', icon: Droplets, color: 'bg-red-50 text-red-500' },
                  { label: 'Peso', value: userProfile?.weight ? `${userProfile.weight} kg` : 'Não informado', icon: '⚖️', color: 'bg-blue-50' },
                  { label: 'Altura', value: userProfile?.height ? `${userProfile.height} cm` : 'Não informado', icon: Ruler, color: 'bg-green-50 text-green-500' },
                  { label: 'IMC', value: bmi ? `${bmi} · ${bmiCategory?.label}` : 'Não calculado', icon: BarChart3, color: 'bg-purple-50 text-purple-500' },
                ].map((item, i) => (
                  <div key={i} className="p-4 bg-gray-50 rounded-xl">
                    <p className="text-xs text-gray-500 mb-1">{item.label}</p>
                    <p className="font-bold text-gray-900">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Allergies */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                <AlertCircle size={16} className="text-orange-500" />
                Alergias
              </h3>
              {userProfile?.allergies?.length ? (
                <div className="flex flex-wrap gap-2">
                  {userProfile.allergies.map((a, i) => (
                    <span key={i} className="px-3 py-1.5 bg-orange-50 text-orange-700 border border-orange-200 rounded-full text-sm font-medium">{a}</span>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 text-sm">Nenhuma alergia registrada</p>
              )}
            </div>

            {/* Current Medications */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                <Pill size={16} className="text-blue-500" />
                Medicamentos em Uso
              </h3>
              {userProfile?.medications?.length ? (
                <div className="space-y-2">
                  {userProfile.medications.map((m, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-blue-50 rounded-xl">
                      <Pill size={16} className="text-blue-600" />
                      <span className="text-sm font-medium text-gray-800">{m}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 text-sm">Nenhum medicamento registrado</p>
              )}
            </div>

            {/* Medical Records */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                  <FileText size={16} className="text-[#007e65]" />
                  Prontuários
                </h3>
                <button onClick={onOpenHistory} className="text-sm text-[#007e65] hover:underline">Ver todos →</button>
              </div>
              {medicalRecords.length === 0 ? (
                <p className="text-gray-400 text-sm">Nenhum prontuário disponível</p>
              ) : (
                <div className="space-y-2">
                  {medicalRecords.slice(0, 3).map(r => (
                    <div key={r.id} className="flex items-center gap-3 p-3 border border-gray-100 rounded-xl hover:bg-gray-50">
                      <FileText size={16} className="text-gray-400" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900">Dr. {r.doctorName}</p>
                        <p className="text-xs text-gray-500">{r.date}</p>
                      </div>
                      <button className="text-xs text-[#007e65] hover:underline">Ver</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* MEDICATIONS */}
        {activeTab === 'medications' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <h3 className="font-bold text-gray-900 mb-4">Medicamentos Atuais</h3>
              {appointments.filter(a => a.prescriptions?.length).length === 0 ? (
                <div className="text-center py-8">
                  <Pill size={40} className="mx-auto mb-3 text-gray-300" />
                  <p className="text-gray-500">Nenhuma prescrição registrada</p>
                </div>
              ) : (
                appointments.filter(a => a.prescriptions?.length).map(appt => (
                  <div key={appt.id} className="mb-4 p-4 border border-gray-100 rounded-xl">
                    <div className="flex items-center gap-2 mb-3">
                      <Stethoscope size={15} className="text-[#007e65]" />
                      <p className="font-medium text-sm text-gray-900">{appt.doctorName}</p>
                      <span className="text-xs text-gray-400">— {formatDateBR(appt.date)}</span>
                    </div>
                    <div className="space-y-2">
                      {appt.prescriptions!.map((p, i) => (
                        <div key={i} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                          <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center">
                            <Pill size={15} className="text-blue-600" />
                          </div>
                          <p className="text-sm text-gray-700">{p}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* PROFILE */}
        {activeTab === 'profile' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <div className="flex items-center gap-4 mb-5">
                <img
                  src={user?.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(userProfile?.name || 'P')}&background=007e65&color=fff&size=80`}
                  className="w-20 h-20 rounded-full border-2 border-gray-100"
                  alt=""
                />
                <div>
                  <h2 className="text-xl font-bold text-gray-900">{userProfile?.name}</h2>
                  <p className="text-gray-500 text-sm">{userProfile?.email}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Telefone', key: 'phone', value: profileForm.phone, placeholder: '(11) 99999-9999' },
                  { label: 'Data de Nascimento', key: 'birthDate', value: profileForm.birthDate, type: 'date' },
                  { label: 'CPF', key: 'cpf', value: profileForm.cpf, placeholder: '000.000.000-00' },
                  { label: 'Tipo Sanguíneo', key: 'bloodType', value: profileForm.bloodType, placeholder: 'A+' },
                  { label: 'Altura (cm)', key: 'height', value: String(profileForm.height), placeholder: '170', type: 'number' },
                  { label: 'Peso (kg)', key: 'weight', value: String(profileForm.weight), placeholder: '70', type: 'number' },
                ].map(f => (
                  <div key={f.key}>
                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wide block mb-1">{f.label}</label>
                    <input
                      type={f.type || 'text'}
                      value={f.value}
                      placeholder={f.placeholder}
                      onChange={e => setProfileForm(p => ({ ...p, [f.key]: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]"
                    />
                  </div>
                ))}
                <div className="col-span-2">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide block mb-1">Alergias</label>
                  <input value={profileForm.allergies} onChange={e => setProfileForm(p => ({ ...p, allergies: e.target.value }))}
                    placeholder="Dipirona, Penicilina (separe por vírgula)"
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs font-medium text-gray-500 uppercase tracking-wide block mb-1">Medicamentos em Uso</label>
                  <input value={profileForm.medications} onChange={e => setProfileForm(p => ({ ...p, medications: e.target.value }))}
                    placeholder="Losartana 50mg, Atenolol 25mg (separe por vírgula)"
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                </div>
              </div>

              <button onClick={handleSaveProfile} disabled={isSavingProfile}
                className="mt-5 flex items-center gap-2 px-5 py-2.5 bg-[#007e65] text-white rounded-xl font-medium hover:bg-[#006354] disabled:opacity-50 transition-colors">
                {isSavingProfile ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                Salvar Perfil
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
