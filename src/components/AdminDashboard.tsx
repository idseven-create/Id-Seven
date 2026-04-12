import { useState, useEffect } from 'react';
import { db, collection, onSnapshot, query, orderBy, updateDoc, doc, Timestamp, addDoc, handleFirestoreError, OperationType, setDoc, where, limit, arrayUnion } from '../firebase';
import { Appointment, ExamBooking, UserProfile, Clinic, AuditLog } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Clock, User, CheckCircle2, XCircle, ExternalLink, Activity, Search, FileText, Bell, MessageSquare, Video, Microscope, Phone, ShieldCheck, Globe, CreditCard, Zap, ChevronRight, Palette, Image as ImageIcon, Save, Loader2, X, Shield, Download, Plus, BrainCircuit, MapPin, Mail } from 'lucide-react';
import { MedicalRecordModal } from './MedicalRecordModal';
import { ChatRoom } from './ChatRoom';
import { TeleconsultationRoom } from './TeleconsultationRoom';
import { sendNotification } from './NotificationCenter';
import { NotificationService } from '../services/NotificationService';
import { AppointmentTracking } from './AppointmentTracking';
import { PopulationHealthDashboard } from './PopulationHealthDashboard';
import { formatDateBR, formatDateTimeBR } from '../lib/utils';
import { ClinicConfig } from '../types';

