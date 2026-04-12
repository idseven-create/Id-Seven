import { useState, useEffect } from 'react';
import { db, collection, onSnapshot, query, orderBy, updateDoc, doc, where, handleFirestoreError, OperationType, addDoc } from '../firebase';
import { Appointment, ExamBooking, UserProfile } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { Calendar, Clock, User, CheckCircle2, XCircle, Search, MessageSquare, Phone, MapPin, CreditCard, UserPlus, X, Palette, Image as ImageIcon, Save, Loader2, Activity } from 'lucide-react';
import { NotificationService } from '../services/NotificationService';
import { formatDateBR } from '../lib/utils';
import { ClinicConfig } from '../types';

interface StaffDashboardProps {
  userProfile: UserProfile;
  onNavigate?: (view: any) => void;
}

export function StaffDashboard({ userProfile, onNavigate }: StaffDashboardProps) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [examBookings, setExamBookings] = useState<ExamBooking[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'appointments' | 'exams' | 'branding'>('appointments');
  const [isAddingPatient, setIsAddingPatient] = useState(false);
  const [newPatient, setNewPatient] = useState({ name: '', email: '', phone: '', birthDate: '' });
  
  // Branding State
  const [branding, setBranding] = useState<ClinicConfig | null>(null);
  const [isSavingBranding, setIsSavingBranding] = useState(false);
  const [brandingForm, setBrandingForm] = useState({
    name: '',
    logoUrl: '',
    primaryColor: '#2563eb',
    secondaryColor: '#4f46e5'
  });

  useEffect(() => {
    if (!userProfile.clinicId) return;
    
    const unsubscribe = onSnapshot(doc(db, 'clinic_configs', userProfile.clinicId), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as ClinicConfig;
        setBranding(data);
        setBrandingForm({
          name: data.name || '',
          logoUrl: data.logoUrl || '',
          primaryColor: data.primaryColor || '#2563eb',
          secondaryColor: data.secondaryColor || '#4f46e5'
        });
      }
    });
    return () => unsubscribe();
  }, [userProfile.clinicId]);

  const handleSaveBranding = async () => {
    if (!userProfile.clinicId) return;
    setIsSavingBranding(true);
    try {
      await updateDoc(doc(db, 'clinic_configs', userProfile.clinicId), {
        ...brandingForm,
        updatedAt: new Date()
      });
      // If it doesn't exist, we might need to set it first. 
      // But usually staff is linked to an existing clinic.
    } catch (error: any) {
      if (error.message.includes('not-found')) {
        // Create if not exists
        try {
          await addDoc(collection(db, 'clinic_configs'), {
            ...brandingForm,
            clinicId: userProfile.clinicId,
            updatedAt: new Date()
          });
        } catch (e) {
          console.error('Error creating branding:', e);
        }
      }
      console.error('Error saving branding:', error);
    } finally {
      setIsSavingBranding(false);
    }
  };

  useEffect(() => {
    // Staff usually manages a specific clinic
    const q = userProfile.clinicId 
      ? query(collection(db, 'appointments'), where('clinicId', '==', userProfile.clinicId), orderBy('createdAt', 'desc'))
      : query(collection(db, 'appointments'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
      setAppointments(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'appointments'));

    return () => unsubscribe();
  }, [userProfile.clinicId]);

  useEffect(() => {
    const q = query(collection(db, 'exam_bookings'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ExamBooking));
      setExamBookings(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'exam_bookings'));

    return () => unsubscribe();
  }, []);

  const handleStatusUpdate = async (id: string, status: Appointment['status']) => {
    try {
      await updateDoc(doc(db, 'appointments', id), { status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${id}`);
    }
  };

  const handlePaymentUpdate = async (id: string, paymentStatus: Appointment['paymentStatus']) => {
    try {
      await updateDoc(doc(db, 'appointments', id), { paymentStatus });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${id}`);
    }
  };

  const handleCreatePatient = async () => {
    if (!newPatient.name || !newPatient.email) return;
    try {
      await addDoc(collection(db, 'users'), {
        ...newPatient,
        role: 'patient',
        createdAt: new Date(),
        uid: `temp-${Date.now()}` // In a real app, this would be created via Firebase Auth
      });
      setIsAddingPatient(false);
      setNewPatient({ name: '', email: '', phone: '', birthDate: '' });
    } catch (error) {
      console.error('Error creating patient:', error);
    }
  };

  const filteredAppointments = appointments.filter(apt => 
    apt.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    apt.doctorName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-12">
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Painel de Recepção</h1>
          <p className="text-gray-500 mt-1">Gerencie agendamentos, recepção de pacientes e pagamentos.</p>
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
                    onClick={() => setViewMode('branding')}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${viewMode === 'branding' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                  >
                    Personalização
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
                    placeholder="Buscar paciente ou médico..."
                    className="bg-transparent border-none focus:ring-0 text-sm w-full"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>
              <button 
                onClick={() => setIsAddingPatient(true)}
                className="bg-blue-600 text-white px-6 py-2 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all flex items-center gap-2"
              >
                <UserPlus size={16} />
                Novo Paciente
              </button>
          </div>

          <div className="overflow-x-auto">
            {viewMode === 'branding' ? (
              <div className="p-8 max-w-4xl mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-8">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <Palette className="text-blue-600" size={20} /> Identidade Visual
                      </h3>
                      <p className="text-sm text-gray-500 mb-6">Personalize as cores e o nome da plataforma para seus pacientes.</p>
                    </div>

                    <div className="space-y-6">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Nome da Plataforma</label>
                        <input 
                          type="text" 
                          className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                          placeholder="Ex: Clínica Saúde Total"
                          value={brandingForm.name}
                          onChange={e => setBrandingForm({...brandingForm, name: e.target.value})}
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">URL do Logotipo</label>
                        <div className="flex gap-4">
                          <input 
                            type="text" 
                            className="flex-1 p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                            placeholder="https://sua-logo.png"
                            value={brandingForm.logoUrl}
                            onChange={e => setBrandingForm({...brandingForm, logoUrl: e.target.value})}
                          />
                          {brandingForm.logoUrl && (
                            <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center overflow-hidden border border-gray-200">
                              <img src={brandingForm.logoUrl} alt="Preview" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Cor Primária</label>
                          <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-2xl">
                            <input 
                              type="color" 
                              className="w-10 h-10 rounded-xl border-none bg-transparent cursor-pointer"
                              value={brandingForm.primaryColor}
                              onChange={e => setBrandingForm({...brandingForm, primaryColor: e.target.value})}
                            />
                            <span className="text-sm font-mono text-gray-600">{brandingForm.primaryColor}</span>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-gray-400 uppercase tracking-widest">Cor Secundária</label>
                          <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-2xl">
                            <input 
                              type="color" 
                              className="w-10 h-10 rounded-xl border-none bg-transparent cursor-pointer"
                              value={brandingForm.secondaryColor}
                              onChange={e => setBrandingForm({...brandingForm, secondaryColor: e.target.value})}
                            />
                            <span className="text-sm font-mono text-gray-600">{brandingForm.secondaryColor}</span>
                          </div>
                        </div>
                      </div>

                      <button 
                        onClick={handleSaveBranding}
                        disabled={isSavingBranding}
                        className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
                      >
                        {isSavingBranding ? <Loader2 className="animate-spin" /> : <Save size={20} />}
                        Salvar Alterações
                      </button>
                    </div>
                  </div>

                  <div className="space-y-8">
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <ImageIcon className="text-indigo-600" size={20} /> Prévia do White Label
                    </h3>
                    
                    <div className="border border-gray-200 rounded-[2.5rem] overflow-hidden shadow-2xl bg-white">
                      <div className="h-12 border-b border-gray-100 flex items-center px-4 gap-2">
                        <div className="flex gap-1.5">
                          <div className="w-2.5 h-2.5 bg-red-400 rounded-full" />
                          <div className="w-2.5 h-2.5 bg-yellow-400 rounded-full" />
                          <div className="w-2.5 h-2.5 bg-green-400 rounded-full" />
                        </div>
                        <div className="flex-1 bg-gray-100 h-6 rounded-lg mx-4" />
                      </div>
                      
                      <div className="p-4">
                        <div className="flex items-center justify-between mb-8">
                          <div className="flex items-center gap-2">
                            <div 
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-white overflow-hidden"
                              style={{ backgroundColor: brandingForm.primaryColor }}
                            >
                              {brandingForm.logoUrl ? (
                                <img src={brandingForm.logoUrl} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              ) : (
                                <Activity size={18} />
                              )}
                            </div>
                            <span className="text-sm font-bold text-gray-900">{brandingForm.name || 'IDMedic'}</span>
                          </div>
                          <div className="flex gap-2">
                            <div className="w-6 h-6 bg-gray-100 rounded-full" />
                            <div className="w-6 h-6 bg-gray-100 rounded-full" />
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="h-20 bg-gray-50 rounded-2xl p-4 flex items-center justify-between">
                            <div className="space-y-2">
                              <div className="w-32 h-3 bg-gray-200 rounded-full" />
                              <div className="w-20 h-2 bg-gray-100 rounded-full" />
                            </div>
                            <div 
                              className="w-10 h-10 rounded-xl"
                              style={{ backgroundColor: brandingForm.secondaryColor }}
                            />
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            {[1, 2, 3].map(i => (
                              <div key={i} className="h-24 bg-gray-50 rounded-2xl" />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                    <p className="text-[10px] text-gray-400 text-center italic">
                      A prévia acima é uma representação simplificada da interface do paciente.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <table className="w-full text-left">
              <thead>
                <tr className="text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100">
                  <th className="px-6 py-4">Paciente</th>
                  <th className="px-6 py-4">Médico / Unidade</th>
                  <th className="px-6 py-4">Data/Hora</th>
                  <th className="px-6 py-4">Status / Pagamento</th>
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
                      <p className="text-[10px] text-gray-400 flex items-center gap-1"><MapPin size={10} /> {apt.clinicName}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-600">
                        <p className="flex items-center gap-1"><Calendar size={12} /> {formatDateBR(apt.date)}</p>
                        <p className="flex items-center gap-1"><Clock size={12} /> {apt.time}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-2">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          apt.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                          apt.status === 'arrived' ? 'bg-blue-100 text-blue-700' :
                          apt.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                          apt.status === 'completed' ? 'bg-purple-100 text-purple-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                          {apt.status === 'arrived' ? 'Chegou' : apt.status}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md uppercase ${apt.paymentStatus === 'paid' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                            {apt.paymentStatus === 'paid' ? 'Pago' : 'Pendente'}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {apt.status === 'confirmed' && (
                          <button 
                            onClick={() => handleStatusUpdate(apt.id, 'arrived')}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Confirmar Chegada"
                          >
                            <CheckCircle2 size={18} />
                          </button>
                        )}
                        {apt.status === 'pending' && (
                          <button 
                            onClick={() => handleStatusUpdate(apt.id, 'confirmed')}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Confirmar Agendamento"
                          >
                            <CheckCircle2 size={18} />
                          </button>
                        )}
                        {apt.paymentStatus === 'unpaid' && (
                          <button 
                            onClick={() => handlePaymentUpdate(apt.id, 'paid')}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Marcar como Pago"
                          >
                            <CreditCard size={18} />
                          </button>
                        )}
                        <button className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                          <MessageSquare size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        </div>
      </div>

      <AnimatePresence>
        {isAddingPatient && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingPatient(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-[3rem] p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-2xl font-bold text-gray-900">Novo Paciente</h2>
                <button onClick={() => setIsAddingPatient(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={24} />
                </button>
              </div>
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Nome Completo</label>
                  <input 
                    type="text" 
                    className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                    value={newPatient.name}
                    onChange={e => setNewPatient({...newPatient, name: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Email</label>
                  <input 
                    type="email" 
                    className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                    value={newPatient.email}
                    onChange={e => setNewPatient({...newPatient, email: e.target.value})}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Telefone</label>
                    <input 
                      type="text" 
                      className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                      value={newPatient.phone}
                      onChange={e => setNewPatient({...newPatient, phone: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest px-1">Nascimento</label>
                    <input 
                      type="date" 
                      className="w-full p-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500"
                      value={newPatient.birthDate}
                      onChange={e => setNewPatient({...newPatient, birthDate: e.target.value})}
                    />
                  </div>
                </div>
                <button 
                  onClick={handleCreatePatient}
                  className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 mt-4"
                >
                  Cadastrar Paciente
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
