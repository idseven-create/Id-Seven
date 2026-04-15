import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar, Clock, User, Video, ClipboardList, CheckCircle, XCircle,
  MessageSquare, Search, Filter, Activity, ChevronRight, FileText,
  ShieldCheck, MapPin, LayoutDashboard, Settings, CreditCard,
  UserCircle, LogOut, Bell, Star, Plus, Trash2,
  Phone, Mail, Camera, DollarSign, Zap, Crown,
  ChevronDown, ChevronUp, X, Save, Loader2, Edit3,
  Stethoscope, Pill, AlertCircle, CheckCircle2, Eye,
  TrendingUp, BarChart3, Users, RefreshCw, Hash
} from 'lucide-react';
import { db, collection, onSnapshot, query, where, orderBy, doc, updateDoc, Timestamp, handleFirestoreError, OperationType, addDoc, getDoc, setDoc, auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { Appointment, UserProfile, MedicationSchedule } from '../types';
import { TemplateManager } from './TemplateManager';
import { MedicalRecordModal } from './MedicalRecordModal';
import { TeleconsultationRoom } from './TeleconsultationRoom';
import { ChatRoom } from './ChatRoom';
import { formatDateBR } from '../lib/utils';
import { cn } from '../lib/utils';

interface DoctorDashboardProps {
  doctorId: string;
  userProfile: UserProfile | null;
  onStartCall?: (appointment: Appointment) => void;
  onStartChat?: (appointment: Appointment) => void;
}

type DashboardView = 'agenda' | 'patients' | 'records' | 'prescriptions' | 'profile' | 'plans' | 'analytics';

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  confirmed: 'bg-blue-100 text-blue-700 border-blue-200',
  arrived: 'bg-purple-100 text-purple-700 border-purple-200',
  in_progress: 'bg-orange-100 text-orange-700 border-orange-200',
  completed: 'bg-green-100 text-green-700 border-green-200',
  cancelled: 'bg-red-100 text-red-700 border-red-200',
  no_show: 'bg-gray-100 text-gray-700 border-gray-200',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  arrived: 'Chegou',
  in_progress: 'Em Atendimento',
  completed: 'Concluído',
  cancelled: 'Cancelado',
  no_show: 'Não Compareceu',
};