interface AdminDashboardProps {
  onNavigate?: (view: any) => void;
}

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isActiveCallOpen, setIsActiveCallOpen] = useState(false);
  const [examBookings, setExamBookings] = useState<ExamBooking[]>([]);
  const [viewMode, setViewMode] = useState<'appointments' | 'exams' | 'users' | 'approvals' | 'clinics' | 'checklist' | 'whatsapp_test' | 'audit' | 'billing' | 'population_health'>('appointments');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [pendingUsers, setPendingUsers] = useState<UserProfile[]>([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    const tenantId = window.location.hostname;
    const q = query(
      collection(db, 'users'), 
      where('tenantId', '==', tenantId),
      where('status', '==', 'pending_approval'),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
      setPendingUsers(data);
    });
    return () => unsubscribe();
  }, []);

  const handleApprove = async (user: UserProfile) => {
    setActionLoading(user.uid);
    try {
      const tempPassword = Math.random().toString(36).slice(-8);
      
      const response = await fetch((import.meta.env.VITE_API_URL || '') + '/api/admin/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.uid,
          email: user.email,
          name: user.name,
          role: user.requestedRole || 'doctor',
          password: tempPassword
        })
      });

      if (!response.ok) throw new Error('Falha ao aprovar');
      
      alert(`Usuário ${user.name} aprovado! E-mail enviado.`);
    } catch (error) {
      console.error(error);
      alert('Erro ao aprovar usuário.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (userId: string) => {
    if (!window.confirm('Tem certeza que deseja rejeitar esta solicitação?')) return;
    
    setActionLoading(userId);
    try {
      await updateDoc(doc(db, 'users', userId), {
        status: 'rejected'
      });
    } catch (error) {
      console.error(error);
      alert('Erro ao rejeitar usuário.');
    } finally {
      setActionLoading(null);
    }
  };
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isAddingClinic, setIsAddingClinic] = useState(false);
  const [newClinic, setNewClinic] = useState({ name: '', address: '', city: '', state: '', phone: '', imageUrl: 'https://picsum.photos/seed/clinic/800/600' });
  
  // Branding State
  const [selectedClinicForBranding, setSelectedClinicForBranding] = useState<Clinic | null>(null);
  const [trackingAppointment, setTrackingAppointment] = useState<Appointment | null>(null);
  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [brandingForm, setBrandingForm] = useState({
    name: '',
    logoUrl: '',
    faviconUrl: '',
    primaryColor: '#2563eb',
    secondaryColor: '#4f46e5',
    hostname: '',
    modules: { telemedicine: true, exams: true, pharmacy: false } as Record<string, boolean>
  });

  useEffect(() => {
    if (!selectedClinicForBranding) return;
    
    const unsubscribe = onSnapshot(doc(db, 'clinic_configs', selectedClinicForBranding.id), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as ClinicConfig;
        setBrandingForm({
          name: data.name || selectedClinicForBranding.name,
          logoUrl: data.logoUrl || '',
          faviconUrl: data.faviconUrl || '',
          primaryColor: data.primaryColor || '#2563eb',
          secondaryColor: data.secondaryColor || '#4f46e5',
          hostname: data.hostname || '',
          modules: data.modules || { telemedicine: true, exams: true, pharmacy: false }
        });
      } else {
        setBrandingForm({
          name: selectedClinicForBranding.name,
          logoUrl: '',
          faviconUrl: '',
          primaryColor: '#2563eb',
          secondaryColor: '#4f46e5',
          hostname: '',
          modules: { telemedicine: true, exams: true, pharmacy: false }
        });
      }
    });
    return () => unsubscribe();
  }, [selectedClinicForBranding]);

  const handleSaveBranding = async () => {
    if (!selectedClinicForBranding) return;
    setIsSavingBranding(true);
    try {
      await setDoc(doc(db, 'clinic_configs', selectedClinicForBranding.id), {
        ...brandingForm,
        clinicId: selectedClinicForBranding.id,
        updatedAt: new Date()
      }, { merge: true });
      setSelectedClinicForBranding(null);
    } catch (error) {
      console.error('Error saving branding:', error);
    } finally {
      setIsSavingBranding(false);
    }
  };

  useEffect(() => {
    const tenantId = window.location.hostname;
    const q = query(
      collection(db, 'appointments'), 
      where('tenantId', '==', tenantId),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
      setAppointments(data);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const tenantId = window.location.hostname;
    const q = query(
      collection(db, 'exam_bookings'), 
      where('tenantId', '==', tenantId),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ExamBooking));
      setExamBookings(data);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const tenantId = window.location.hostname;
    const q = query(
      collection(db, 'users'), 
      where('tenantId', '==', tenantId),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile));
      setUsers(data);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'clinics'), orderBy('name', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Clinic));
      setClinics(data);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const tenantId = window.location.hostname;
    const q = query(
      collection(db, 'audit_logs'),
      where('tenantId', '==', tenantId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setAuditLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AuditLog)));
    });
    return () => unsubscribe();
  }, []);

  const handleStatusUpdate = async (id: string, status: Appointment['status']) => {
    try {
      const apt = appointments.find(a => a.id === id);
      if (!apt) return;

      const statusMessages: Record<string, string> = {
        confirmed: 'Sua consulta foi confirmada pelo médico/clínica.',
        arrived: 'Paciente confirmou chegada na recepção. Aguarde ser chamado.',
        in_progress: 'Consulta em andamento no consultório.',
        completed: 'Consulta finalizada com sucesso.',
        cancelled: 'Consulta cancelada.'
      };

      await updateDoc(doc(db, 'appointments', id), { 
        status,
        trackingHistory: arrayUnion({
          status,
          timestamp: Timestamp.now(),
          message: statusMessages[status] || 'Status atualizado.'
        })
      });
      
      let title = '';
      let message = '';
      let type: 'info' | 'success' | 'warning' = 'info';

      if (status === 'confirmed') {
        title = 'Consulta Confirmada';
        message = `Sua consulta com ${apt.doctorName} foi confirmada para ${apt.date} às ${apt.time}.`;
        type = 'success';
      } else if (status === 'arrived') {
        title = 'Paciente na Recepção';
        message = `O paciente ${apt.patientName} chegou para a consulta com ${apt.doctorName}.`;
        type = 'info';
      } else if (status === 'in_progress') {
        title = 'Consulta Iniciada';
        message = `A consulta de ${apt.patientName} com ${apt.doctorName} começou.`;
        type = 'info';
      } else if (status === 'completed') {
        title = 'Consulta Concluída';
        message = `Sua consulta com ${apt.doctorName} foi concluída. Deixe sua avaliação!`;
        type = 'info';
      } else if (status === 'cancelled') {
        title = 'Consulta Cancelada';
        message = `Sua consulta com ${apt.doctorName} foi cancelada.`;
        type = 'warning';
      }

      if (title) {
        await sendNotification(apt.patientUid, title, message, type);
        
        // WhatsApp Notification on status change
        const patientPhone = (apt as any).patientPhone;
        if (patientPhone) {
          const waMessage = `*🔔 ATUALIZAÇÃO DE CONSULTA*

Olá *${apt.patientName}*, o status da sua consulta mudou:

📍 *Novo Status:* ${status.toUpperCase()}
👨‍⚕️ *Médico:* ${apt.doctorName}
🆔 *Protocolo:* ${apt.protocolNumber || 'N/A'}

_${statusMessages[status] || ''}_

Acompanhe em tempo real pelo seu portal!`;
          await NotificationService.sendWhatsApp(patientPhone, waMessage);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${id}`);
    }
  };

  const handleAddClinic = async () => {
    if (!newClinic.name || !newClinic.address) return;
    try {
      await addDoc(collection(db, 'clinics'), newClinic);
      setIsAddingClinic(false);
      setNewClinic({ name: '', address: '', city: '', state: '', phone: '', imageUrl: 'https://picsum.photos/seed/clinic/800/600' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'clinics');
    }
  };

  const handleExamStatusUpdate = async (id: string, status: ExamBooking['status']) => {
    try {
      const booking = examBookings.find(b => b.id === id);
      if (!booking) return;

      const messages: Record<string, string> = {
        preparing: `*🧪 ATUALIZAÇÃO DE EXAME*

Olá! Seu exame de *${booking.examType}* entrou em fase de *PREPARAÇÃO*. 

Por favor, siga as instruções de preparo enviadas anteriormente.`,
        arrived: `*📍 CHEGADA CONFIRMADA*

Confirmamos sua chegada ao laboratório *${booking.labName}*. 
Por favor, aguarde na recepção, você será chamado em breve.`,
        in_progress: `*🔬 EXAME EM REALIZAÇÃO*

Seu exame de *${booking.examType}* está sendo realizado agora.`,
        completed: `*✅ EXAME CONCLUÍDO*

Seu exame foi concluído com sucesso! 
Nossa equipe técnica já está processando os dados.`,
        results_ready: `*📄 RESULTADOS DISPONÍVEIS*

Boas notícias! Os resultados do seu exame de *${booking.examType}* já estão disponíveis na plataforma IDMedic.

Acesse seu portal para visualizar.`
      };

      const newHistory = [
        ...booking.trackingHistory,
        {
          status,
          timestamp: Timestamp.now(),
          message: messages[status] || `Status atualizado para ${status}`
        }
      ];

      await updateDoc(doc(db, 'exam_bookings', id), { 
        status,
        trackingHistory: newHistory
      });

      // Real WhatsApp Notification
      const response = await NotificationService.sendWhatsApp(booking.patientWhatsapp, messages[status] || `Status do exame atualizado para ${status}`);
      
      if (response.success) {
        console.log(`[WhatsApp Notification Sent] To: ${booking.patientWhatsapp}`);
      } else {
        console.error(`[WhatsApp Notification Failed] To: ${booking.patientWhatsapp}`, response.details);
      }
      
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `exam_bookings/${id}`);
    }
  };

  const handleUserRoleUpdate = async (userId: string, role: UserProfile['role']) => {
    try {
      await updateDoc(doc(db, 'users', userId), { role });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const filteredAppointments = appointments.filter(apt => {
    const matchesFilter = filter === 'all' || apt.status === filter;
    const matchesSearch = 
      apt.doctorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      apt.patientName.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const filteredExams = examBookings.filter(booking => {
    return booking.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
           booking.examType.toLowerCase().includes(searchTerm.toLowerCase()) ||
           booking.labName.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const stats = {
    total: appointments.length,
    pending: appointments.filter(a => a.status === 'pending').length,
    confirmed: appointments.filter(a => a.status === 'confirmed').length,
    completed: appointments.filter(a => a.status === 'completed').length,
  };

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Painel Administrativo</h1>
            <p className="text-gray-500 mt-1">Gerencie todos os agendamentos da plataforma.</p>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total', value: stats.total, color: 'blue' },
              { label: 'Pendentes', value: stats.pending, color: 'yellow' },
              { label: 'Confirmados', value: stats.confirmed, color: 'green' },
              { label: 'Concluídos', value: stats.completed, color: 'purple' },
            ].map((stat, i) => (
              <div key={i} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">{stat.label}</p>
                <p className={`text-2xl font-bold text-${stat.color}-600`}>{stat.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50/50">
            <div className="flex items-center gap-4 w-full sm:w-auto">
              <div className="flex bg-gray-100 p-1 rounded-xl">
                <button 
                  onClick={() => setViewMode('appointments')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'appointments' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Consultas
                </button>
                <button 
                  onClick={() => setViewMode('exams')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'exams' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Exames
                </button>
                <button 
                  onClick={() => setViewMode('users')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'users' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Usuários
                </button>
                <button 
                  onClick={() => setViewMode('approvals')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all relative ${viewMode === 'approvals' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Aprovações
                  {pendingUsers.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">
                      {pendingUsers.length}
                    </span>
                  )}
                </button>
                <button 
                  onClick={() => setViewMode('clinics')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'clinics' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Clínicas
                </button>
                <button 
                  onClick={() => setViewMode('checklist')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'checklist' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Checklist
                </button>
                <button 
                  onClick={() => setViewMode('whatsapp_test')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'whatsapp_test' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Teste WhatsApp
                </button>
                <button 
                  onClick={() => setViewMode('audit')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'audit' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Auditoria
                </button>
                <button 
                  onClick={() => setViewMode('billing')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'billing' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Faturamento TISS
                </button>
                <button 
                  onClick={() => setViewMode('population_health')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'population_health' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Saúde Populacional
                </button>
                {onNavigate && (
                  <button 
                    onClick={() => onNavigate('tv')}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition-all flex items-center gap-2"
                  >
                    <Activity size={14} />
                    Painel TV
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border border-gray-200 flex-1 max-w-md">
                <Search size={18} className="text-gray-400" />
                <input 
                  type="text" 
                  placeholder="Buscar por médico ou paciente..."
                  className="bg-transparent border-none focus:ring-0 text-sm w-full"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            
            {viewMode === 'appointments' && (
              <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0">
                {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f as any)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap ${
                      filter === f 
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' 
                        : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {f === 'all' ? 'Todos' : f}
                  </button>
                ))}
              </div>
            )}
          </div>

          {viewMode === 'appointments' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100">
                    <th className="px-6 py-4">Paciente</th>
                    <th className="px-6 py-4">Médico</th>
                    <th className="px-6 py-4">Data/Hora</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredAppointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
                            <User size={16} />
                          </div>
                          <div>
                            <p className="font-bold text-gray-900 text-sm">{apt.patientName}</p>
                            <p className="text-xs text-gray-500">{apt.patientEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-semibold text-gray-900 text-sm">{apt.doctorName}</p>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-600">
                          <p className="flex items-center gap-1"><Calendar size={12} /> {apt.date}</p>
                          <p className="flex items-center gap-1"><Clock size={12} /> {apt.time}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          apt.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                          apt.status === 'arrived' ? 'bg-yellow-100 text-yellow-700' :
                          apt.status === 'in_progress' ? 'bg-purple-100 text-purple-700' :
                          apt.status === 'pending' ? 'bg-blue-100 text-blue-700' :
                          apt.status === 'completed' ? 'bg-gray-100 text-gray-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {apt.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {apt.rndsSyncStatus?.status === 'synced' && (
                            <div className="p-2 text-blue-600" title="Sincronizado com RNDS">
                              <Globe size={18} />
                            </div>
                          )}
                          {apt.status === 'pending' && (
                            <button 
                              onClick={() => handleStatusUpdate(apt.id, 'confirmed')}
                              className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                              title="Confirmar"
                            >
                              <CheckCircle2 size={18} />
                            </button>
                          )}
                          {apt.status === 'confirmed' && (
                            <button 
                              onClick={() => handleStatusUpdate(apt.id, 'arrived')}
                              className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors"
                              title="Marcar Chegada"
                            >
                              <MapPin size={18} />
                            </button>
                          )}
                          {apt.status === 'arrived' && (
                            <button 
                              onClick={() => handleStatusUpdate(apt.id, 'in_progress')}
                              className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                              title="Iniciar Consulta"
                            >
                              <Activity size={18} />
                            </button>
                          )}
                          {apt.status === 'in_progress' && (
                            <button 
                              onClick={() => handleStatusUpdate(apt.id, 'completed')}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Concluir"
                            >
                              <CheckCircle2 size={18} />
                            </button>
                          )}
                          <button 
                            onClick={() => setTrackingAppointment(apt)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Rastrear"
                          >
                            <MapPin size={18} />
                          </button>
                          {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                            <button 
                              onClick={() => handleStatusUpdate(apt.id, 'cancelled')}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Cancelar"
                            >
                              <XCircle size={18} />
                            </button>
                          )}
                          {apt.status === 'completed' && (
                            <button 
                              onClick={() => {
                                setSelectedAppointment(apt);
                                setIsRecordModalOpen(true);
                              }}
                              className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                              title="Prontuário"
                            >
                              <FileText size={18} />
                            </button>
                          )}
                          {apt.teleconsultationLink && apt.status === 'confirmed' && (
                            <button 
                              onClick={() => {
                                setSelectedAppointment(apt);
                                setIsActiveCallOpen(true);
                              }}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Entrar na Consulta"
                            >
                              <Video size={18} />
                            </button>
                          )}
                          <button 
                            onClick={() => {
                              setSelectedAppointment(apt);
                              setIsChatOpen(true);
                            }}
                            className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Chat"
                          >
                            <MessageSquare size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredAppointments.length === 0 && (
                <div className="py-20 text-center text-gray-500">
                  Nenhum agendamento encontrado.
                </div>
              )}
            </div>
          ) : viewMode === 'exams' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100">
                    <th className="px-6 py-4">Paciente</th>
                    <th className="px-6 py-4">Exame / Lab</th>
                    <th className="px-6 py-4">Protocolo / Prioridade</th>
                    <th className="px-6 py-4">Data/Hora</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredExams.map((booking) => (
                    <tr key={booking.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center text-green-600">
                            <User size={16} />
                          </div>
                          <div>
                            <p className="font-bold text-gray-900 text-sm">{booking.patientName}</p>
                            <p className="text-xs text-gray-500 flex items-center gap-1">
                              <Phone size={10} /> {booking.patientWhatsapp}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-bold text-gray-900 text-sm">{booking.examType}</p>
                        <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">{booking.labName}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-xs font-bold text-gray-900 mb-1">{booking.protocolNumber || 'N/A'}</p>
                        <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          booking.priority === 'urgent' ? 'bg-red-100 text-red-700' :
                          booking.priority === 'preferential' ? 'bg-amber-100 text-amber-700' :
                          'bg-blue-100 text-blue-700'
                        }`}>
                          {booking.priority === 'preferential' ? 'Preferencial' : booking.priority || 'Normal'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-600">
                          <p className="flex items-center gap-1"><Calendar size={12} /> {formatDateBR(booking.date)}</p>
                          <p className="flex items-center gap-1"><Clock size={12} /> {booking.time}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <select 
                          value={booking.status}
                          onChange={(e) => handleExamStatusUpdate(booking.id, e.target.value as ExamBooking['status'])}
                          className={`text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border-none focus:ring-2 focus:ring-blue-500 ${
                            booking.status === 'completed' ? 'bg-green-100 text-green-700' :
                            booking.status === 'in_progress' ? 'bg-purple-100 text-purple-700' :
                            booking.status === 'results_ready' ? 'bg-blue-100 text-blue-700' :
                            'bg-gray-100 text-gray-700'
                          }`}
                        >
                          <option value="scheduled">Agendado</option>
                          <option value="preparing">Preparação</option>
                          <option value="arrived">Chegou</option>
                          <option value="in_progress">Em Realização</option>
                          <option value="completed">Concluído</option>
                          <option value="results_ready">Resultado Pronto</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => window.open(`https://wa.me/${booking.patientWhatsapp.replace(/\D/g, '')}`, '_blank')}
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="WhatsApp"
                        >
                          <Phone size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredExams.length === 0 && (
                <div className="py-20 text-center text-gray-500">
                  Nenhum exame encontrado.
                </div>
              )}
            </div>
          ) : viewMode === 'approvals' ? (
            <div className="divide-y divide-gray-100">
              {pendingUsers.length === 0 ? (
                <div className="p-12 text-center text-gray-500">Nenhuma solicitação pendente no momento.</div>
              ) : (
                pendingUsers.map(user => (
                  <div key={user.uid} className="p-6 hover:bg-gray-50 transition-colors flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-xl">
                        {user.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900">{user.name}</h3>
                        <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                          <span className="flex items-center gap-1"><Mail size={14} /> {user.email}</span>
                          <span className="px-2 py-0.5 bg-gray-100 rounded-full text-xs font-medium">
                            {user.requestedRole === 'doctor' ? 'Médico' : user.requestedRole === 'clinic' ? 'Clínica' : 'Staff'}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <button 
                        onClick={() => handleReject(user.uid)}
                        disabled={actionLoading === user.uid}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-full transition-colors disabled:opacity-50"
                        title="Rejeitar"
                      >
                        <XCircle size={24} />
                      </button>
                      <button 
                        onClick={() => handleApprove(user)}
                        disabled={actionLoading === user.uid}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-full transition-colors disabled:opacity-50"
                      >
                        {actionLoading === user.uid ? 'Processando...' : (
                          <>
                            <CheckCircle2 size={18} />
                            Aprovar e Enviar Acesso
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : viewMode === 'users' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100">
                    <th className="px-6 py-4">Usuário</th>
                    <th className="px-6 py-4">Email</th>
                    <th className="px-6 py-4">Função</th>
                    <th className="px-6 py-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {users.filter(u => u.name.toLowerCase().includes(searchTerm.toLowerCase()) || u.email.toLowerCase().includes(searchTerm.toLowerCase())).map((user) => (
                    <tr key={user.uid} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4 font-bold text-gray-900 text-sm">{user.name}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">{user.email}</td>
                      <td className="px-6 py-4">
                        <select 
                          value={user.role}
                          onChange={(e) => handleUserRoleUpdate(user.uid, e.target.value as any)}
                          className="text-xs font-bold bg-gray-100 border-none rounded-lg px-3 py-1 focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="patient">Paciente</option>
                          <option value="doctor">Médico</option>
                          <option value="staff">Staff/Recepção</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button className="text-blue-600 hover:underline text-xs font-bold">Ver Perfil</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : viewMode === 'clinics' ? (
            <div className="p-8">
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-xl font-bold text-gray-900">Unidades de Atendimento</h2>
                <button 
                  onClick={() => setIsAddingClinic(true)}
                  className="bg-blue-600 text-white px-6 py-2 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all"
                >
                  Nova Unidade
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {clinics.map((clinic) => (
                  <div key={clinic.id} className="bg-gray-50 p-6 rounded-3xl border border-gray-100">
                    <h3 className="font-bold text-gray-900 mb-1">{clinic.name}</h3>
                    <p className="text-xs text-gray-500 mb-4">{clinic.address}, {clinic.city}</p>
                    <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                      <span className="text-[10px] font-bold text-gray-400 uppercase">{clinic.phone}</span>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => setSelectedClinicForBranding(clinic)}
                          className="text-indigo-600 hover:bg-indigo-50 p-2 rounded-lg transition-colors"
                          title="Personalizar Marca"
                        >
                          <Palette size={16} />
                        </button>
                        <button className="text-blue-600 hover:underline text-xs font-bold">Editar</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : viewMode === 'whatsapp_test' ? (
            <div className="p-8">
              <div className="max-w-xl mx-auto">
                <div className="text-center mb-8">
                  <div className="w-16 h-16 bg-green-50 text-green-600 rounded-3xl flex items-center justify-center mx-auto mb-4">
                    <Phone size={32} />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900">Teste de Integração WhatsApp</h2>
                  <p className="text-gray-500 mt-2">Valide se as suas configurações de API estão corretas.</p>
                </div>

                <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
                  <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Número de Teste (com DDD)</label>
                      <input 
                        id="test-phone"
                        type="text" 
                        placeholder="Ex: 11999999999"
                        className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <button 
                      onClick={async () => {
                        const phone = (document.getElementById('test-phone') as HTMLInputElement).value;
                        if (!phone) return alert('Digite um número');
                        const btn = document.getElementById('test-btn') as HTMLButtonElement;
                        const resultDiv = document.getElementById('test-result');
                        if (btn) btn.disabled = true;
                        if (resultDiv) resultDiv.innerHTML = 'Enviando...';
                        
                        try {
                          const res = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/notifications/whatsapp/test?phone=${phone}`);
                          const data = await res.json();
                          if (resultDiv) {
                            resultDiv.innerHTML = `
                              <div class="mt-4 p-4 rounded-2xl ${data.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'} text-xs">
                                <p class="font-bold">${data.success ? 'Sucesso!' : 'Erro na API'}</p>
                                <pre class="mt-2 overflow-auto max-h-40">${JSON.stringify(data, null, 2)}</pre>
                              </div>
                            `;
                          }
                        } catch (e: any) {
                          if (resultDiv) resultDiv.innerHTML = `<div class="mt-4 p-4 bg-red-50 text-red-700 rounded-2xl text-xs">Erro fatal: ${e.message}</div>`;
                        } finally {
                          if (btn) btn.disabled = false;
                        }
                      }}
                      id="test-btn"
                      className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all disabled:opacity-50"
                    >
                      Enviar Mensagem de Teste
                    </button>
                    <div id="test-result"></div>
                  </div>
                </div>

                <div className="mt-8 p-6 bg-blue-50 rounded-3xl border border-blue-100">
                  <h4 className="text-sm font-bold text-blue-900 mb-2">Guia de Resolução de Problemas:</h4>
                  <ul className="text-xs text-blue-700 space-y-2 list-disc pl-4">
                    <li><b>"Instance not found":</b> O ID da instância na URL está errado ou a instância foi removida no painel do provedor.</li>
                    <li><b>"Unauthorized":</b> Verifique se o <b>WHATSAPP_API_KEY</b> está correto.</li>
                    <li><b>Dica:</b> Use <code>{"{{INSTANCE}}"}</code> na URL para que o sistema preencha automaticamente com o valor de <b>WHATSAPP_INSTANCE</b>.</li>
                    <li><b>Exemplo Z-API:</b> <code>https://api.z-api.io/instances/{"{{INSTANCE}}"}/token/{"{{TOKEN}}"}/send-text</code></li>
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8">
              <div className="max-w-3xl mx-auto space-y-8">
                <div className="text-center mb-12">
                  <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-4">
                    <Zap size={32} />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900">Checklist de Lançamento</h2>
                  <p className="text-gray-500 mt-2">Siga estes passos para colocar a plataforma em produção 100%.</p>
                </div>

                <div className="grid gap-4">
                  {[
                    {
                      icon: <ShieldCheck className="text-green-600" />,
                      title: "Conformidade LGPD",
                      desc: "Páginas de Termos e Privacidade implementadas. Consentimento do usuário ativo.",
                      status: "Pronto",
                      statusColor: "green"
                    },
                    {
                      icon: <CreditCard className="text-blue-600" />,
                      title: "Meios de Pagamento (Stripe)",
                      desc: "Estrutura de API implementada. Configure as chaves no arquivo .env para ativar pagamentos reais.",
                      status: "Pronto (Estrutura)",
                      statusColor: "green"
                    },
                    {
                      icon: <Globe className="text-purple-600" />,
                      title: "Domínio Customizado",
                      desc: "Apontar DNS para o servidor de produção (ex: app.suaclinica.com.br).",
                      status: "Pendente",
                      statusColor: "yellow"
                    },
                    {
                      icon: <MessageSquare className="text-green-500" />,
                      title: "WhatsApp API Oficial",
                      desc: "Estrutura de API implementada. Configure WHATSAPP_API_URL no .env para ativar notificações reais.",
                      status: "Pronto (Estrutura)",
                      statusColor: "green"
                    },
                    {
                      icon: <Bell className="text-orange-500" />,
                      title: "Push Notifications",
                      desc: "Estrutura de API implementada. Configure FIREBASE_SERVER_KEY no .env para ativar alertas reais.",
                      status: "Pronto (Estrutura)",
                      statusColor: "green"
                    }
                  ].map((item, i) => (
                    <div key={i} className="bg-white p-6 rounded-3xl border border-gray-100 flex items-start gap-6 hover:border-blue-100 transition-all">
                      <div className="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center shrink-0">
                        {item.icon}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <h3 className="font-bold text-gray-900">{item.title}</h3>
                          <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest bg-${item.statusColor}-100 text-${item.statusColor}-700`}>
                            {item.status}
                          </span>
                        </div>
                        <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-gray-900 p-8 rounded-[2.5rem] text-white mt-12">
                  <h3 className="text-xl font-bold mb-4">Pronto para o Go-Live?</h3>
                  <p className="text-gray-400 text-sm mb-8 leading-relaxed">
                    Após completar os itens pendentes, você pode solicitar a auditoria final de segurança e ativar o tráfego real.
                  </p>
                  <button className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all flex items-center justify-center gap-2">
                    Solicitar Auditoria de Produção
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {viewMode === 'audit' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-gray-900">Logs de Auditoria (LGPD)</h2>
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <Shield size={14} /> Monitoramento em tempo real ativado
                </div>
              </div>

              <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100">
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Data/Hora</th>
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Usuário</th>
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Ação</th>
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Recurso</th>
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Detalhes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="px-8 py-6">
                            <p className="text-sm font-medium text-gray-900">{formatDateTimeBR(log.createdAt)}</p>
                          </td>
                          <td className="px-8 py-6">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 bg-blue-50 rounded-full flex items-center justify-center text-blue-600">
                                <User size={14} />
                              </div>
                              <div>
                                <p className="text-sm font-bold text-gray-900">{log.userName}</p>
                                <p className="text-[10px] text-gray-400 uppercase font-medium">ID: {log.userId.slice(0, 8)}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-8 py-6">
                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              log.action.includes('CREATE') ? 'bg-green-100 text-green-700' :
                              log.action.includes('DELETE') ? 'bg-red-100 text-red-700' :
                              'bg-blue-100 text-blue-700'
                            }`}>
                              {log.action}
                            </span>
                          </td>
                          <td className="px-8 py-6">
                            <p className="text-xs font-medium text-gray-600 uppercase tracking-tight">{log.resourceType}</p>
                          </td>
                          <td className="px-8 py-6">
                            <p className="text-sm text-gray-500">{log.details}</p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {viewMode === 'billing' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Faturamento TISS / TUSS</h2>
                  <p className="text-sm text-gray-500">Gerenciamento de guias e convênios médicos</p>
                </div>
                <div className="flex gap-3">
                  <button className="flex items-center gap-2 bg-white border border-gray-100 px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-50 transition-all">
                    <Download size={14} /> Exportar XML TISS
                  </button>
                  <button className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100">
                    <Plus size={14} /> Nova Guia Manual
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[
                  { label: 'Aguardando Envio', value: appointments.filter(a => a.billing?.status === 'pending').length, color: 'amber' },
                  { label: 'Enviadas', value: appointments.filter(a => a.billing?.status === 'submitted').length, color: 'blue' },
                  { label: 'Pagas', value: appointments.filter(a => a.billing?.status === 'paid').length, color: 'green' },
                  { label: 'Glosadas (Negadas)', value: appointments.filter(a => a.billing?.status === 'denied').length, color: 'red' },
                ].map((stat, i) => (
                  <div key={i} className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">{stat.label}</p>
                    <p className={`text-2xl font-bold text-${stat.color}-600`}>{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100">
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Guia / Data</th>
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Paciente / Convênio</th>
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Procedimento (TUSS)</th>
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Valor</th>
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status</th>
                        <th className="px-8 py-6 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {appointments.filter(a => a.paymentStatus === 'unpaid' || a.billing).map((app) => (
                        <tr key={app.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="px-8 py-6">
                            <p className="text-sm font-bold text-gray-900">#{app.billing?.guideNumber || app.id.slice(0, 8).toUpperCase()}</p>
                            <p className="text-[10px] text-gray-400">{app.date}</p>
                          </td>
                          <td className="px-8 py-6">
                            <p className="text-sm font-bold text-gray-900">{app.patientName}</p>
                            <p className="text-[10px] text-blue-600 font-bold uppercase">{app.billing?.insuranceName || 'Particular / Convênio Pendente'}</p>
                          </td>
                          <td className="px-8 py-6">
                            <p className="text-xs font-medium text-gray-600">{app.billing?.tussCode || '10101012'}</p>
                            <p className="text-[10px] text-gray-400">Consulta em Consultório</p>
                          </td>
                          <td className="px-8 py-6">
                            <p className="text-sm font-bold text-gray-900">R$ {app.price.toFixed(2)}</p>
                          </td>
                          <td className="px-8 py-6">
                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              app.billing?.status === 'paid' ? 'bg-green-100 text-green-700' :
                              app.billing?.status === 'submitted' ? 'bg-blue-100 text-blue-700' :
                              app.billing?.status === 'denied' ? 'bg-red-100 text-red-700' :
                              'bg-amber-100 text-amber-700'
                            }`}>
                              {app.billing?.status || 'Pendente'}
                            </span>
                          </td>
                          <td className="px-8 py-6">
                            <button className="p-2 text-gray-400 hover:text-blue-600 transition-colors">
                              <ExternalLink size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {viewMode === 'population_health' && (
          <PopulationHealthDashboard onBack={() => setViewMode('appointments')} />
        )}
      </div>

      {isRecordModalOpen && selectedAppointment && (
        <MedicalRecordModal 
          appointment={selectedAppointment}
          onClose={() => setIsRecordModalOpen(false)}
        />
      )}

      {isChatOpen && selectedAppointment && (
        <ChatRoom 
          appointment={selectedAppointment}
          currentUserId="admin-id" // In a real app, this would be the doctor's UID
          currentUserName="Dr. Admin"
          onClose={() => setIsChatOpen(false)}
        />
      )}

      {isActiveCallOpen && selectedAppointment && (
        <TeleconsultationRoom 
          appointment={selectedAppointment}
          currentUserId="admin-id"
          currentUserName="Administrador"
          onClose={() => setIsActiveCallOpen(false)}
        />
      )}

      {trackingAppointment && (
        <AppointmentTracking 
          appointment={trackingAppointment}
          onClose={() => setTrackingAppointment(null)}
        />
      )}

      {isAddingClinic && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => setIsAddingClinic(false)} />
          <div className="relative bg-white w-full max-w-md rounded-[3rem] p-8 shadow-2xl">
            <h2 className="text-2xl font-bold mb-6">Nova Unidade</h2>
            <div className="space-y-4">
              <input 
                type="text" 
                placeholder="Nome da Unidade"
                className="w-full p-4 bg-gray-50 border-none rounded-2xl"
                value={newClinic.name}
                onChange={e => setNewClinic({...newClinic, name: e.target.value})}
              />
              <input 
                type="text" 
                placeholder="Endereço"
                className="w-full p-4 bg-gray-50 border-none rounded-2xl"
                value={newClinic.address}
                onChange={e => setNewClinic({...newClinic, address: e.target.value})}
              />
              <div className="grid grid-cols-2 gap-4">
                <input 
                  type="text" 
                  placeholder="Cidade"
                  className="w-full p-4 bg-gray-50 border-none rounded-2xl"
                  value={newClinic.city}
                  onChange={e => setNewClinic({...newClinic, city: e.target.value})}
                />
                <input 
                  type="text" 
                  placeholder="Estado"
                  className="w-full p-4 bg-gray-50 border-none rounded-2xl"
                  value={newClinic.state}
                  onChange={e => setNewClinic({...newClinic, state: e.target.value})}
                />
              </div>
              <input 
                type="text" 
                placeholder="Telefone"
                className="w-full p-4 bg-gray-50 border-none rounded-2xl"
                value={newClinic.phone}
                onChange={e => setNewClinic({...newClinic, phone: e.target.value})}
              />
              <button 
                onClick={handleAddClinic}
                className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all"
              >
                Salvar Unidade
              </button>
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {selectedClinicForBranding && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedClinicForBranding(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white w-full max-w-4xl rounded-[3rem] p-8 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Personalização White Label</h2>
                  <p className="text-sm text-gray-500">Configurando marca para: {selectedClinicForBranding.name}</p>
                </div>
                <button onClick={() => setSelectedClinicForBranding(null)} className="text-gray-400 hover:text-gray-600">
                  <X size={24} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Nome da Plataforma</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                      value={brandingForm.name}
                      onChange={e => setBrandingForm({...brandingForm, name: e.target.value})}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">URL do Logotipo</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                      value={brandingForm.logoUrl}
                      onChange={e => setBrandingForm({...brandingForm, logoUrl: e.target.value})}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">URL do Favicon</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                      value={brandingForm.faviconUrl}
                      onChange={e => setBrandingForm({...brandingForm, faviconUrl: e.target.value})}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Domínio Personalizado</label>
                    <input 
                      type="text" 
                      placeholder="ex: clinica-x.idmedic.com"
                      className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                      value={brandingForm.hostname || ''}
                      onChange={e => setBrandingForm({...brandingForm, hostname: e.target.value})}
                    />
                  </div>

                  <div className="space-y-4">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Módulos Ativos</label>
                    <div className="grid grid-cols-2 gap-3">
                      {['telemedicine', 'exams', 'pharmacy', 'billing'].map(module => (
                        <button
                          key={module}
                          onClick={() => setBrandingForm({
                            ...brandingForm,
                            modules: { ...brandingForm.modules, [module]: !brandingForm.modules?.[module] }
                          })}
                          className={`p-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-between ${
                            brandingForm.modules?.[module] 
                              ? 'bg-blue-50 border-blue-200 text-blue-600' 
                              : 'bg-gray-50 border-gray-100 text-gray-400'
                          }`}
                        >
                          {module.charAt(0).toUpperCase() + module.slice(1)}
                          <div className={`w-2 h-2 rounded-full ${brandingForm.modules?.[module] ? 'bg-blue-500' : 'bg-gray-300'}`} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Cor Primária</label>
                      <input 
                        type="color" 
                        className="w-full h-12 p-1 bg-gray-50 border-none rounded-xl cursor-pointer"
                        value={brandingForm.primaryColor}
                        onChange={e => setBrandingForm({...brandingForm, primaryColor: e.target.value})}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Cor Secundária</label>
                      <input 
                        type="color" 
                        className="w-full h-12 p-1 bg-gray-50 border-none rounded-xl cursor-pointer"
                        value={brandingForm.secondaryColor}
                        onChange={e => setBrandingForm({...brandingForm, secondaryColor: e.target.value})}
                      />
                    </div>
                  </div>

                  <button 
                    onClick={handleSaveBranding}
                    disabled={isSavingBranding}
                    className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
                  >
                    {isSavingBranding ? <Loader2 className="animate-spin" /> : <Save size={20} />}
                    Salvar Configurações
                  </button>
                </div>

                <div className="bg-gray-50 rounded-[2rem] p-6 border border-gray-100">
                  <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <ImageIcon size={16} className="text-indigo-600" /> Prévia em Tempo Real
                  </h3>
                  
                  <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="h-10 border-b border-gray-100 flex items-center px-4 justify-between">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-6 h-6 rounded flex items-center justify-center text-white overflow-hidden"
                          style={{ backgroundColor: brandingForm.primaryColor }}
                        >
                          {brandingForm.logoUrl ? (
                            <img src={brandingForm.logoUrl} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <Activity size={12} />
                          )}
                        </div>
                        <span className="text-[10px] font-bold">{brandingForm.name}</span>
                      </div>
                      <div className="w-4 h-4 bg-gray-100 rounded-full" />
                    </div>
                    <div className="p-4 space-y-3">
                      <div className="h-12 bg-gray-50 rounded-xl p-3 flex items-center justify-between">
                        <div className="w-16 h-2 bg-gray-200 rounded-full" />
                        <div 
                          className="w-6 h-6 rounded-lg"
                          style={{ backgroundColor: brandingForm.secondaryColor }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="h-16 bg-gray-50 rounded-xl" />
                        <div className="h-16 bg-gray-50 rounded-xl" />
                      </div>
                    </div>
                  </div>
                  <p className="text-[10px] text-gray-400 mt-4 text-center">
                    As cores e o logotipo serão aplicados automaticamente para todos os usuários vinculados a esta unidade.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
