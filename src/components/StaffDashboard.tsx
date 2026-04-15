import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, Filter, Plus, Calendar, Clock, User, CheckCircle2, XCircle,
  Phone, MessageSquare, Video, MapPin, Activity, LayoutDashboard,
  Users, Microscope, Bell, LogOut, ChevronRight, RefreshCw, Hash,
  Monitor, AlertCircle, CheckCircle, Loader2, FileText, ArrowRight,
  DollarSign, Settings, Edit3, Star, X, Building2, Stethoscope
} from 'lucide-react';
import { db, collection, onSnapshot, query, where, orderBy, updateDoc, doc, Timestamp, addDoc, auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { Appointment, UserProfile } from '../types';
import { formatDateBR, cn } from '../lib/utils';

interface StaffDashboardProps {
  userProfile: UserProfile | null;
  onNavigate: (view: string) => void;
}

type StaffView = 'queue' | 'checkin' | 'appointments' | 'patients' | 'tv';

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

export function StaffDashboard({ userProfile, onNavigate }: StaffDashboardProps) {
  const [activeView, setActiveView] = useState<StaffView>('queue');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Check-in state
  const [checkinProtocol, setCheckinProtocol] = useState('');
  const [checkinResult, setCheckinResult] = useState<Appointment | null>(null);
  const [checkinError, setCheckinError] = useState('');
  const [isChecking, setIsChecking] = useState(false);

  // New appointment state
  const [showNewApptForm, setShowNewApptForm] = useState(false);
  const [newAppt, setNewAppt] = useState({
    patientName: '', patientEmail: '', patientPhone: '',
    doctorName: '', specialtyName: '', date: '', time: '', reason: ''
  });
  const [isSavingAppt, setIsSavingAppt] = useState(false);

  const tenantId = window.location.hostname;
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    const q = query(
      collection(db, 'appointments'),
      where('tenantId', '==', tenantId),
      orderBy('createdAt', 'desc')
    );
    return onSnapshot(q, snap => {
      setAppointments(snap.docs.map(d => ({ id: d.id, ...d.data() } as Appointment)));
    });
  }, []);

  const handleStatusUpdate = async (apptId: string, status: string) => {
    const appt = appointments.find(a => a.id === apptId);
    await updateDoc(doc(db, 'appointments', apptId), {
      status,
      trackingHistory: [...(appt?.trackingHistory || []), {
        status, timestamp: Timestamp.now(), message: STATUS_LABELS[status] || status
      }]
    });
  };

  const handleCheckin = async () => {
    if (!checkinProtocol.trim()) return;
    setIsChecking(true);
    setCheckinResult(null);
    setCheckinError('');

    const found = appointments.find(a =>
      a.protocolNumber?.toLowerCase() === checkinProtocol.trim().toLowerCase() ||
      a.patientName?.toLowerCase().includes(checkinProtocol.trim().toLowerCase()) ||
      a.patientPhone === checkinProtocol.trim()
    );

    if (found) {
      setCheckinResult(found);
    } else {
      setCheckinError('Nenhuma consulta encontrada para o protocolo/nome/telefone informado.');
    }
    setIsChecking(false);
  };

  const handleConfirmArrival = async (appt: Appointment) => {
    await handleStatusUpdate(appt.id, 'arrived');
    setCheckinResult({ ...appt, status: 'arrived' });
  };

  const handleSaveNewAppt = async () => {
    if (!newAppt.patientName || !newAppt.doctorName || !newAppt.date || !newAppt.time) {
      return alert('Preencha os campos obrigatórios');
    }
    setIsSavingAppt(true);
    try {
      const proto = `IDM-${Date.now().toString().slice(-8).toUpperCase()}`;
      await addDoc(collection(db, 'appointments'), {
        tenantId,
        ...newAppt,
        patientUid: `staff_${Date.now()}`,
        status: 'confirmed',
        paymentStatus: 'unpaid',
        price: 0,
        protocolNumber: proto,
        consultationType: 'presencial',
        priority: 'normal',
        trackingHistory: [{ status: 'created', timestamp: Timestamp.now(), message: 'Agendado pela recepção' }],
        createdAt: Timestamp.now()
      });
      setShowNewApptForm(false);
      setNewAppt({ patientName: '', patientEmail: '', patientPhone: '', doctorName: '', specialtyName: '', date: '', time: '', reason: '' });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingAppt(false);
    }
  };

  const todayAppts = appointments.filter(a => a.date === today);
  const queue = todayAppts.filter(a => ['confirmed', 'arrived', 'in_progress'].includes(a.status))
    .sort((a, b) => a.time.localeCompare(b.time));
  const pendingPayments = appointments.filter(a => a.paymentStatus === 'unpaid' && !['cancelled', 'no_show'].includes(a.status));

  const handleLogout = async () => {
    await signOut(auth);
    onNavigate('home');
  };

  const MENU_ITEMS = [
    { id: 'queue', label: 'Fila de Atendimento', icon: Activity, badge: queue.filter(a => a.status === 'arrived').length },
    { id: 'checkin', label: 'Check-in', icon: CheckCircle2 },
    { id: 'appointments', label: 'Agendamentos', icon: Calendar, badge: todayAppts.length },
    { id: 'patients', label: 'Pacientes', icon: Users },
    { id: 'tv', label: 'Painel TV', icon: Monitor },
  ] as const;

  const filteredAppts = appointments.filter(a =>
    !searchTerm || a.patientName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.doctorName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.protocolNumber?.includes(searchTerm)
  );

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <div className="w-60 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-100">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-[#007e65] rounded-lg flex items-center justify-center">
              <Activity size={17} className="text-white" />
            </div>
            <div>
              <p className="font-bold text-sm text-gray-900">IDMedic</p>
              <p className="text-xs text-gray-500">Recepção</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3">
          {MENU_ITEMS.map(item => (
            <button key={item.id} onClick={() => setActiveView(item.id as StaffView)}
              className={cn('w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all mb-1',
                activeView === item.id ? 'bg-[#007e65] text-white' : 'text-gray-600 hover:bg-gray-50')}>
              <item.icon size={17} />
              <span className="flex-1 text-left">{item.label}</span>
              {'badge' in item && item.badge > 0 && (
                <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">{item.badge}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="p-3 border-t border-gray-100">
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all">
            <LogOut size={16} />Sair
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-gray-900 text-lg">{MENU_ITEMS.find(m => m.id === activeView)?.label}</h1>
            <p className="text-sm text-gray-500">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          </div>
          <div className="flex items-center gap-3">
            {pendingPayments.length > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 border border-orange-200 rounded-xl text-sm text-orange-700">
                <DollarSign size={14} />
                {pendingPayments.length} pendente(s)
              </div>
            )}
            <button onClick={() => setShowNewApptForm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#007e65] text-white rounded-xl text-sm font-medium hover:bg-[#006354] transition-colors">
              <Plus size={16} /> Novo Agendamento
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">

          {/* QUEUE */}
          {activeView === 'queue' && (
            <div className="space-y-5">
              {/* Queue stats */}
              <div className="grid grid-cols-4 gap-4">
                {[
                  { label: 'Hoje', value: todayAppts.length, color: 'text-blue-700 bg-blue-50' },
                  { label: 'Aguardando', value: queue.filter(a => a.status === 'arrived').length, color: 'text-purple-700 bg-purple-50' },
                  { label: 'Em Atend.', value: queue.filter(a => a.status === 'in_progress').length, color: 'text-orange-700 bg-orange-50' },
                  { label: 'Concluídas', value: todayAppts.filter(a => a.status === 'completed').length, color: 'text-green-700 bg-green-50' },
                ].map((s, i) => (
                  <div key={i} className={cn('rounded-xl p-4 border', s.color.split(' ')[1], 'border-' + s.color.split(' ')[1].replace('bg-', ''))}>
                    <p className={cn('text-2xl font-bold', s.color.split(' ')[0])}>{s.value}</p>
                    <p className="text-sm text-gray-600">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Queue list */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                  <h3 className="font-bold text-gray-900">Fila Atual</h3>
                  <button onClick={() => window.location.reload()} className="text-gray-400 hover:text-gray-600">
                    <RefreshCw size={16} />
                  </button>
                </div>
                {queue.length === 0 ? (
                  <div className="py-12 text-center text-gray-400">
                    <Activity size={40} className="mx-auto mb-3 opacity-30" />
                    <p>Fila vazia no momento</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {queue.map((appt, idx) => (
                      <div key={appt.id} className="px-4 py-3.5 flex items-center gap-4 hover:bg-gray-50">
                        <div className="w-8 h-8 bg-[#007e65]/10 rounded-full flex items-center justify-center text-sm font-bold text-[#007e65] flex-shrink-0">
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900">{appt.patientName}</p>
                          <p className="text-sm text-gray-500">{appt.doctorName} · {appt.time}</p>
                        </div>
                        <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium border', STATUS_COLORS[appt.status])}>
                          {STATUS_LABELS[appt.status]}
                        </span>
                        <div className="flex gap-2">
                          {appt.status === 'confirmed' && (
                            <button onClick={() => handleStatusUpdate(appt.id, 'arrived')}
                              className="px-3 py-1.5 bg-purple-50 text-purple-700 rounded-lg text-xs font-medium hover:bg-purple-100">
                              Chegou
                            </button>
                          )}
                          {appt.status === 'arrived' && (
                            <button onClick={() => handleStatusUpdate(appt.id, 'in_progress')}
                              className="px-3 py-1.5 bg-orange-50 text-orange-700 rounded-lg text-xs font-medium hover:bg-orange-100">
                              Chamar
                            </button>
                          )}
                          <button onClick={() => handleStatusUpdate(appt.id, 'no_show')}
                            className="px-3 py-1.5 bg-gray-50 text-gray-500 rounded-lg text-xs font-medium hover:bg-gray-100">
                            Ausente
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CHECK-IN */}
          {activeView === 'checkin' && (
            <div className="max-w-lg space-y-5">
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                <h3 className="font-bold text-gray-900 mb-4">Check-in de Paciente</h3>
                <p className="text-sm text-gray-500 mb-4">Busque pelo número do protocolo, nome ou telefone do paciente.</p>
                <div className="flex gap-3">
                  <div className="relative flex-1">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      value={checkinProtocol}
                      onChange={e => setCheckinProtocol(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleCheckin()}
                      placeholder="Protocolo, nome ou telefone..."
                      className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]"
                    />
                  </div>
                  <button onClick={handleCheckin} disabled={isChecking}
                    className="px-4 py-2.5 bg-[#007e65] text-white rounded-xl text-sm font-medium hover:bg-[#006354] disabled:opacity-50">
                    {isChecking ? <Loader2 size={15} className="animate-spin" /> : 'Buscar'}
                  </button>
                </div>

                {checkinError && (
                  <div className="mt-4 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                    <AlertCircle size={15} />
                    {checkinError}
                  </div>
                )}

                {checkinResult && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-4 p-4 border-2 border-[#007e65] bg-[#007e65]/5 rounded-xl">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h4 className="font-bold text-gray-900">{checkinResult.patientName}</h4>
                        <p className="text-sm text-gray-600">{checkinResult.doctorName} · {checkinResult.time}</p>
                        <p className="text-xs text-gray-400 font-mono mt-0.5"># {checkinResult.protocolNumber}</p>
                      </div>
                      <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium border', STATUS_COLORS[checkinResult.status])}>
                        {STATUS_LABELS[checkinResult.status]}
                      </span>
                    </div>
                    {checkinResult.status === 'confirmed' && (
                      <button onClick={() => handleConfirmArrival(checkinResult)}
                        className="w-full py-2.5 bg-[#007e65] text-white rounded-xl text-sm font-bold hover:bg-[#006354] flex items-center justify-center gap-2">
                        <CheckCircle2 size={16} /> Confirmar Chegada
                      </button>
                    )}
                    {checkinResult.status === 'arrived' && (
                      <div className="flex items-center gap-2 p-3 bg-purple-50 rounded-xl text-sm text-purple-700">
                        <CheckCircle size={15} />
                        Check-in realizado. Aguardando chamada.
                      </div>
                    )}
                  </motion.div>
                )}
              </div>

              {/* Today's upcoming */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
                <h3 className="font-bold text-gray-900 mb-3">Próximos de Hoje</h3>
                <div className="space-y-2">
                  {todayAppts.filter(a => a.status === 'confirmed').slice(0, 5).map(appt => (
                    <div key={appt.id} className="flex items-center gap-3 p-3 border border-gray-100 rounded-xl hover:bg-gray-50 cursor-pointer"
                      onClick={() => { setCheckinProtocol(appt.protocolNumber || appt.patientName); setCheckinResult(appt); }}>
                      <User size={16} className="text-gray-400" />
                      <div className="flex-1">
                        <p className="font-medium text-sm text-gray-900">{appt.patientName}</p>
                        <p className="text-xs text-gray-500">{appt.time} · {appt.doctorName}</p>
                      </div>
                      <ChevronRight size={14} className="text-gray-400" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* APPOINTMENTS */}
          {activeView === 'appointments' && (
            <div className="space-y-4">
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Buscar por paciente, médico ou protocolo..."
                    className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        {['Paciente', 'Médico', 'Data/Hora', 'Tipo', 'Status', 'Pagamento', 'Ações'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {filteredAppts.length === 0 ? (
                        <tr><td colSpan={7} className="py-10 text-center text-gray-400">Nenhum agendamento encontrado</td></tr>
                      ) : filteredAppts.map(appt => (
                        <tr key={appt.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <p className="font-medium text-sm text-gray-900">{appt.patientName}</p>
                            <p className="text-xs text-gray-400 font-mono">{appt.protocolNumber}</p>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">{appt.doctorName}</td>
                          <td className="px-4 py-3">
                            <p className="text-sm text-gray-900">{formatDateBR(appt.date)}</p>
                            <p className="text-xs text-gray-500">{appt.time}</p>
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
                            <div className="flex gap-1">
                              {appt.patientPhone && (
                                <a href={`tel:${appt.patientPhone}`} className="p-1.5 text-green-600 hover:bg-green-50 rounded">
                                  <Phone size={14} />
                                </a>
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

          {/* TV Panel redirect */}
          {activeView === 'tv' && (
            <div className="text-center py-16">
              <Monitor size={48} className="mx-auto mb-4 text-gray-300" />
              <h3 className="font-bold text-gray-900 mb-2">Painel de Recepção</h3>
              <p className="text-gray-500 mb-4">Abra o painel TV em uma segunda tela para exibir a fila de atendimento.</p>
              <button onClick={() => onNavigate('tv')}
                className="px-6 py-3 bg-[#007e65] text-white rounded-xl font-medium hover:bg-[#006354]">
                Abrir Painel TV
              </button>
            </div>
          )}

          {/* PATIENTS */}
          {activeView === 'patients' && (
            <div className="space-y-4">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input placeholder="Buscar pacientes..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
              </div>
              {(() => {
                const map = new Map<string, { name: string; phone: string; uid: string; count: number; last: Appointment }>();
                appointments.forEach(a => {
                  if (!map.has(a.patientUid)) map.set(a.patientUid, { name: a.patientName, phone: a.patientPhone || '', uid: a.patientUid, count: 1, last: a });
                  else { const p = map.get(a.patientUid)!; p.count++; if (a.date > p.last.date) p.last = a; }
                });
                return [...map.values()].filter(p => !searchTerm || p.name.toLowerCase().includes(searchTerm.toLowerCase()));
              })().map(p => (
                <div key={p.uid} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4">
                  <div className="w-10 h-10 bg-[#007e65]/10 rounded-full flex items-center justify-center">
                    <User size={18} className="text-[#007e65]" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{p.name}</p>
                    <p className="text-sm text-gray-500">{p.count} consulta(s) · {p.phone || 'sem telefone'}</p>
                  </div>
                  {p.phone && (
                    <a href={`tel:${p.phone}`} className="p-2 text-green-600 hover:bg-green-50 rounded-lg">
                      <Phone size={16} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* New Appointment Modal */}
      {showNewApptForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={e => { if (e.target === e.currentTarget) setShowNewApptForm(false); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-gray-900 text-lg">Novo Agendamento</h3>
              <button onClick={() => setShowNewApptForm(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              {[
                { label: 'Nome do Paciente *', key: 'patientName', placeholder: 'João da Silva' },
                { label: 'E-mail', key: 'patientEmail', placeholder: 'joao@email.com' },
                { label: 'Telefone', key: 'patientPhone', placeholder: '(11) 99999-9999' },
                { label: 'Médico *', key: 'doctorName', placeholder: 'Dr. Nome' },
                { label: 'Especialidade', key: 'specialtyName', placeholder: 'Clínico Geral' },
              ].map(f => (
                <div key={f.key}>
                  <label className="text-xs font-medium text-gray-700 block mb-1">{f.label}</label>
                  <input value={(newAppt as any)[f.key]} placeholder={f.placeholder}
                    onChange={e => setNewAppt(p => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">Data *</label>
                  <input type="date" value={newAppt.date} onChange={e => setNewAppt(p => ({ ...p, date: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-700 block mb-1">Horário *</label>
                  <input type="time" value={newAppt.time} onChange={e => setNewAppt(p => ({ ...p, time: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-1">Motivo</label>
                <textarea value={newAppt.reason} onChange={e => setNewAppt(p => ({ ...p, reason: e.target.value }))}
                  rows={2} placeholder="Motivo da consulta..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#007e65]" />
              </div>
            </div>
            <div className="flex gap-3 mt-4">
              <button onClick={handleSaveNewAppt} disabled={isSavingAppt}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[#007e65] text-white rounded-xl text-sm font-medium hover:bg-[#006354] disabled:opacity-50">
                {isSavingAppt ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle size={15} />}
                Agendar
              </button>
              <button onClick={() => setShowNewApptForm(false)} className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
