import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar, Clock, User, Video, ClipboardList, CheckCircle, XCircle, 
  MessageSquare, Search, Filter, Activity, ChevronRight, ExternalLink, 
  ShieldCheck, Lock, MapPin, LayoutDashboard, Settings, CreditCard, 
  Share2, UserCircle, LogOut, Bell, Star, ChevronDown, Plus, Trash2,
  Globe, Phone, Mail, Camera, FileText, DollarSign, Zap, Crown
} from 'lucide-react';
import { db, collection, onSnapshot, query, where, orderBy, doc, updateDoc, Timestamp, handleFirestoreError, OperationType, addDoc } from '../firebase';
import { Appointment, UserProfile, MedicationSchedule } from '../types';
import { TemplateManager } from './TemplateManager';
import { MedicalRecordModal } from './MedicalRecordModal';
import { CheckoutModal } from './CheckoutModal';
import { formatDateBR } from '../lib/utils';

interface DoctorDashboardProps {
  doctorId: string;
  userProfile: UserProfile | null;
  onStartCall?: (appointment: Appointment) => void;
  onStartChat?: (appointment: Appointment) => void;
}

type DashboardView = 'agenda' | 'channels' | 'profile' | 'plans' | 'payments';

export function DoctorDashboard({ doctorId, userProfile, onStartCall, onStartChat }: DoctorDashboardProps) {
  const [activeView, setActiveView] = useState<DashboardView>('agenda');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isMedicalRecordOpen, setIsMedicalRecordOpen] = useState(false);
  const [medicalNotes, setMedicalNotes] = useState('');
  const [prescription, setPrescription] = useState('');
  const [isSigning, setIsSigning] = useState(false);
  const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState(false);
  const [templateTarget, setTemplateTarget] = useState<'notes' | 'prescription'>('notes');
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<{ title: string, amount: number } | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'appointments'),
      where('doctorId', '==', doctorId),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
      setAppointments(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'appointments'));

    return () => unsubscribe();
  }, [doctorId]);

  const handleStatusUpdate = async (appointmentId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'appointments', appointmentId), {
        status: newStatus
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointmentId}`);
    }
  };

  const handleSaveConsultation = async () => {
    if (!selectedAppointment) return;
    try {
      const meds = prescription.split('\n').filter(p => p.trim() !== '');
      const scheduleIds: string[] = [];

      for (const med of meds) {
        const freqMatch = med.match(/(\d+\/\d+h)/i);
        const frequency = freqMatch ? freqMatch[0] : '12/12h';
        
        const scheduleRef = await addDoc(collection(db, 'medication_schedules'), {
          appointmentId: selectedAppointment.id,
          patientUid: selectedAppointment.patientUid,
          doctorName: selectedAppointment.doctorName,
          medicationName: med,
          dosage: 'Conforme prescrição',
          frequency,
          durationDays: 7,
          startDate: new Date().toISOString().split('T')[0],
          logs: [],
          active: true
        });
        scheduleIds.push(scheduleRef.id);
      }

      await updateDoc(doc(db, 'appointments', selectedAppointment.id), {
        medicalNotes,
        prescriptions: meds,
        medicationSchedules: scheduleIds,
        status: 'completed'
      });
      setSelectedAppointment(null);
      setMedicalNotes('');
      setPrescription('');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${selectedAppointment.id}`);
    }
  };

  const handleSignPrescription = async () => {
    if (!selectedAppointment || !prescription) return;
    setIsSigning(true);
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(`${selectedAppointment.id}-${prescription}-${Date.now()}-${selectedAppointment.doctorName}`);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();

      await updateDoc(doc(db, 'appointments', selectedAppointment.id), {
        digitalSignature: {
          signedAt: Timestamp.now(),
          hash: hashHex,
          doctorName: selectedAppointment.doctorName
        }
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${selectedAppointment.id}`);
    } finally {
      setIsSigning(false);
    }
  };

  const filteredAppointments = appointments.filter(apt => {
    const matchesSearch = apt.patientName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || apt.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const SidebarItem = ({ id, icon: Icon, label }: { id: DashboardView, icon: any, label: string }) => (
    <button
      onClick={() => setActiveView(id)}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${
        activeView === id 
          ? 'bg-[#007e65] text-white shadow-lg shadow-[#007e65]/20' 
          : 'text-gray-500 hover:bg-gray-100'
      }`}
    >
      <Icon size={20} />
      <span className="font-bold text-sm">{label}</span>
    </button>
  );

  const renderAgenda = () => (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Agenda</h1>
          <p className="text-gray-500 mt-1">Gerencie suas consultas e prontuários.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="text" 
              placeholder="Buscar paciente..."
              className="pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#007e65] outline-none text-sm w-64"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <select 
            className="px-4 py-2 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#007e65] outline-none text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Todos os Status</option>
            <option value="pending">Pendentes</option>
            <option value="confirmed">Confirmados</option>
            <option value="completed">Concluídos</option>
            <option value="cancelled">Cancelados</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {filteredAppointments.length === 0 ? (
            <div className="bg-white p-12 rounded-[2.5rem] border border-dashed border-gray-200 text-center">
              <Calendar className="mx-auto text-gray-300 mb-4" size={48} />
              <p className="text-gray-500 font-medium">Nenhuma consulta encontrada.</p>
            </div>
          ) : (
            filteredAppointments.map((apt) => (
              <motion.div 
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                key={apt.id}
                className={`bg-white p-6 rounded-[2rem] border transition-all ${selectedAppointment?.id === apt.id ? 'border-[#007e65] shadow-xl shadow-[#007e65]/10' : 'border-gray-100 shadow-sm hover:border-[#007e65]/30'}`}
              >
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-[#007e65]/10 rounded-2xl flex items-center justify-center text-[#007e65] shrink-0">
                      <User size={24} />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">{apt.patientName}</h3>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="flex items-center gap-1 text-xs text-gray-500">
                          <Calendar size={14} /> {formatDateBR(apt.date)}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-gray-500">
                          <Clock size={14} /> {apt.time}
                        </span>
                        {apt.clinicName && (
                          <span className="flex items-center gap-1 text-xs text-[#007e65] font-bold">
                            <MapPin size={14} /> {apt.clinicName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => {
                        setSelectedAppointment(apt);
                        setIsMedicalRecordOpen(true);
                      }}
                      className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                      title="Abrir Prontuário"
                    >
                      <FileText size={18} />
                    </button>
                    <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest ${
                      apt.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                      apt.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                      apt.status === 'completed' ? 'bg-blue-100 text-blue-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {apt.status === 'pending' ? 'Pendente' : 
                       apt.status === 'confirmed' ? 'Confirmado' :
                       apt.status === 'completed' ? 'Concluído' : 'Cancelado'}
                    </span>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-gray-50 flex flex-wrap items-center gap-3">
                  {apt.status === 'confirmed' && (
                    <button 
                      onClick={() => onStartCall?.(apt)}
                      className="flex items-center gap-2 px-4 py-2 bg-[#007e65] text-white text-xs font-bold rounded-xl hover:bg-[#006b56] transition-all"
                    >
                      <Video size={14} /> Iniciar Teleconsulta
                    </button>
                  )}
                  {apt.status === 'pending' && (
                    <button 
                      onClick={() => handleStatusUpdate(apt.id, 'confirmed')}
                      className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white text-xs font-bold rounded-xl hover:bg-green-700 transition-all"
                    >
                      <CheckCircle size={14} /> Confirmar
                    </button>
                  )}
                  <button 
                    onClick={() => onStartChat?.(apt)}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-600 text-xs font-bold rounded-xl hover:bg-gray-200 transition-all"
                  >
                    <MessageSquare size={14} /> Chat
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-gray-200/20 sticky top-24">
            {selectedAppointment ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900">Atendimento</h2>
                  <button onClick={() => setSelectedAppointment(null)} className="text-gray-400 hover:text-gray-600">
                    <XCircle size={20} />
                  </button>
                </div>
                
                <div className="bg-[#007e65]/10 p-4 rounded-2xl">
                  <p className="text-xs font-bold text-[#007e65] uppercase tracking-widest mb-1">Paciente</p>
                  <p className="font-bold text-gray-900">{selectedAppointment.patientName}</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Notas Médicas</label>
                      <button 
                        onClick={() => {
                          setTemplateTarget('notes');
                          setIsTemplateManagerOpen(true);
                        }}
                        className="text-[10px] font-bold text-[#007e65] uppercase hover:underline"
                      >
                        Usar Modelo
                      </button>
                    </div>
                    <textarea 
                      className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-[#007e65] rounded-2xl text-sm min-h-[120px]"
                      placeholder="Descreva os sintomas e observações..."
                      value={medicalNotes}
                      onChange={(e) => setMedicalNotes(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Prescrição Digital</label>
                        <button 
                          onClick={() => {
                            setTemplateTarget('prescription');
                            setIsTemplateManagerOpen(true);
                          }}
                          className="text-[10px] font-bold text-[#007e65] uppercase hover:underline"
                        >
                          Usar Modelo
                        </button>
                      </div>
                      {selectedAppointment.digitalSignature ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-green-600 uppercase">
                          <ShieldCheck size={12} /> Assinado
                        </span>
                      ) : (
                        <button 
                          onClick={handleSignPrescription}
                          disabled={isSigning || !prescription}
                          className="text-[10px] font-bold text-[#007e65] uppercase hover:underline disabled:opacity-50"
                        >
                          {isSigning ? 'Assinando...' : 'Assinar Digitalmente'}
                        </button>
                      )}
                    </div>
                    <textarea 
                      className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-[#007e65] rounded-2xl text-sm min-h-[100px] font-mono"
                      placeholder="Um medicamento por linha..."
                      value={prescription}
                      onChange={(e) => setPrescription(e.target.value)}
                      disabled={!!selectedAppointment.digitalSignature}
                    />
                  </div>
                </div>

                <button 
                  onClick={handleSaveConsultation}
                  className="w-full bg-[#007e65] text-white py-4 rounded-2xl font-bold hover:bg-[#006b56] transition-all shadow-lg shadow-[#007e65]/10 flex items-center justify-center gap-2"
                >
                  <ClipboardList size={20} /> Finalizar e Salvar
                </button>
              </div>
            ) : (
              <div className="text-center py-12">
                <Activity className="mx-auto text-[#007e65]/20 mb-4" size={64} />
                <h3 className="font-bold text-gray-900">Prontuário Digital</h3>
                <p className="text-sm text-gray-500 mt-2">Selecione uma consulta confirmada para iniciar o atendimento.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderChannels = () => (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Canais de agendamento</h1>
        <p className="text-gray-500 mt-1">Configure como seus pacientes podem marcar consultas.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600">
              <Globe size={24} />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">Perfil IDMedic</h3>
              <p className="text-xs text-gray-500">Seu perfil público na plataforma</p>
            </div>
          </div>
          <div className="space-y-4">
            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex items-center justify-between">
              <span className="text-sm text-gray-600 truncate mr-4">idmedic.com.br/dr-silva</span>
              <button className="text-[#007e65] font-bold text-xs uppercase hover:underline">Copiar</button>
            </div>
            <button className="w-full py-3 bg-[#007e65] text-white rounded-xl font-bold text-sm hover:bg-[#006b56] transition-all">
              Visualizar Perfil
            </button>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-12 h-12 bg-green-50 rounded-2xl flex items-center justify-center text-green-600">
              <Phone size={24} />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">WhatsApp</h3>
              <p className="text-xs text-gray-500">Agendamento direto via chat</p>
            </div>
          </div>
          <div className="space-y-4">
            <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
              <p className="text-xs text-gray-500 mb-1">Número conectado</p>
              <p className="font-bold text-gray-900">(11) 99999-9999</p>
            </div>
            <button className="w-full py-3 border border-gray-200 text-gray-600 rounded-xl font-bold text-sm hover:bg-gray-50 transition-all">
              Alterar Número
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderProfile = () => (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Editar perfil</h1>
        <p className="text-gray-500 mt-1">Mantenha suas informações atualizadas para os pacientes.</p>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-gray-50">
          <div className="flex items-center gap-6">
            <div className="relative group">
              <div className="w-24 h-24 bg-gray-100 rounded-[2rem] flex items-center justify-center text-gray-400 overflow-hidden">
                <User size={48} />
              </div>
              <button className="absolute inset-0 bg-black/40 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-[2rem]">
                <Camera size={24} />
              </button>
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">Dr. Ricardo Silva</h3>
              <p className="text-sm text-gray-500">Cardiologista • CRM 123456</p>
            </div>
          </div>
        </div>

        <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Nome Completo</label>
              <input type="text" className="w-full px-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-[#007e65] outline-none" defaultValue="Ricardo Silva" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">E-mail</label>
              <input type="email" className="w-full px-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-[#007e65] outline-none" defaultValue="ricardo@exemplo.com" />
            </div>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Especialidade</label>
              <input type="text" className="w-full px-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-[#007e65] outline-none" defaultValue="Cardiologia" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">CRM</label>
              <input type="text" className="w-full px-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-[#007e65] outline-none" defaultValue="123456" />
            </div>
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Biografia</label>
            <textarea className="w-full px-4 py-3 bg-gray-50 border-none rounded-xl focus:ring-2 focus:ring-[#007e65] outline-none min-h-[120px]" defaultValue="Especialista em cardiologia com mais de 10 anos de experiência..." />
          </div>
        </div>

        <div className="p-8 bg-gray-50 flex justify-end">
          <button className="px-8 py-3 bg-[#007e65] text-white rounded-xl font-bold hover:bg-[#006b56] transition-all shadow-lg shadow-[#007e65]/10">
            Salvar Alterações
          </button>
        </div>
      </div>
    </div>
  );

  const renderPlans = () => (
    <div className="space-y-8">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight mb-4">Escolha o plano ideal para você</h1>
        <p className="text-gray-500">Potencialize seu atendimento com as ferramentas mais avançadas do mercado.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Free Plan */}
        <div className="bg-white p-8 rounded-[3rem] border border-gray-100 shadow-sm flex flex-col">
          <div className="mb-8">
            <h3 className="text-xl font-bold text-gray-900 mb-2">Free</h3>
            <p className="text-sm text-gray-500">Para quem está começando</p>
          </div>
          <div className="mb-8">
            <span className="text-4xl font-extrabold text-gray-900">R$ 0</span>
            <span className="text-gray-400 text-sm">/mês</span>
          </div>
          <ul className="space-y-4 mb-12 flex-grow">
            {['Agenda básica', 'Perfil IDMedic', 'Prontuário simples', 'Até 20 consultas/mês'].map((feat) => (
              <li key={feat} className="flex items-center gap-3 text-sm text-gray-600">
                <CheckCircle size={18} className="text-green-500 shrink-0" />
                {feat}
              </li>
            ))}
          </ul>
          <button className="w-full py-4 border-2 border-gray-100 text-gray-400 rounded-2xl font-bold hover:bg-gray-50 transition-all">
            {userProfile?.plan === 'free' || !userProfile?.plan ? 'Plano Atual' : 'Selecionar'}
          </button>
        </div>

        {/* Pro Plan */}
        <div className={`bg-white p-8 rounded-[3rem] border-2 shadow-2xl flex flex-col relative overflow-hidden ${userProfile?.plan === 'pro' ? 'border-blue-600 shadow-blue-600/10' : 'border-[#007e65] shadow-[#007e65]/10'}`}>
          {userProfile?.plan === 'pro' ? (
            <div className="absolute top-0 right-0 bg-blue-600 text-white px-6 py-2 rounded-bl-3xl text-[10px] font-bold uppercase tracking-widest">
              Plano Ativo
            </div>
          ) : (
            <div className="absolute top-0 right-0 bg-[#007e65] text-white px-6 py-2 rounded-bl-3xl text-[10px] font-bold uppercase tracking-widest">
              Mais Popular
            </div>
          )}
          <div className="mb-8">
            <h3 className="text-xl font-bold text-gray-900 mb-2">Pro</h3>
            <p className="text-sm text-gray-500">Para profissionais em crescimento</p>
          </div>
          <div className="mb-8">
            <span className="text-4xl font-extrabold text-gray-900">R$ 149</span>
            <span className="text-gray-400 text-sm">/mês</span>
          </div>
          <ul className="space-y-4 mb-12 flex-grow">
            {['Agenda ilimitada', 'Teleconsulta HD', 'Prescrição Digital', 'Marketing IDMedic', 'Suporte prioritário'].map((feat) => (
              <li key={feat} className="flex items-center gap-3 text-sm text-gray-600">
                <CheckCircle size={18} className="text-[#007e65] shrink-0" />
                {feat}
              </li>
            ))}
          </ul>
          <button 
            onClick={() => {
              setSelectedPlan({ title: 'Plano Pro', amount: 149 });
              setIsCheckoutOpen(true);
            }}
            className={`w-full py-4 rounded-2xl font-bold transition-all shadow-lg ${userProfile?.plan === 'pro' ? 'bg-gray-100 text-gray-400 cursor-default' : 'bg-[#007e65] text-white hover:bg-[#006b56] shadow-[#007e65]/20'}`}
            disabled={userProfile?.plan === 'pro'}
          >
            {userProfile?.plan === 'pro' ? 'Plano Atual' : 'Assinar Agora'}
          </button>
        </div>

        {/* Premium Plan */}
        <div className={`bg-gray-900 p-8 rounded-[3rem] shadow-2xl flex flex-col text-white relative overflow-hidden ${userProfile?.plan === 'premium' ? 'ring-4 ring-yellow-500' : ''}`}>
          {userProfile?.plan === 'premium' && (
            <div className="absolute top-0 right-0 bg-yellow-500 text-black px-6 py-2 rounded-bl-3xl text-[10px] font-bold uppercase tracking-widest">
              Plano Ativo
            </div>
          )}
          <div className="mb-8">
            <h3 className="text-xl font-bold mb-2">Premium</h3>
            <p className="text-sm text-gray-400">Para clínicas e grupos</p>
          </div>
          <div className="mb-8">
            <span className="text-4xl font-extrabold">R$ 299</span>
            <span className="text-gray-500 text-sm">/mês</span>
          </div>
          <ul className="space-y-4 mb-12 flex-grow">
            {['Tudo do Pro', 'IA Consultant Pro', 'Relatórios avançados', 'Múltiplas secretárias', 'API de integração'].map((feat) => (
              <li key={feat} className="flex items-center gap-3 text-sm text-gray-300">
                <Crown size={18} className="text-yellow-500 shrink-0" />
                {feat}
              </li>
            ))}
          </ul>
          <button 
            onClick={() => {
              setSelectedPlan({ title: 'Plano Premium', amount: 299 });
              setIsCheckoutOpen(true);
            }}
            className={`w-full py-4 rounded-2xl font-bold transition-all shadow-lg ${userProfile?.plan === 'premium' ? 'bg-gray-800 text-gray-500 cursor-default' : 'bg-white text-gray-900 hover:bg-gray-100 shadow-white/10'}`}
            disabled={userProfile?.plan === 'premium'}
          >
            {userProfile?.plan === 'premium' ? 'Plano Atual' : 'Assinar Agora'}
          </button>
        </div>
      </div>
    </div>
  );

  const renderPayments = () => (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Pagamentos</h1>
        <p className="text-gray-500 mt-1">Acompanhe seus ganhos e faturas.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Saldo Disponível</p>
          <p className="text-3xl font-extrabold text-gray-900">R$ 4.250,00</p>
          <button className="mt-4 text-sm font-bold text-[#007e65] hover:underline">Solicitar Saque</button>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">A Receber</p>
          <p className="text-3xl font-extrabold text-gray-900">R$ 1.800,00</p>
          <p className="mt-4 text-[10px] text-gray-500">Próximo pagamento em 15/04</p>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Total do Mês</p>
          <p className="text-3xl font-extrabold text-gray-900">R$ 12.400,00</p>
          <div className="mt-4 flex items-center gap-1 text-green-600 text-xs font-bold">
            <Zap size={14} /> +12% vs mês anterior
          </div>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-50 flex items-center justify-between">
          <h3 className="font-bold text-gray-900">Histórico de Transações</h3>
          <button className="text-xs font-bold text-[#007e65] uppercase hover:underline">Exportar CSV</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Data</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Paciente</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Serviço</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Valor</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {[
                { date: '08/04/2026', patient: 'Maria Oliveira', service: 'Teleconsulta', value: 'R$ 150,00', status: 'completed' },
                { date: '07/04/2026', patient: 'João Santos', service: 'Consulta Presencial', value: 'R$ 200,00', status: 'completed' },
                { date: '07/04/2026', patient: 'Ana Costa', service: 'Teleconsulta', value: 'R$ 150,00', status: 'pending' },
              ].map((tx, i) => (
                <tr key={i} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 text-sm text-gray-600">{tx.date}</td>
                  <td className="px-6 py-4 text-sm font-bold text-gray-900">{tx.patient}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">{tx.service}</td>
                  <td className="px-6 py-4 text-sm font-bold text-gray-900">{tx.value}</td>
                  <td className="px-6 py-4">
                    <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest ${
                      tx.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                    }`}>
                      {tx.status === 'completed' ? 'Concluído' : 'Pendente'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8f9fa] flex">
      {/* Sidebar */}
      <aside className="w-72 bg-white border-r border-gray-100 flex flex-col fixed h-full z-20">
        <div className="p-8">
          <div className="flex items-center gap-3 mb-12">
            <div className="w-10 h-10 bg-[#007e65] rounded-xl flex items-center justify-center text-white shadow-lg shadow-[#007e65]/20">
              <Activity size={24} />
            </div>
            <span className="text-xl font-black text-gray-900 tracking-tighter">IDMedic</span>
          </div>

          <nav className="space-y-2">
            <SidebarItem id="agenda" icon={LayoutDashboard} label="Agenda" />
            <SidebarItem id="channels" icon={Share2} label="Canais de agendamento" />
            <SidebarItem id="profile" icon={UserCircle} label="Editar perfil" />
            <SidebarItem id="plans" icon={Zap} label="Planos e Preços" />
            <SidebarItem id="payments" icon={CreditCard} label="Pagamentos" />
          </nav>
        </div>

        <div className="mt-auto p-8 border-t border-gray-50">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-400">
              <User size={20} />
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-gray-900 truncate">Dr. Ricardo Silva</p>
              <p className="text-[10px] text-gray-500 truncate">Cardiologista</p>
            </div>
          </div>
          <button className="w-full flex items-center gap-3 px-4 py-3 text-red-500 hover:bg-red-50 rounded-2xl transition-all font-bold text-sm">
            <LogOut size={20} />
            Sair
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-grow ml-72 p-12">
        <div className="max-w-6xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              {activeView === 'agenda' && renderAgenda()}
              {activeView === 'channels' && renderChannels()}
              {activeView === 'profile' && renderProfile()}
              {activeView === 'plans' && renderPlans()}
              {activeView === 'payments' && renderPayments()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <AnimatePresence>
        {isTemplateManagerOpen && (
          <TemplateManager 
            doctorId={doctorId}
            onClose={() => setIsTemplateManagerOpen(false)}
            onSelect={(content) => {
              if (templateTarget === 'notes') {
                setMedicalNotes(prev => prev ? `${prev}\n${content}` : content);
              } else {
                setPrescription(prev => prev ? `${prev}\n${content}` : content);
              }
              setIsTemplateManagerOpen(false);
            }}
          />
        )}
        {isMedicalRecordOpen && selectedAppointment && (
          <MedicalRecordModal 
            appointment={selectedAppointment}
            onClose={() => setIsMedicalRecordOpen(false)}
          />
        )}
        {isCheckoutOpen && selectedPlan && (
          <CheckoutModal 
            isOpen={isCheckoutOpen}
            onClose={() => setIsCheckoutOpen(false)}
            onSuccess={() => {
              console.log('Upgrade realizado!');
              setIsCheckoutOpen(false);
            }}
            amount={selectedPlan.amount}
            title={selectedPlan.title}
            subtitle="Assinatura mensal recorrente"
          />
        )}
      </AnimatePresence>
    </div>
  );
}