export function DoctorDashboard({ doctorId, userProfile, onStartCall, onStartChat }: DoctorDashboardProps) {
  const [activeView, setActiveView] = useState<DashboardView>('agenda');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState('today');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isMedicalRecordOpen, setIsMedicalRecordOpen] = useState(false);
  const [isCallOpen, setIsCallOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [medicalNotes, setMedicalNotes] = useState('');
  const [prescription, setPrescription] = useState('');
  const [isSigning, setIsSigning] = useState(false);
  const [isSavingConsult, setIsSavingConsult] = useState(false);
  const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState(false);
  const [showConsultPanel, setShowConsultPanel] = useState(false);

  // Profile state
  const [profileEdit, setProfileEdit] = useState({
    name: userProfile?.name || '',
    phone: userProfile?.phone || '',
    bio: '',
    crm: '',
    crmState: 'SP',
    consultPrice: 300,
    telemedicinePrice: 200,
    specialtyName: '',
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'appointments'),
      where('doctorId', '==', doctorId),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, snap => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as Appointment));
      setAppointments(data);
    }, err => handleFirestoreError(err, OperationType.LIST, 'appointments'));
  }, [doctorId]);

  const handleStatusUpdate = async (apptId: string, status: string) => {
    try {
      const appt = appointments.find(a => a.id === apptId);
      await updateDoc(doc(db, 'appointments', apptId), {
        status,
        trackingHistory: [...(appt?.trackingHistory || []), {
          status, timestamp: Timestamp.now(), message: STATUS_LABELS[status] || status
        }]
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `appointments/${apptId}`);
    }
  };

  const handleSaveConsultation = async () => {
    if (!selectedAppointment) return;
    setIsSavingConsult(true);
    try {
      const meds = prescription.split('\n').filter(p => p.trim() !== '');
      const scheduleIds: string[] = [];

      for (const med of meds) {
        const freqMatch = med.match(/(\d+\/\d+h)/i);
        const frequency = freqMatch ? freqMatch[0] : '12/12h';
        const schedRef = await addDoc(collection(db, 'medication_schedules'), {
          appointmentId: selectedAppointment.id,
          patientUid: selectedAppointment.patientUid,
          doctorName: userProfile?.name || selectedAppointment.doctorName,
          medicationName: med,
          dosage: 'Conforme prescrição',
          frequency, durationDays: 7,
          startDate: new Date().toISOString().split('T')[0],
          logs: [], active: true
        });
        scheduleIds.push(schedRef.id);
      }

      // Save medical record
      await addDoc(collection(db, 'medical_records'), {
        tenantId: window.location.hostname,
        patientUid: selectedAppointment.patientUid,
        doctorId: doctorId,
        doctorName: userProfile?.name || selectedAppointment.doctorName,
        appointmentId: selectedAppointment.id,
        date: new Date().toISOString().split('T')[0],
        anamnesis: medicalNotes,
        physicalExam: '',
        diagnosis: '',
        conduct: prescription,
        prescriptions: meds,
        createdAt: Timestamp.now()
      });

      await updateDoc(doc(db, 'appointments', selectedAppointment.id), {
        medicalNotes, prescriptions: meds,
        medicationSchedules: scheduleIds,
        status: 'completed',
        trackingHistory: [...(selectedAppointment.trackingHistory || []), {
          status: 'completed', timestamp: Timestamp.now(), message: 'Consulta concluída'
        }]
      });

      setShowConsultPanel(false);
      setSelectedAppointment(null);
      setMedicalNotes('');
      setPrescription('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingConsult(false);
    }
  };

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    try {
      await updateDoc(doc(db, 'users', doctorId), {
        name: profileEdit.name,
        phone: profileEdit.phone,
        updatedAt: Timestamp.now()
      });
      await setDoc(doc(db, 'doctors', doctorId), {
        ...profileEdit,
        id: doctorId,
        updatedAt: Timestamp.now()
      }, { merge: true });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    window.location.reload();
  };

  // Filtered appointments
  const today = new Date().toISOString().split('T')[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const filteredAppts = appointments.filter(a => {
    const matchStatus = statusFilter === 'all' || a.status === statusFilter;
    const matchSearch = !searchTerm || a.patientName?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchDate = dateFilter === 'all' ? true :
      dateFilter === 'today' ? a.date === today :
      dateFilter === 'tomorrow' ? a.date === tomorrow :
      dateFilter === 'upcoming' ? a.date >= today : true;
    return matchStatus && matchSearch && matchDate;
  });

  const todayAppts = appointments.filter(a => a.date === today);
  const completedCount = appointments.filter(a => a.status === 'completed').length;
  const revenue = appointments.filter(a => a.paymentStatus === 'paid').reduce((s, a) => s + (a.price || 0), 0);
  const uniquePatients = [...new Set(appointments.map(a => a.patientUid))].length;

  const MENU_ITEMS = [
    { id: 'agenda', label: 'Agenda', icon: Calendar, badge: todayAppts.filter(a => ['confirmed', 'arrived', 'pending'].includes(a.status)).length },
    { id: 'patients', label: 'Pacientes', icon: Users },
    { id: 'records', label: 'Prontuários', icon: FileText },
    { id: 'prescriptions', label: 'Prescrições', icon: Pill },
    { id: 'analytics', label: 'Estatísticas', icon: BarChart3 },
    { id: 'profile', label: 'Meu Perfil', icon: UserCircle },
    { id: 'plans', label: 'Planos', icon: Crown },
  ] as const;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <div className="w-60 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <img
              src={`https://ui-avatars.com/api/?name=${encodeURIComponent(userProfile?.name || 'Dr')}&background=007e65&color=fff&size=40`}
              className="w-10 h-10 rounded-full"
              alt=""
            />
            <div className="min-w-0">
              <p className="font-bold text-sm text-gray-900 truncate">{userProfile?.name || 'Médico'}</p>
              <p className="text-xs text-gray-500 truncate">{userProfile?.email}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 overflow-y-auto">
          {MENU_ITEMS.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id as DashboardView)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all mb-1',
                activeView === item.id
                  ? 'bg-[#007e65] text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              <item.icon size={17} />
              <span className="flex-1 text-left">{item.label}</span>
              {'badge' in item && item.badge > 0 && (
                <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">{item.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-gray-100">
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all">
            <LogOut size={16} />
            Sair
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900">
              {MENU_ITEMS.find(m => m.id === activeView)?.label}
            </h1>
            <p className="text-sm text-gray-500">
              {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-sm text-gray-600">
              <div className="w-2 h-2 bg-green-500 rounded-full" />
              Online
            </div>
            <button className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg">
              <Bell size={18} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">

          {/* AGENDA */}
          {activeView === 'agenda' && (
            <div className="space-y-5">
              {/* Stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Hoje', value: todayAppts.length, icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50' },
                  { label: 'Concluídas', value: completedCount, icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50' },
                  { label: 'Pacientes', value: uniquePatients, icon: Users, color: 'text-purple-600', bg: 'bg-purple-50' },
                  { label: 'Receita', value: `R$ ${revenue.toLocaleString('pt-BR')}`, icon: DollarSign, color: 'text-orange-600', bg: 'bg-orange-50' },
                ].map((stat, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="flex items-center gap-3">
                      <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', stat.bg)}>
                        <stat.icon size={19} className={stat.color} />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">{stat.label}</p>
                        <p className="text-xl font-bold text-gray-900">{stat.value}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Filters */}
              <div className="flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-48">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Buscar paciente..."
                    className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                </div>
                <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                  {[
                    { id: 'today', label: 'Hoje' },
                    { id: 'tomorrow', label: 'Amanhã' },
                    { id: 'upcoming', label: 'Próximos' },
                    { id: 'all', label: 'Todos' },
                  ].map(d => (
                    <button key={d.id} onClick={() => setDateFilter(d.id)}
                      className={cn('px-3 py-2 text-xs font-medium transition-colors', dateFilter === d.id ? 'bg-[#007e65] text-white' : 'bg-white text-gray-600 hover:bg-gray-50')}>
                      {d.label}
                    </button>
                  ))}
                </div>
                <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#007e65]">
                  <option value="all">Todos os status</option>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>

              {/* Appointments List */}
              {filteredAppts.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
                  <Calendar size={48} className="mx-auto mb-3 text-gray-300" />
                  <p className="text-gray-500 font-medium">Nenhuma consulta encontrada</p>
                  <p className="text-sm text-gray-400 mt-1">Tente alterar os filtros</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredAppts.map(appt => (
                    <motion.div key={appt.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                      className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                      <div className="p-4 flex items-start gap-4">
                        <div className="w-12 h-12 bg-[#007e65]/10 rounded-xl flex items-center justify-center flex-shrink-0">
                          <User size={22} className="text-[#007e65]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-bold text-gray-900">{appt.patientName}</h4>
                              <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-gray-500">
                                <span className="flex items-center gap-1"><Calendar size={13} />{formatDateBR(appt.date)}</span>
                                <span className="flex items-center gap-1"><Clock size={13} />{appt.time}</span>
                                <span className={cn('flex items-center gap-1', appt.consultationType === 'telemedicina' ? 'text-blue-600' : 'text-gray-500')}>
                                  {appt.consultationType === 'telemedicina' ? <><Video size={13} />Telemedicina</> : <><MapPin size={13} />Presencial</>}
                                </span>
                              </div>
                              {appt.reason && <p className="text-sm text-gray-600 mt-1 line-clamp-1">Motivo: {appt.reason}</p>}
                            </div>
                            <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium border flex-shrink-0', STATUS_COLORS[appt.status])}>
                              {STATUS_LABELS[appt.status]}
                            </span>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-gray-50">
                            {/* Status transitions */}
                            {appt.status === 'confirmed' && (
                              <button onClick={() => handleStatusUpdate(appt.id, 'arrived')}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 text-purple-700 rounded-lg text-xs font-medium hover:bg-purple-100 transition-colors">
                                <CheckCircle2 size={13} /> Confirmar Chegada
                              </button>
                            )}
                            {appt.status === 'arrived' && (
                              <button onClick={() => handleStatusUpdate(appt.id, 'in_progress')}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 text-orange-700 rounded-lg text-xs font-medium hover:bg-orange-100 transition-colors">
                                <Activity size={13} /> Iniciar Atendimento
                              </button>
                            )}
                            {appt.status === 'in_progress' && (
                              <button onClick={() => { setSelectedAppointment(appt); setShowConsultPanel(true); }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 text-green-700 rounded-lg text-xs font-medium hover:bg-green-100 transition-colors">
                                <FileText size={13} /> Finalizar & Registrar
                              </button>
                            )}
                            {['pending', 'confirmed', 'arrived', 'in_progress'].includes(appt.status) && (
                              <button onClick={() => handleStatusUpdate(appt.id, 'cancelled')}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors">
                                <XCircle size={13} /> Cancelar
                              </button>
                            )}

                            {/* Action buttons */}
                            {appt.consultationType === 'telemedicina' && ['confirmed', 'arrived', 'in_progress'].includes(appt.status) && (
                              <button onClick={() => { setSelectedAppointment(appt); setIsCallOpen(true); }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium hover:bg-blue-100 transition-colors">
                                <Video size={13} /> Iniciar Vídeo
                              </button>
                            )}
                            <button onClick={() => { setSelectedAppointment(appt); setIsChatOpen(true); }}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors">
                              <MessageSquare size={13} /> Chat
                            </button>
                            <button onClick={() => { setSelectedAppointment(appt); setIsMedicalRecordOpen(true); }}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors">
                              <FileText size={13} /> Prontuário
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Consultation Panel (inline) */}
                      {showConsultPanel && selectedAppointment?.id === appt.id && (
                        <div className="px-4 pb-4 border-t border-gray-100 mt-2 pt-4 bg-green-50/30">
                          <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                            <FileText size={16} className="text-[#007e65]" />
                            Registro da Consulta
                          </h4>
                          <div className="space-y-3">
                            <div>
                              <label className="text-xs font-medium text-gray-700 block mb-1">Anamnese / Observações clínicas</label>
                              <textarea value={medicalNotes} onChange={e => setMedicalNotes(e.target.value)}
                                rows={3} placeholder="Queixa principal, histórico, exame físico..."
                                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                            </div>
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-xs font-medium text-gray-700">Prescrição (um medicamento por linha)</label>
                                <button onClick={() => setIsTemplateManagerOpen(true)} className="text-xs text-[#007e65] hover:underline">+ Usar modelo</button>
                              </div>
                              <textarea value={prescription} onChange={e => setPrescription(e.target.value)}
                                rows={3} placeholder="Amoxicilina 500mg - 1 comp 8/8h por 7 dias&#10;Dipirona 500mg - se febre"
                                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#007e65] font-mono" />
                            </div>
                            <div className="flex gap-3">
                              <button onClick={handleSaveConsultation} disabled={isSavingConsult}
                                className="flex items-center gap-2 px-4 py-2 bg-[#007e65] text-white rounded-lg text-sm font-medium hover:bg-[#006354] disabled:opacity-50">
                                {isSavingConsult ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle size={15} />}
                                Concluir Consulta
                              </button>
                              <button onClick={() => setShowConsultPanel(false)}
                                className="px-4 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200">
                                Cancelar
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PATIENTS */}
          {activeView === 'patients' && (
            <div className="space-y-4">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input placeholder="Buscar paciente..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
              </div>

              {/* Unique patients from appointments */}
              {(() => {
                const patientMap = new Map<string, { name: string; email: string; uid: string; count: number; lastAppt: Appointment }>();
                appointments.forEach(a => {
                  if (!patientMap.has(a.patientUid)) {
                    patientMap.set(a.patientUid, { name: a.patientName, email: a.patientEmail, uid: a.patientUid, count: 1, lastAppt: a });
                  } else {
                    const p = patientMap.get(a.patientUid)!;
                    p.count++;
                    if (a.date > p.lastAppt.date) p.lastAppt = a;
                  }
                });
                return [...patientMap.values()].filter(p => !searchTerm || p.name.toLowerCase().includes(searchTerm.toLowerCase()));
              })().map(patient => (
                <div key={patient.uid} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4 hover:shadow-md transition-shadow">
                  <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(patient.name)}&background=007e65&color=fff&size=44`}
                    className="w-11 h-11 rounded-full flex-shrink-0" alt="" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-900">{patient.name}</p>
                    <p className="text-sm text-gray-500">{patient.email}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{patient.count} consulta(s) · última: {formatDateBR(patient.lastAppt.date)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => { const a = appointments.find(ap => ap.patientUid === patient.uid); if (a) { setSelectedAppointment(a); setIsMedicalRecordOpen(true); } }}
                      className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200">
                      <FileText size={14} /> Prontuário
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* RECORDS */}
          {activeView === 'records' && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
              <h3 className="font-bold text-gray-900 mb-4">Prontuários</h3>
              <p className="text-gray-500 text-sm">Clique em uma consulta na Agenda para abrir o prontuário do paciente.</p>
              <div className="mt-4 space-y-3">
                {appointments.filter(a => a.medicalNotes || a.prescriptions?.length).map(a => (
                  <div key={a.id} className="flex items-center gap-4 p-3 border border-gray-100 rounded-xl hover:bg-gray-50">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{a.patientName}</p>
                      <p className="text-sm text-gray-500">{formatDateBR(a.date)} · {a.specialtyName}</p>
                    </div>
                    <button onClick={() => { setSelectedAppointment(a); setIsMedicalRecordOpen(true); }}
                      className="flex items-center gap-1.5 px-3 py-2 bg-[#007e65]/10 text-[#007e65] rounded-lg text-xs font-medium hover:bg-[#007e65]/20">
                      <Eye size={14} /> Ver
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PRESCRIPTIONS */}
          {activeView === 'prescriptions' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-900">Modelos de Prescrição</h3>
                <button onClick={() => setIsTemplateManagerOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-[#007e65] text-white rounded-lg text-sm font-medium hover:bg-[#006354]">
                  <Plus size={16} /> Novo Modelo
                </button>
              </div>
              {isTemplateManagerOpen ? (
                <TemplateManager doctorId={doctorId} onClose={() => setIsTemplateManagerOpen(false)} onSelectTemplate={(t: string) => { setPrescription(prev => prev + (prev ? '\n' : '') + t); setIsTemplateManagerOpen(false); }} />
              ) : (
                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <p className="text-gray-500 text-sm">Gerencie seus modelos de prescrição, atestados e solicitações de exames.</p>
                  <button onClick={() => setIsTemplateManagerOpen(true)} className="mt-3 text-[#007e65] text-sm hover:underline font-medium">
                    Abrir gerenciador de modelos →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ANALYTICS */}
          {activeView === 'analytics' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total de Consultas', value: appointments.length },
                  { label: 'Taxa de Conclusão', value: appointments.length ? `${Math.round(completedCount / appointments.length * 100)}%` : '0%' },
                  { label: 'Receita Total', value: `R$ ${revenue.toLocaleString('pt-BR')}` },
                  { label: 'Ticket Médio', value: completedCount ? `R$ ${Math.round(revenue / completedCount)}` : 'R$ 0' },
                ].map((m, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-200 p-5">
                    <p className="text-sm text-gray-500 mb-1">{m.label}</p>
                    <p className="text-2xl font-bold text-gray-900">{m.value}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="font-bold text-gray-900 mb-4">Consultas por Status</h3>
                <div className="space-y-3">
                  {Object.entries(STATUS_LABELS).map(([key, label]) => {
                    const count = appointments.filter(a => a.status === key).length;
                    const pct = appointments.length ? Math.round(count / appointments.length * 100) : 0;
                    return (
                      <div key={key} className="flex items-center gap-3">
                        <span className={cn('px-2 py-0.5 rounded text-xs font-medium w-28 text-center border', STATUS_COLORS[key])}>{label}</span>
                        <div className="flex-1 bg-gray-100 rounded-full h-2.5">
                          <div className="bg-[#007e65] h-2.5 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-sm font-medium text-gray-700 w-8 text-right">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h3 className="font-bold text-gray-900 mb-4">Avaliações Recentes</h3>
                {appointments.filter(a => a.status === 'completed').slice(0, 5).map(a => (
                  <div key={a.id} className="flex items-center gap-3 py-3 border-b border-gray-50 last:border-0">
                    <div className="flex-1">
                      <p className="font-medium text-sm text-gray-900">{a.patientName}</p>
                      <p className="text-xs text-gray-500">{formatDateBR(a.date)}</p>
                    </div>
                    <div className="flex items-center gap-1 text-yellow-500">
                      {'★'.repeat(5)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PROFILE */}
          {activeView === 'profile' && (
            <div className="max-w-2xl space-y-5">
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <div className="flex items-center gap-4 mb-6">
                  <img
                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(userProfile?.name || 'Dr')}&background=007e65&color=fff&size=80`}
                    className="w-20 h-20 rounded-xl"
                    alt=""
                  />
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{userProfile?.name}</h3>
                    <p className="text-gray-500">{userProfile?.email}</p>
                    <div className="flex items-center gap-1 mt-1 text-[#007e65] text-sm">
                      <ShieldCheck size={14} />
                      Médico Verificado
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {[
                    { label: 'Nome Completo', key: 'name', value: profileEdit.name },
                    { label: 'Telefone', key: 'phone', value: profileEdit.phone },
                    { label: 'CRM', key: 'crm', value: profileEdit.crm },
                    { label: 'Especialidade', key: 'specialtyName', value: profileEdit.specialtyName },
                  ].map(f => (
                    <div key={f.key}>
                      <label className="text-sm font-medium text-gray-700 block mb-1">{f.label}</label>
                      <input value={f.value} onChange={e => setProfileEdit(p => ({ ...p, [f.key]: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                    </div>
                  ))}
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1">Valor Consulta (R$)</label>
                    <input type="number" value={profileEdit.consultPrice} onChange={e => setProfileEdit(p => ({ ...p, consultPrice: Number(e.target.value) }))}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1">Valor Telemedicina (R$)</label>
                    <input type="number" value={profileEdit.telemedicinePrice} onChange={e => setProfileEdit(p => ({ ...p, telemedicinePrice: Number(e.target.value) }))}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                  </div>
                  <div className="col-span-2">
                    <label className="text-sm font-medium text-gray-700 block mb-1">Biografia</label>
                    <textarea value={profileEdit.bio} onChange={e => setProfileEdit(p => ({ ...p, bio: e.target.value }))}
                      rows={3} placeholder="Descreva sua experiência e especialização..."
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65] resize-none" />
                  </div>
                </div>

                <button onClick={handleSaveProfile} disabled={isSavingProfile}
                  className="mt-4 flex items-center gap-2 px-5 py-2.5 bg-[#007e65] text-white rounded-lg font-medium hover:bg-[#006354] disabled:opacity-50 transition-colors">
                  {isSavingProfile ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  Salvar Perfil
                </button>
              </div>
            </div>
          )}

          {/* PLANS */}
          {activeView === 'plans' && (
            <div className="max-w-2xl space-y-4">
              <p className="text-gray-600">Escolha um plano para ampliar sua presença na plataforma.</p>
              {[
                { name: 'Básico', price: 'Grátis', features: ['1 clínica', '50 consultas/mês', 'Agenda online', 'Telemedicina básica'], highlight: false },
                { name: 'Pro', price: 'R$ 149/mês', features: ['Ilimitado', 'Agenda completa', 'Telemedicina HD', 'Prescrição digital', 'Analytics avançado', 'Suporte prioritário'], highlight: true },
                { name: 'Enterprise', price: 'Sob consulta', features: ['Multi-clínica', 'API acesso', 'White-label', 'SLA garantido', 'Integração TISS'], highlight: false },
              ].map(plan => (
                <div key={plan.name} className={cn('bg-white rounded-xl border-2 p-5', plan.highlight ? 'border-[#007e65]' : 'border-gray-200')}>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h4 className="font-bold text-gray-900">{plan.name}</h4>
                      <p className="text-xl font-bold text-[#007e65]">{plan.price}</p>
                    </div>
                    {plan.highlight && <span className="px-2 py-1 bg-[#007e65] text-white text-xs rounded-full font-medium">Recomendado</span>}
                  </div>
                  <ul className="space-y-1.5">
                    {plan.features.map(f => (
                      <li key={f} className="flex items-center gap-2 text-sm text-gray-600">
                        <CheckCircle size={14} className="text-[#007e65] flex-shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <button className={cn('w-full mt-4 py-2.5 rounded-lg text-sm font-medium transition-colors', plan.highlight ? 'bg-[#007e65] text-white hover:bg-[#006354]' : 'bg-gray-100 text-gray-700 hover:bg-gray-200')}>
                    {plan.highlight ? 'Assinar Agora' : 'Selecionar'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {isMedicalRecordOpen && selectedAppointment && (
        <MedicalRecordModal appointment={selectedAppointment} onClose={() => setIsMedicalRecordOpen(false)} />
      )}
      {isCallOpen && selectedAppointment && (
        <TeleconsultationRoom appointment={selectedAppointment} user={null} onClose={() => setIsCallOpen(false)} />
      )}
      {isChatOpen && selectedAppointment && (
        <ChatRoom appointment={selectedAppointment} user={null} userProfile={userProfile} onClose={() => setIsChatOpen(false)} />
      )}
      {isTemplateManagerOpen && activeView !== 'prescriptions' && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setIsTemplateManagerOpen(false)}>
          <div onClick={e => e.stopPropagation()} className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl">
            <TemplateManager doctorId={doctorId} onClose={() => setIsTemplateManagerOpen(false)}
              onSelectTemplate={(t: string) => { setPrescription(prev => prev + (prev ? '\n' : '') + t); setIsTemplateManagerOpen(false); }} />
          </div>
        </div>
      )}
    </div>
  );
}
