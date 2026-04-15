import { useState, useEffect } from 'react';
import { db, collection, onSnapshot, query, orderBy, updateDoc, doc, Timestamp, addDoc, handleFirestoreError, OperationType, setDoc, where, deleteDoc, limit } from '../firebase';
import { Appointment, ExamBooking, UserProfile, Clinic, AuditLog, ClinicConfig } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar, Clock, User, CheckCircle2, XCircle, Activity, Search, FileText, Bell,
  MessageSquare, Video, Microscope, Phone, ShieldCheck, Globe, CreditCard, Zap,
  ChevronRight, Palette, Save, Loader2, X, Shield, Download, Plus, BrainCircuit,
  MapPin, Mail, Settings, Users, BarChart3, Building2, Eye, Edit3, Trash2,
  TrendingUp, DollarSign, Star, RefreshCw, AlertCircle, CheckCircle,
  LayoutDashboard, UserCheck, UserX, Hash, Stethoscope, ChevronDown, ChevronUp,
  Filter, PieChart, Package, Lock, Unlock, LogOut, Image as ImageIcon
} from 'lucide-react';
import { MedicalRecordModal } from './MedicalRecordModal';
import { ChatRoom } from './ChatRoom';
import { TeleconsultationRoom } from './TeleconsultationRoom';
import { AppointmentTracking } from './AppointmentTracking';
import { PopulationHealthDashboard } from './PopulationHealthDashboard';
import { formatDateBR, formatDateTimeBR } from '../lib/utils';
import { cn } from '../lib/utils';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';

interface AdminDashboardProps {
  onNavigate?: (view: any) => void;
}

type AdminView = 'dashboard' | 'appointments' | 'exams' | 'users' | 'approvals' | 'clinics' | 'branding' | 'billing' | 'analytics' | 'audit' | 'settings';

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

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const [viewMode, setViewMode] = useState<AdminView>('dashboard');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [examBookings, setExamBookings] = useState<ExamBooking[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [pendingUsers, setPendingUsers] = useState<UserProfile[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isActiveCallOpen, setIsActiveCallOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [trackingAppointment, setTrackingAppointment] = useState<Appointment | null>(null);
  const [isAddingClinic, setIsAddingClinic] = useState(false);
  const [newClinic, setNewClinic] = useState({ name: '', address: '', city: '', state: 'SP', phone: '' });

  // Branding State
  const [selectedClinicForBranding, setSelectedClinicForBranding] = useState<Clinic | null>(null);
  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [brandingForm, setBrandingForm] = useState({
    name: '', logoUrl: '', faviconUrl: '',
    primaryColor: '#007e65', secondaryColor: '#4f46e5',
    hostname: '', modules: { telemedicine: true, exams: true, pharmacy: false, ai: true } as Record<string, boolean>
  });

  const tenantId = window.location.hostname;

  useEffect(() => {
    const q = query(collection(db, 'appointments'), where('tenantId', '==', tenantId), orderBy('createdAt', 'desc'));
    return onSnapshot(q, snap => setAppointments(snap.docs.map(d => ({ id: d.id, ...d.data() } as Appointment))));
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'exam_bookings'), where('tenantId', '==', tenantId), orderBy('createdAt', 'desc'));
    return onSnapshot(q, snap => setExamBookings(snap.docs.map(d => ({ id: d.id, ...d.data() } as ExamBooking))));
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'users'), where('tenantId', '==', tenantId), orderBy('createdAt', 'desc'));
    return onSnapshot(q, snap => {
      const data = snap.docs.map(d => ({ uid: d.id, ...d.data() } as UserProfile));
      setUsers(data);
      setPendingUsers(data.filter(u => u.status === 'pending_approval'));
    });
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'clinics'), where('tenantId', '==', tenantId));
    return onSnapshot(q, snap => setClinics(snap.docs.map(d => ({ id: d.id, ...d.data() } as Clinic))));
  }, []);

  useEffect(() => {
    const q = query(
      collection(db, 'audit_logs'),
      where('tenantId', '==', tenantId),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    return onSnapshot(q, snap => setAuditLogs(snap.docs.map(d => ({ id: d.id, ...d.data() } as AuditLog))));
  }, []);

  useEffect(() => {
    if (selectedClinicForBranding) {
      const unsubscribe = onSnapshot(doc(db, 'clinic_configs', selectedClinicForBranding.id), snap => {
        if (snap.exists()) {
          const data = snap.data() as ClinicConfig;
          setBrandingForm({
            name: data.name || selectedClinicForBranding.name,
            logoUrl: data.logoUrl || '',
            faviconUrl: data.faviconUrl || '',
            primaryColor: data.primaryColor || '#007e65',
            secondaryColor: data.secondaryColor || '#4f46e5',
            hostname: data.hostname || '',
            modules: data.modules || { telemedicine: true, exams: true, pharmacy: false, ai: true }
          });
        }
      });
      return unsubscribe;
    }
  }, [selectedClinicForBranding]);

  const handleApprove = async (user: UserProfile) => {
    setActionLoading(user.uid);
    try {
      await fetch('/api/admin/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid, email: user.email, name: user.name, role: user.requestedRole || 'doctor' })
      });
      alert(`Usuário ${user.name} aprovado!`);
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (userId: string) => {
    if (!confirm('Rejeitar esta solicitação?')) return;
    setActionLoading(userId);
    try {
      await updateDoc(doc(db, 'users', userId), { status: 'rejected' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleStatusUpdate = async (apptId: string, status: string) => {
    await updateDoc(doc(db, 'appointments', apptId), {
      status,
      trackingHistory: [...(appointments.find(a => a.id === apptId)?.trackingHistory || []), {
        status, timestamp: Timestamp.now(), message: STATUS_LABELS[status] || status
      }]
    });
  };

  const handleAddClinic = async () => {
    if (!newClinic.name || !newClinic.city) return alert('Preencha nome e cidade');
    try {
      await addDoc(collection(db, 'clinics'), {
        ...newClinic,
        tenantId,
        coordinates: { lat: -23.5505, lng: -46.6333 },
        imageUrl: `https://picsum.photos/seed/${Date.now()}/800/600`,
        createdAt: Timestamp.now()
      });
      setIsAddingClinic(false);
      setNewClinic({ name: '', address: '', city: '', state: 'SP', phone: '' });
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveBranding = async () => {
    if (!selectedClinicForBranding) return;
    setIsSavingBranding(true);
    try {
      await setDoc(doc(db, 'clinic_configs', selectedClinicForBranding.id), {
        ...brandingForm, clinicId: selectedClinicForBranding.id, updatedAt: Timestamp.now()
      }, { merge: true });
      setSelectedClinicForBranding(null);
    } finally {
      setIsSavingBranding(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    onNavigate?.('home');
  };

  // Stats
  const today = new Date().toISOString().split('T')[0];
  const todayAppts = appointments.filter(a => a.date === today);
  const revenue = appointments.filter(a => a.paymentStatus === 'paid').reduce((s, a) => s + (a.price || 0), 0);
  const doctorCount = users.filter(u => u.role === 'doctor').length;
  const patientCount = users.filter(u => u.role === 'patient').length;

  const filteredAppointments = appointments.filter(a => {
    const matchFilter = filter === 'all' || a.status === filter;
    const matchSearch = !searchTerm || a.patientName?.toLowerCase().includes(searchTerm.toLowerCase()) || a.doctorName?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchFilter && matchSearch;
  });

  const MENU_ITEMS = [
    { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
    { id: 'appointments', label: 'Consultas', icon: Calendar, badge: todayAppts.length },
    { id: 'exams', label: 'Exames', icon: Microscope },
    { id: 'users', label: 'Usuários', icon: Users },
    { id: 'approvals', label: 'Aprovações', icon: UserCheck, badge: pendingUsers.length },
    { id: 'clinics', label: 'Clínicas', icon: Building2 },
    { id: 'branding', label: 'Personalização', icon: Palette },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'billing', label: 'Financeiro', icon: DollarSign },
    { id: 'audit', label: 'Auditoria', icon: Shield },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ] as const;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <div className="w-64 bg-gray-900 text-white flex flex-col">
        <div className="p-5 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-[#007e65] rounded-lg flex items-center justify-center">
              <Activity size={18} />
            </div>
            <div>
              <div className="font-bold text-sm">IDMedic Admin</div>
              <div className="text-xs text-gray-400 truncate max-w-[140px]">{tenantId}</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 overflow-y-auto">
          {MENU_ITEMS.map(item => (
            <button
              key={item.id}
              onClick={() => setViewMode(item.id as AdminView)}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all mb-1',
                viewMode === item.id ? 'bg-[#007e65] text-white' : 'text-gray-400 hover:bg-gray-800 hover:text-white'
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

        <div className="p-3 border-t border-gray-800">
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-400 hover:bg-gray-800 hover:text-white transition-all">
            <LogOut size={17} />
            Sair
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Top Bar */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
          <div>
            <h1 className="text-lg font-bold text-gray-900">
              {MENU_ITEMS.find(m => m.id === viewMode)?.label}
            </h1>
            <p className="text-sm text-gray-500">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          <div className="flex items-center gap-3">
            {pendingUsers.length > 0 && (
              <button onClick={() => setViewMode('approvals')} className="relative p-2 text-gray-600 hover:bg-gray-100 rounded-lg">
                <Bell size={20} />
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">{pendingUsers.length}</span>
              </button>
            )}
            <button onClick={() => onNavigate?.('home')} className="flex items-center gap-2 text-sm text-gray-600 hover:text-[#007e65] transition-colors">
              <Globe size={16} />
              Ver site
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* DASHBOARD */}
          {viewMode === 'dashboard' && (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Consultas Hoje', value: todayAppts.length, icon: Calendar, color: 'bg-blue-500', change: '+12%' },
                  { label: 'Receita Total', value: `R$ ${revenue.toLocaleString('pt-BR')}`, icon: DollarSign, color: 'bg-green-500', change: '+8%' },
                  { label: 'Médicos Ativos', value: doctorCount, icon: Stethoscope, color: 'bg-purple-500', change: '+2' },
                  { label: 'Pacientes', value: patientCount, icon: Users, color: 'bg-orange-500', change: '+45' },
                ].map((kpi, i) => (
                  <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                    className="bg-white rounded-xl p-5 border border-gray-200 shadow-sm">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm text-gray-500 mb-1">{kpi.label}</p>
                        <p className="text-2xl font-bold text-gray-900">{kpi.value}</p>
                        <p className="text-xs text-green-600 font-medium mt-1">↑ {kpi.change} este mês</p>
                      </div>
                      <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', kpi.color)}>
                        <kpi.icon size={20} className="text-white" />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Today's Appointments */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
                <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                  <h3 className="font-bold text-gray-900">Consultas de Hoje</h3>
                  <button onClick={() => setViewMode('appointments')} className="text-sm text-[#007e65] font-medium hover:underline flex items-center gap-1">
                    Ver todas <ChevronRight size={15} />
                  </button>
                </div>
                {todayAppts.length === 0 ? (
                  <div className="p-8 text-center text-gray-400">
                    <Calendar size={40} className="mx-auto mb-3 opacity-30" />
                    <p>Nenhuma consulta agendada para hoje</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {todayAppts.slice(0, 8).map(appt => (
                      <div key={appt.id} className="px-5 py-3.5 flex items-center gap-4 hover:bg-gray-50 transition-colors">
                        <div className="w-10 h-10 bg-[#007e65]/10 rounded-full flex items-center justify-center flex-shrink-0">
                          <User size={18} className="text-[#007e65]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 truncate">{appt.patientName}</p>
                          <p className="text-sm text-gray-500 truncate">{appt.doctorName} · {appt.specialtyName}</p>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="text-sm font-medium text-gray-700">{appt.time}</span>
                          <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium border', STATUS_COLORS[appt.status])}>
                            {STATUS_LABELS[appt.status]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                  <h3 className="font-bold text-gray-900 mb-4">Pendentes de Aprovação</h3>
                  {pendingUsers.length === 0 ? (
                    <p className="text-gray-400 text-sm">Nenhuma solicitação pendente</p>
                  ) : (
                    <div className="space-y-3">
                      {pendingUsers.slice(0, 3).map(u => (
                        <div key={u.uid} className="flex items-center gap-3 p-3 bg-yellow-50 rounded-lg border border-yellow-100">
                          <div className="w-9 h-9 bg-yellow-100 rounded-full flex items-center justify-center">
                            <User size={16} className="text-yellow-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-gray-900 text-sm truncate">{u.name}</p>
                            <p className="text-xs text-gray-500">{u.requestedRole === 'doctor' ? 'Médico' : 'Staff'} · {u.email}</p>
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => handleApprove(u)} disabled={actionLoading === u.uid}
                              className="p-1.5 bg-green-100 text-green-600 hover:bg-green-200 rounded-lg transition-colors">
                              {actionLoading === u.uid ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                            </button>
                            <button onClick={() => handleReject(u.uid)} disabled={actionLoading === u.uid}
                              className="p-1.5 bg-red-100 text-red-600 hover:bg-red-200 rounded-lg transition-colors">
                              <XCircle size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                      {pendingUsers.length > 3 && (
                        <button onClick={() => setViewMode('approvals')} className="text-sm text-[#007e65] hover:underline font-medium">
                          Ver todas ({pendingUsers.length}) →
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                  <h3 className="font-bold text-gray-900 mb-4">Status das Consultas</h3>
                  <div className="space-y-3">
                    {Object.entries(STATUS_LABELS).map(([key, label]) => {
                      const count = appointments.filter(a => a.status === key).length;
                      const pct = appointments.length ? Math.round(count / appointments.length * 100) : 0;
                      return (
                        <div key={key} className="flex items-center gap-3">
                          <span className={cn('px-2 py-0.5 rounded text-xs font-medium w-28 text-center border', STATUS_COLORS[key])}>{label}</span>
                          <div className="flex-1 bg-gray-100 rounded-full h-2">
                            <div className="bg-[#007e65] h-2 rounded-full transition-all" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-sm font-medium text-gray-700 w-8 text-right">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* APPOINTMENTS */}
          {viewMode === 'appointments' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex-1 relative min-w-48">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Buscar por paciente ou médico..."
                    className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                </div>
                <select value={filter} onChange={e => setFilter(e.target.value)}
                  className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#007e65]">
                  <option value="all">Todos os Status</option>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        {['Paciente', 'Médico', 'Data/Hora', 'Tipo', 'Status', 'Pagamento', 'Ações'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {filteredAppointments.length === 0 ? (
                        <tr><td colSpan={7} className="py-12 text-center text-gray-400">Nenhuma consulta encontrada</td></tr>
                      ) : filteredAppointments.map(appt => (
                        <tr key={appt.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-medium text-gray-900 text-sm">{appt.patientName}</div>
                            <div className="text-xs text-gray-500">{appt.patientEmail}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-sm text-gray-900">{appt.doctorName}</div>
                            <div className="text-xs text-gray-500">{appt.specialtyName}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-sm text-gray-900">{formatDateBR(appt.date)}</div>
                            <div className="text-xs text-gray-500">{appt.time}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn('px-2 py-1 rounded text-xs font-medium', appt.consultationType === 'telemedicina' ? 'bg-blue-50 text-blue-700' : 'bg-gray-50 text-gray-600')}>
                              {appt.consultationType === 'telemedicina' ? '📹 Telemed.' : '🏥 Presencial'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <select value={appt.status} onChange={e => handleStatusUpdate(appt.id, e.target.value)}
                              className={cn('px-2 py-1 rounded text-xs font-medium border cursor-pointer focus:outline-none', STATUS_COLORS[appt.status])}>
                              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn('px-2 py-1 rounded text-xs font-medium', appt.paymentStatus === 'paid' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600')}>
                              {appt.paymentStatus === 'paid' ? '✓ Pago' : '✗ Pendente'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <button onClick={() => { setSelectedAppointment(appt); setIsRecordModalOpen(true); }}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Prontuário">
                                <FileText size={15} />
                              </button>
                              <button onClick={() => { setTrackingAppointment(appt); }}
                                className="p-1.5 text-purple-600 hover:bg-purple-50 rounded transition-colors" title="Rastrear">
                                <MapPin size={15} />
                              </button>
                              {appt.consultationType === 'telemedicina' && (
                                <button onClick={() => { setSelectedAppointment(appt); setIsActiveCallOpen(true); }}
                                  className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors" title="Teleconsulta">
                                  <Video size={15} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* EXAMS */}
          {viewMode === 'exams' && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-gray-100">
                <h3 className="font-bold text-gray-900">Agendamentos de Exames</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      {['Paciente', 'Exame', 'Laboratório', 'Data', 'Status', 'Protocolo'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {examBookings.length === 0 ? (
                      <tr><td colSpan={6} className="py-12 text-center text-gray-400">Nenhum exame agendado</td></tr>
                    ) : examBookings.map(exam => (
                      <tr key={exam.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{exam.patientName}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{exam.examType}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{exam.labName}</td>
                        <td className="px-4 py-3 text-sm text-gray-500">{formatDateBR(exam.date)} {exam.time}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs font-medium">{exam.status}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-500 font-mono">{exam.protocolNumber}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* USERS */}
          {viewMode === 'users' && (
            <div className="space-y-4">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input placeholder="Buscar usuários..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
              </div>
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        {['Usuário', 'Papel', 'Status', 'Cadastro', 'Ações'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {users.filter(u => !searchTerm || u.name?.toLowerCase().includes(searchTerm.toLowerCase()) || u.email?.toLowerCase().includes(searchTerm.toLowerCase())).map(u => (
                        <tr key={u.uid} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(u.name || 'U')}&background=007e65&color=fff&size=32`}
                                className="w-8 h-8 rounded-full" alt="" />
                              <div>
                                <div className="font-medium text-sm text-gray-900">{u.name}</div>
                                <div className="text-xs text-gray-500">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn('px-2 py-1 rounded text-xs font-medium',
                              u.role === 'admin' ? 'bg-red-100 text-red-700' :
                              u.role === 'doctor' ? 'bg-blue-100 text-blue-700' :
                              u.role === 'staff' ? 'bg-purple-100 text-purple-700' :
                              'bg-gray-100 text-gray-700')}>
                              {u.role === 'admin' ? 'Admin' : u.role === 'doctor' ? 'Médico' : u.role === 'staff' ? 'Recepção' : 'Paciente'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn('px-2 py-1 rounded text-xs font-medium',
                              u.status === 'pending_approval' ? 'bg-yellow-100 text-yellow-700' :
                              u.status === 'rejected' ? 'bg-red-100 text-red-700' :
                              'bg-green-100 text-green-700')}>
                              {u.status === 'pending_approval' ? 'Aguardando' : u.status === 'rejected' ? 'Rejeitado' : 'Ativo'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-500">
                            {u.createdAt?.toDate ? u.createdAt.toDate().toLocaleDateString('pt-BR') : '—'}
                          </td>
                          <td className="px-4 py-3">
                            <button onClick={() => updateDoc(doc(db, 'users', u.uid), { role: u.role === 'patient' ? 'staff' : 'patient' })}
                              className="text-xs text-[#007e65] hover:underline">Alterar papel</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* APPROVALS */}
          {viewMode === 'approvals' && (
            <div className="space-y-4">
              {pendingUsers.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-16 text-center">
                  <CheckCircle size={48} className="mx-auto mb-4 text-green-400" />
                  <h3 className="font-bold text-gray-900 mb-2">Tudo em dia!</h3>
                  <p className="text-gray-500">Não há solicitações pendentes de aprovação.</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                    <AlertCircle size={18} className="text-yellow-600" />
                    <p className="text-sm text-yellow-800 font-medium">{pendingUsers.length} solicitação(ões) aguardando sua aprovação</p>
                  </div>
                  {pendingUsers.map(u => (
                    <motion.div key={u.uid} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                      className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                      <div className="flex items-start gap-4">
                        <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(u.name || 'U')}&background=007e65&color=fff&size=56`}
                          className="w-14 h-14 rounded-full" alt="" />
                        <div className="flex-1">
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="font-bold text-gray-900">{u.name}</h4>
                              <p className="text-sm text-gray-500">{u.email}</p>
                              <p className="text-sm text-gray-600 mt-1">
                                Solicitou acesso como <strong>{u.requestedRole === 'doctor' ? 'Médico' : u.requestedRole === 'staff' ? 'Recepcionista' : u.requestedRole}</strong>
                              </p>
                            </div>
                            <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs font-medium">Aguardando</span>
                          </div>
                          <div className="flex gap-3 mt-4">
                            <button onClick={() => handleApprove(u)} disabled={actionLoading === u.uid}
                              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-50">
                              {actionLoading === u.uid ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                              Aprovar
                            </button>
                            <button onClick={() => handleReject(u.uid)} disabled={actionLoading === u.uid}
                              className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors">
                              <XCircle size={15} />
                              Rejeitar
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </>
              )}
            </div>
          )}

          {/* CLINICS */}
          {viewMode === 'clinics' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">{clinics.length} clínica(s) cadastrada(s)</p>
                <button onClick={() => setIsAddingClinic(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-[#007e65] text-white rounded-lg text-sm font-medium hover:bg-[#006354] transition-colors">
                  <Plus size={16} /> Nova Clínica
                </button>
              </div>

              {isAddingClinic && (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                  <h3 className="font-bold text-gray-900 mb-4">Adicionar Clínica</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { label: 'Nome', key: 'name', placeholder: 'Clínica Central' },
                      { label: 'Endereço', key: 'address', placeholder: 'Rua das Flores, 123' },
                      { label: 'Cidade', key: 'city', placeholder: 'São Paulo' },
                      { label: 'Telefone', key: 'phone', placeholder: '(11) 99999-9999' },
                    ].map(field => (
                      <div key={field.key}>
                        <label className="text-sm font-medium text-gray-700 mb-1 block">{field.label}</label>
                        <input value={(newClinic as any)[field.key]} placeholder={field.placeholder}
                          onChange={e => setNewClinic(prev => ({ ...prev, [field.key]: e.target.value }))}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                      </div>
                    ))}
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-1 block">Estado</label>
                      <select value={newClinic.state} onChange={e => setNewClinic(prev => ({ ...prev, state: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]">
                        {['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-3 mt-4">
                    <button onClick={handleAddClinic} className="px-4 py-2 bg-[#007e65] text-white rounded-lg text-sm font-medium hover:bg-[#006354]">
                      Salvar Clínica
                    </button>
                    <button onClick={() => setIsAddingClinic(false)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200">
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {clinics.map(clinic => (
                  <div key={clinic.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    <img src={clinic.imageUrl || `https://picsum.photos/seed/${clinic.id}/400/160`} className="w-full h-32 object-cover" alt="" />
                    <div className="p-4">
                      <h4 className="font-bold text-gray-900 mb-1">{clinic.name}</h4>
                      <p className="text-sm text-gray-500 flex items-center gap-1 mb-3"><MapPin size={13} /> {clinic.address}, {clinic.city}</p>
                      <p className="text-sm text-gray-500 flex items-center gap-1"><Phone size={13} /> {clinic.phone}</p>
                      <div className="flex gap-2 mt-3">
                        <button onClick={() => { setSelectedClinicForBranding(clinic); setViewMode('branding'); }}
                          className="flex-1 py-2 bg-[#007e65]/10 text-[#007e65] rounded-lg text-xs font-medium hover:bg-[#007e65]/20 transition-colors">
                          <Palette size={13} className="inline mr-1" /> Personalizar
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BRANDING */}
          {viewMode === 'branding' && (
            <div className="space-y-5">
              {!selectedClinicForBranding ? (
                <div>
                  <p className="text-gray-600 mb-4">Selecione uma clínica para personalizar:</p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {clinics.map(c => (
                      <button key={c.id} onClick={() => setSelectedClinicForBranding(c)}
                        className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 text-left hover:border-[#007e65] transition-colors">
                        <div className="font-bold text-gray-900">{c.name}</div>
                        <div className="text-sm text-gray-500">{c.city}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="font-bold text-gray-900">Personalizar: {selectedClinicForBranding.name}</h3>
                    <button onClick={() => setSelectedClinicForBranding(null)} className="text-sm text-gray-500 hover:text-gray-700">← Voltar</button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {[
                      { label: 'Nome da Clínica', key: 'name' },
                      { label: 'URL Logo', key: 'logoUrl', placeholder: 'https://...' },
                      { label: 'Hostname', key: 'hostname', placeholder: 'minha-clinica.com' },
                    ].map(f => (
                      <div key={f.key}>
                        <label className="text-sm font-medium text-gray-700 block mb-1">{f.label}</label>
                        <input value={(brandingForm as any)[f.key]} placeholder={f.placeholder}
                          onChange={e => setBrandingForm(p => ({ ...p, [f.key]: e.target.value }))}
                          className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                      </div>
                    ))}
                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1">Cor Primária</label>
                      <div className="flex gap-2">
                        <input type="color" value={brandingForm.primaryColor}
                          onChange={e => setBrandingForm(p => ({ ...p, primaryColor: e.target.value }))}
                          className="w-12 h-10 rounded border border-gray-200 cursor-pointer" />
                        <input value={brandingForm.primaryColor}
                          onChange={e => setBrandingForm(p => ({ ...p, primaryColor: e.target.value }))}
                          className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none" />
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1">Cor Secundária</label>
                      <div className="flex gap-2">
                        <input type="color" value={brandingForm.secondaryColor}
                          onChange={e => setBrandingForm(p => ({ ...p, secondaryColor: e.target.value }))}
                          className="w-12 h-10 rounded border border-gray-200 cursor-pointer" />
                        <input value={brandingForm.secondaryColor}
                          onChange={e => setBrandingForm(p => ({ ...p, secondaryColor: e.target.value }))}
                          className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none" />
                      </div>
                    </div>
                  </div>
                  <div className="mt-6">
                    <h4 className="font-medium text-gray-900 mb-3">Módulos Ativos</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {[
                        { key: 'telemedicine', label: 'Telemedicina', icon: Video },
                        { key: 'exams', label: 'Exames', icon: Microscope },
                        { key: 'pharmacy', label: 'Farmácia', icon: Package },
                        { key: 'ai', label: 'IA Assistente', icon: BrainCircuit },
                      ].map(m => (
                        <button key={m.key} onClick={() => setBrandingForm(p => ({ ...p, modules: { ...p.modules, [m.key]: !p.modules[m.key] } }))}
                          className={cn('flex items-center gap-2 p-3 rounded-xl border-2 text-sm font-medium transition-all',
                            brandingForm.modules[m.key] ? 'border-[#007e65] bg-[#007e65]/5 text-[#007e65]' : 'border-gray-200 text-gray-500')}>
                          <m.icon size={16} />
                          {m.label}
                          {brandingForm.modules[m.key] ? <Unlock size={14} className="ml-auto" /> : <Lock size={14} className="ml-auto" />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-3 mt-6">
                    <button onClick={handleSaveBranding} disabled={isSavingBranding}
                      className="flex items-center gap-2 px-5 py-2.5 bg-[#007e65] text-white rounded-lg font-medium hover:bg-[#006354] transition-colors disabled:opacity-50">
                      {isSavingBranding ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                      Salvar Personalização
                    </button>
                    <button onClick={() => setSelectedClinicForBranding(null)} className="px-5 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200">
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ANALYTICS */}
          {viewMode === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Taxa de Ocupação', value: appointments.length ? `${Math.round(appointments.filter(a => a.status === 'completed').length / appointments.length * 100)}%` : '0%', color: 'text-blue-600' },
                  { label: 'Ticket Médio', value: appointments.length ? `R$ ${Math.round(revenue / appointments.length)}` : 'R$ 0', color: 'text-green-600' },
                  { label: 'Taxa de Cancelamento', value: appointments.length ? `${Math.round(appointments.filter(a => a.status === 'cancelled').length / appointments.length * 100)}%` : '0%', color: 'text-red-600' },
                  { label: 'NPS Médio', value: '4.7 ★', color: 'text-yellow-600' },
                ].map((m, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                    <p className="text-sm text-gray-500 mb-1">{m.label}</p>
                    <p className={cn('text-2xl font-bold', m.color)}>{m.value}</p>
                  </div>
                ))}
              </div>
              <PopulationHealthDashboard onBack={() => setViewMode('dashboard')} />
            </div>
          )}

          {/* BILLING */}
          {viewMode === 'billing' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { label: 'Receita Total', value: `R$ ${revenue.toLocaleString('pt-BR')}`, desc: 'Todas as consultas pagas', color: 'text-green-700', bg: 'bg-green-50' },
                  { label: 'Pendente', value: `R$ ${appointments.filter(a => a.paymentStatus === 'unpaid').reduce((s, a) => s + a.price, 0).toLocaleString('pt-BR')}`, desc: 'Consultas não pagas', color: 'text-yellow-700', bg: 'bg-yellow-50' },
                  { label: 'Reembolsos', value: 'R$ 0', desc: 'Este mês', color: 'text-red-700', bg: 'bg-red-50' },
                ].map((c, i) => (
                  <div key={i} className={cn('rounded-xl p-5 border', c.bg)}>
                    <p className="text-sm text-gray-600 mb-1">{c.label}</p>
                    <p className={cn('text-3xl font-bold mb-1', c.color)}>{c.value}</p>
                    <p className="text-xs text-gray-500">{c.desc}</p>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-gray-100">
                  <h3 className="font-bold text-gray-900">Transações Recentes</h3>
                </div>
                <div className="divide-y divide-gray-50">
                  {appointments.filter(a => a.paymentStatus === 'paid').slice(0, 10).map(a => (
                    <div key={a.id} className="px-5 py-3.5 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm text-gray-900">{a.patientName}</p>
                        <p className="text-xs text-gray-500">{a.doctorName} · {formatDateBR(a.date)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-green-700">R$ {a.price?.toLocaleString('pt-BR')}</p>
                        <p className="text-xs text-gray-400">Consulta</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {viewMode === 'settings' && (
            <div className="space-y-5">
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                <h3 className="font-bold text-gray-900 mb-4">Configurações da Plataforma</h3>
                <div className="space-y-4">
                  {[
                    { label: 'Notificações por E-mail', desc: 'Receber alertas de novos agendamentos' },
                    { label: 'Notificações WhatsApp', desc: 'Notificar pacientes via WhatsApp' },
                    { label: 'Confirmação Automática', desc: 'Confirmar consultas automaticamente após pagamento' },
                    { label: 'Lembrete 24h', desc: 'Enviar lembrete 24h antes da consulta' },
                  ].map((s, i) => (
                    <div key={i} className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
                      <div>
                        <p className="font-medium text-sm text-gray-900">{s.label}</p>
                        <p className="text-xs text-gray-500">{s.desc}</p>
                      </div>
                      <button className="w-12 h-6 bg-[#007e65] rounded-full relative">
                        <div className="w-5 h-5 bg-white rounded-full absolute right-0.5 top-0.5 shadow-sm" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                <h3 className="font-bold text-gray-900 mb-4">Informações da Conta</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide block mb-1">Tenant ID</label>
                    <p className="font-mono text-sm bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-700">{tenantId}</p>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 uppercase tracking-wide block mb-1">Plano Ativo</label>
                    <p className="text-sm font-medium text-[#007e65] bg-[#007e65]/5 border border-[#007e65]/20 rounded-lg px-3 py-2">Pro · Ativo</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AUDIT */}
          {viewMode === 'audit' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-500">{auditLogs.length} registro(s) de auditoria</p>
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <Shield size={14} />
                  Todas as ações são registradas automaticamente
                </div>
              </div>

              {auditLogs.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-12 text-center">
                  <Shield size={40} className="mx-auto mb-3 text-gray-300" />
                  <p className="text-gray-500 font-medium">Nenhum log de auditoria encontrado</p>
                  <p className="text-sm text-gray-400 mt-1">Os logs aparecerão conforme ações forem realizadas na plataforma</p>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          {['Data/Hora', 'Usuário', 'Ação', 'Recurso', 'Detalhes'].map(h => (
                            <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {auditLogs.map(log => (
                          <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                              {log.createdAt?.toDate ? log.createdAt.toDate().toLocaleString('pt-BR') : '—'}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(log.userName || 'U')}&background=007e65&color=fff&size=28`}
                                  className="w-7 h-7 rounded-full" alt="" />
                                <div>
                                  <p className="text-sm font-medium text-gray-900">{log.userName}</p>
                                  <p className="text-xs text-gray-400">{log.userId?.slice(0, 8)}...</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium',
                                log.action?.includes('create') || log.action?.includes('add') ? 'bg-green-100 text-green-700' :
                                log.action?.includes('delete') ? 'bg-red-100 text-red-700' :
                                log.action?.includes('update') || log.action?.includes('approve') ? 'bg-blue-100 text-blue-700' :
                                'bg-gray-100 text-gray-700')}>
                                {log.action}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600">
                              <span className="font-medium">{log.resourceType}</span>
                              {log.resourceId && <span className="text-xs text-gray-400 ml-1 font-mono">#{log.resourceId.slice(0, 8)}</span>}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-500 max-w-xs truncate">{log.details || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Audit stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total de Ações', value: auditLogs.length, color: 'text-gray-900' },
                  { label: 'Hoje', value: auditLogs.filter(l => l.createdAt?.toDate?.()?.toDateString() === new Date().toDateString()).length, color: 'text-blue-600' },
                  { label: 'Alterações', value: auditLogs.filter(l => l.action?.includes('update')).length, color: 'text-orange-600' },
                  { label: 'Criações', value: auditLogs.filter(l => l.action?.includes('create') || l.action?.includes('add')).length, color: 'text-green-600' },
                ].map((s, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
                    <p className="text-xs text-gray-500 mb-1">{s.label}</p>
                    <p className={cn('text-2xl font-bold', s.color)}>{s.value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {isRecordModalOpen && selectedAppointment && (
        <MedicalRecordModal appointment={selectedAppointment} onClose={() => setIsRecordModalOpen(false)} />
      )}
      {isChatOpen && selectedAppointment && (
        <ChatRoom appointment={selectedAppointment} user={null} userProfile={null} onClose={() => setIsChatOpen(false)} />
      )}
      {isActiveCallOpen && selectedAppointment && (
        <TeleconsultationRoom appointment={selectedAppointment} user={null} onClose={() => setIsActiveCallOpen(false)} />
      )}
      {trackingAppointment && (
        <AppointmentTracking appointment={trackingAppointment} onClose={() => setTrackingAppointment(null)} />
      )}
    </div>
  );
}
