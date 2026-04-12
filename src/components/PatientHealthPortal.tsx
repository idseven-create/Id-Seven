import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Activity, Heart, Pill, Ruler, Weight, Calendar, Microscope, Download, ExternalLink, ShoppingBag, Tag, Search, MapPin, ChevronRight, AlertCircle, CheckCircle2, Loader2, TrendingUp, Info, Sparkles, ClipboardList, Stethoscope, Video, Clock, MessageSquare, Bot, Hash } from 'lucide-react';
import { db, doc, updateDoc, onSnapshot, collection, query, where, orderBy, handleFirestoreError, OperationType, arrayUnion } from '../firebase';
import { MedicationTracker } from './MedicationTracker';
import { SymptomChecker } from './SymptomChecker';
import { AppointmentTracking } from './AppointmentTracking';
import { UserProfile, ExamBooking, MedicationSchedule, MedicalRecord, Prescription, Appointment } from '../types';
import { formatDateBR } from '../lib/utils';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

interface PatientHealthPortalProps {
  userProfile: UserProfile;
  onStartCall?: (appointment: Appointment) => void;
  onStartChat?: (appointment: Appointment) => void;
}

export function PatientHealthPortal({ userProfile, onStartCall, onStartChat }: PatientHealthPortalProps) {
  const [activeTab, setActiveTab] = useState<'ehr' | 'results' | 'pharmacy' | 'docs' | 'analytics' | 'treatment' | 'consultations'>('ehr');
  const [examResults, setExamResults] = useState<ExamBooking[]>([]);
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecord[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSymptomCheckerOpen, setIsSymptomCheckerOpen] = useState(false);
  const [suggestedSpecialty, setSuggestedSpecialty] = useState<string | null>(null);
  const [trackingAppointment, setTrackingAppointment] = useState<Appointment | null>(null);
  const [documents, setDocuments] = useState<{ id: string, name: string, date: string, type: string }[]>([
    { id: '1', name: 'Prescrição - Dra. Ana Silva', date: '12/03/2026', type: 'PDF' },
    { id: '2', name: 'Atestado Médico', date: '05/02/2026', type: 'PDF' }
  ]);
  const [formData, setFormData] = useState({
    bloodType: userProfile.bloodType || '',
    height: userProfile.height || 0,
    weight: userProfile.weight || 0,
    allergies: userProfile.allergies?.join(', ') || '',
    medications: userProfile.medications?.join(', ') || '',
  });

  const bmi = userProfile.weight && userProfile.height 
    ? (userProfile.weight / ((userProfile.height / 100) ** 2)).toFixed(1) 
    : null;

  const getBMICategory = (val: number) => {
    if (val < 18.5) return { label: 'Abaixo do peso', color: 'text-blue-500' };
    if (val < 25) return { label: 'Peso normal', color: 'text-green-500' };
    if (val < 30) return { label: 'Sobrepeso', color: 'text-yellow-500' };
    return { label: 'Obesidade', color: 'text-red-500' };
  };

  const bmiInfo = bmi ? getBMICategory(Number(bmi)) : null;

  useEffect(() => {
    const q = query(
      collection(db, 'exam_bookings'),
      where('patientUid', '==', userProfile.uid),
      where('status', 'in', ['completed', 'results_ready']),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ExamBooking));
      setExamResults(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'exam_bookings'));

    return () => unsubscribe();
  }, [userProfile.uid]);

  useEffect(() => {
    const q = query(
      collection(db, 'medical_records'),
      where('patientUid', '==', userProfile.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMedicalRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MedicalRecord)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'medical_records'));

    return () => unsubscribe();
  }, [userProfile.uid]);

  useEffect(() => {
    const q = query(
      collection(db, 'prescriptions'),
      where('patientUid', '==', userProfile.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setPrescriptions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Prescription)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'prescriptions'));

    return () => unsubscribe();
  }, [userProfile.uid]);

  useEffect(() => {
    const q = query(
      collection(db, 'appointments'),
      where('patientUid', '==', userProfile.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setAppointments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'appointments'));

    return () => unsubscribe();
  }, [userProfile.uid]);

  const handleSaveEHR = async () => {
    try {
      const updates: any = {
        bloodType: formData.bloodType,
        height: Number(formData.height),
        weight: Number(formData.weight),
        allergies: formData.allergies.split(',').map(s => s.trim()).filter(s => s !== ''),
        medications: formData.medications.split(',').map(s => s.trim()).filter(s => s !== ''),
      };

      // If weight changed, add to history
      if (formData.weight !== userProfile.weight) {
        updates.weightHistory = arrayUnion({
          date: new Date().toLocaleDateString('pt-BR'),
          value: Number(formData.weight)
        });
      }

      await updateDoc(doc(db, 'users', userProfile.uid), updates);
      setIsEditing(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
    }
  };

  const pharmacies = [
    { name: 'Droga Raia', discount: '20%', category: 'Medicamentos Genéricos', icon: '💊' },
    { name: 'Pague Menos', discount: '15%', category: 'Higiene e Beleza', icon: '🧴' },
    { name: 'Drogaria São Paulo', discount: '25%', category: 'Uso Contínuo', icon: '📦' },
    { name: 'Panvel', discount: '10%', category: 'Vitaminas', icon: '🍎' },
  ];

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">Portal de Saúde</h1>
            <p className="text-gray-500 mt-2">Gerencie seu histórico médico, resultados de exames e benefícios.</p>
          </div>
          
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <button 
              onClick={() => setIsSymptomCheckerOpen(true)}
              className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-3 rounded-2xl font-bold hover:shadow-xl hover:scale-105 transition-all shadow-lg shadow-blue-200"
            >
              <Bot size={18} />
              Triagem IA
            </button>
            <div className="flex bg-white p-1 rounded-2xl shadow-sm border border-gray-100">
            <button 
              onClick={() => setActiveTab('ehr')}
              className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === 'ehr' ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'text-gray-500 hover:text-blue-600'}`}
            >
              Minha Saúde
            </button>
            <button 
              onClick={() => setActiveTab('results')}
              className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === 'results' ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'text-gray-500 hover:text-blue-600'}`}
            >
              Laudos e Resultados
            </button>
            <button 
              onClick={() => setActiveTab('pharmacy')}
              className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === 'pharmacy' ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'text-gray-500 hover:text-blue-600'}`}
            >
              Farmácias
            </button>
            <button 
              onClick={() => setActiveTab('docs')}
              className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === 'docs' ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'text-gray-500 hover:text-blue-600'}`}
            >
              Documentos
            </button>
            <button 
              onClick={() => setActiveTab('analytics')}
              className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === 'analytics' ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'text-gray-500 hover:text-blue-600'}`}
            >
              Saúde em Gráficos
            </button>
            <button 
              onClick={() => setActiveTab('treatment')}
              className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === 'treatment' ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'text-gray-500 hover:text-blue-600'}`}
            >
              Meu Tratamento
            </button>
            <button 
              onClick={() => setActiveTab('consultations')}
              className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === 'consultations' ? 'bg-blue-600 text-white shadow-lg shadow-blue-100' : 'text-gray-500 hover:text-blue-600'}`}
            >
              Consultas
            </button>
          </div>
        </div>
      </div>

        <AnimatePresence mode="wait">
          {activeTab === 'consultations' && (
            <motion.div 
              key="consultations"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {/* Upcoming Appointments */}
              {appointments.filter(a => ['pending', 'confirmed', 'arrived', 'in_progress'].includes(a.status)).length > 0 && (
                <div className="space-y-6">
                  <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                    <Video className="text-blue-600" size={24} /> Próximas Consultas
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {appointments.filter(a => ['pending', 'confirmed', 'arrived', 'in_progress'].includes(a.status)).map(apt => (
                      <div key={apt.id} className="bg-blue-600 p-8 rounded-[2.5rem] text-white shadow-xl shadow-blue-200 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:scale-110 transition-transform" />
                        <div className="relative z-10">
                          <div className="flex justify-between items-start mb-6">
                            <div>
                              <p className="text-blue-100 text-[10px] font-bold uppercase tracking-widest mb-1">
                                {apt.status === 'in_progress' ? 'Consulta em Andamento' : 
                                 apt.status === 'arrived' ? 'Aguardando Chamada' : 
                                 'Consulta Confirmada'}
                              </p>
                              <h3 className="text-2xl font-black">{apt.doctorName}</h3>
                              <p className="text-blue-100 text-sm">{apt.specialtyName}</p>
                            </div>
                            <div className="bg-white/20 p-3 rounded-2xl backdrop-blur-md">
                              <Video size={24} />
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-6 mb-8">
                            <div className="flex items-center gap-2">
                              <Calendar size={16} className="text-blue-200" />
                              <span className="text-sm font-bold">{apt.date}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Clock size={16} className="text-blue-200" />
                              <span className="text-sm font-bold">{apt.time}</span>
                            </div>
                            {apt.protocolNumber && (
                              <div className="flex items-center gap-2">
                                <Hash size={16} className="text-blue-200" />
                                <span className="text-sm font-bold">{apt.protocolNumber}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex gap-3">
                            {apt.status === 'in_progress' || apt.consultationType === 'telemedicina' ? (
                              <button 
                                onClick={() => onStartCall?.(apt)}
                                className="flex-1 bg-white text-blue-600 py-4 rounded-2xl font-bold hover:bg-blue-50 transition-all shadow-lg active:scale-95"
                              >
                                Entrar na Sala
                              </button>
                            ) : (
                              <button 
                                onClick={() => setTrackingAppointment(apt)}
                                className="flex-1 bg-white text-blue-600 py-4 rounded-2xl font-bold hover:bg-blue-50 transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2"
                              >
                                <MapPin size={18} />
                                Rastrear Chegada
                              </button>
                            )}
                            <button 
                              onClick={() => onStartChat?.(apt)}
                              className="p-4 bg-white/20 text-white rounded-2xl hover:bg-white/30 transition-all"
                            >
                              <MessageSquare size={24} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                  <h2 className="text-2xl font-bold text-gray-900">Histórico de Consultas</h2>
                  {medicalRecords.length === 0 ? (
                    <div className="bg-white p-20 rounded-[3rem] border border-dashed border-gray-200 text-center">
                      <ClipboardList className="mx-auto text-gray-200 mb-6" size={64} />
                      <h3 className="text-xl font-bold text-gray-900">Nenhuma consulta registrada</h3>
                      <p className="text-gray-500 mt-2">Suas notas médicas aparecerão aqui após suas consultas.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {medicalRecords.map((record) => (
                        <div key={record.id} className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                          <div className="flex justify-between items-start mb-6">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                                <Stethoscope size={24} />
                              </div>
                              <div>
                                <h3 className="font-bold text-gray-900 text-lg">{record.diagnosis || 'Consulta Médica'}</h3>
                                <p className="text-sm text-gray-500">{record.doctorName}</p>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-gray-400 bg-gray-50 px-4 py-2 rounded-full uppercase tracking-widest">
                              {record.date}
                            </span>
                          </div>
                          
                          <div className="space-y-4">
                            <div>
                              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Orientações e Conduta</p>
                              <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 p-6 rounded-2xl border border-gray-100">
                                {record.conduct}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-1 space-y-6">
                  <h2 className="text-2xl font-bold text-gray-900">Minhas Receitas</h2>
                  {prescriptions.length === 0 ? (
                    <div className="bg-white p-12 rounded-[2.5rem] border border-dashed border-gray-200 text-center">
                      <Pill className="mx-auto text-gray-200 mb-4" size={48} />
                      <p className="text-sm text-gray-500">Nenhuma receita digital disponível.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {prescriptions.map((p) => (
                        <div key={p.id} className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-lg shadow-gray-200/10 group hover:border-blue-200 transition-all">
                          <div className="flex items-center justify-between mb-4">
                            <div className="w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-100">
                              <Pill size={20} />
                            </div>
                            <button className="p-2 text-gray-400 hover:text-blue-600 transition-colors">
                              <Download size={18} />
                            </button>
                          </div>
                          <p className="text-xs font-bold text-blue-600 mb-1">{p.date}</p>
                          <p className="text-sm font-bold text-gray-900 mb-4">Receituário Digital</p>
                          <div className="space-y-2">
                            {p.medications.map((med, i) => (
                              <div key={i} className="text-xs text-gray-600 flex items-center gap-2">
                                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                                {med.name}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
          {activeTab === 'analytics' && (
            <motion.div 
              key="analytics"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* BMI Card */}
                <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                  <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                    <Activity className="text-blue-600" size={20} /> Seu IMC
                  </h3>
                  {bmi ? (
                    <div className="text-center py-4">
                      <p className="text-5xl font-black text-blue-600 mb-2">{bmi}</p>
                      <p className={`font-bold ${bmiInfo?.color}`}>{bmiInfo?.label}</p>
                      <div className="mt-6 flex items-center gap-2 text-[10px] text-gray-400 bg-gray-50 p-3 rounded-xl">
                        <Info size={14} />
                        O Índice de Massa Corporal é uma medida internacional usada para calcular se uma pessoa está no peso ideal.
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-gray-400 italic">Preencha seu peso e altura na aba "Minha Saúde" para calcular seu IMC.</p>
                    </div>
                  )}
                </div>

                {/* Health Score Card */}
                <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                  <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                    <Heart className="text-red-500" size={20} /> Score de Saúde
                  </h3>
                  <div className="text-center py-4">
                    <div className="relative inline-flex items-center justify-center">
                      <svg className="w-32 h-32">
                        <circle className="text-gray-100" strokeWidth="10" stroke="currentColor" fill="transparent" r="50" cx="64" cy="64" />
                        <circle className="text-blue-600" strokeWidth="10" strokeDasharray={314} strokeDashoffset={314 - (314 * 85) / 100} strokeLinecap="round" stroke="currentColor" fill="transparent" r="50" cx="64" cy="64" />
                      </svg>
                      <span className="absolute text-2xl font-black text-gray-900">85%</span>
                    </div>
                    <p className="mt-4 font-bold text-gray-700">Excelente!</p>
                    <p className="text-xs text-gray-400 mt-1">Seu perfil está quase completo.</p>
                  </div>
                </div>

                {/* Quick Tips */}
                <div className="bg-blue-600 p-8 rounded-[2.5rem] text-white shadow-xl shadow-blue-200">
                  <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <Sparkles size={20} /> Dica do Dia
                  </h3>
                  <p className="text-blue-100 text-sm leading-relaxed">
                    Beber pelo menos 2 litros de água por dia ajuda a manter o metabolismo ativo e a pele hidratada. Que tal começar agora?
                  </p>
                  <button className="mt-6 w-full bg-white/20 hover:bg-white/30 py-3 rounded-xl text-xs font-bold transition-all">
                    Ver mais dicas
                  </button>
                </div>
              </div>

              {/* Weight Chart */}
              <div className="bg-white p-8 rounded-[3rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                    <TrendingUp className="text-blue-600" size={20} /> Evolução de Peso
                  </h3>
                  <div className="flex gap-2">
                    <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-lg text-[10px] font-bold uppercase">Últimos 6 meses</span>
                  </div>
                </div>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={userProfile.weightHistory || [
                      { date: '01/01', value: 70 },
                      { date: '01/02', value: 72 },
                      { date: '01/03', value: 71 },
                      { date: '01/04', value: 70.5 }
                    ]}>
                      <defs>
                        <linearGradient id="colorWeight" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563eb" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#9ca3af'}} />
                      <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#9ca3af'}} domain={['dataMin - 5', 'dataMax + 5']} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      />
                      <Area type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={3} fillOpacity={1} fill="url(#colorWeight)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </motion.div>
          )}
          {activeTab === 'docs' && (
            <motion.div 
              key="docs"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="bg-white p-8 rounded-[3rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">Meus Documentos</h2>
                    <p className="text-gray-500 text-sm mt-1">Armazene prescrições, atestados e exames externos com segurança.</p>
                  </div>
                  <button 
                    onClick={() => {
                      setIsUploading(true);
                      setTimeout(() => {
                        setDocuments(prev => [{ id: Date.now().toString(), name: 'Novo Documento Upload', date: new Date().toLocaleDateString('pt-BR'), type: 'PDF' }, ...prev]);
                        setIsUploading(false);
                      }, 1500);
                    }}
                    disabled={isUploading}
                    className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all flex items-center gap-2 shadow-lg shadow-blue-100 disabled:opacity-50"
                  >
                    {isUploading ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} className="rotate-180" />}
                    {isUploading ? 'Enviando...' : 'Fazer Upload'}
                  </button>
                </div>

                <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {documents.map((doc) => (
                    <div key={doc.id} className="bg-gray-50 p-6 rounded-[2rem] border border-gray-100 flex items-center justify-between group hover:bg-white hover:border-blue-100 transition-all">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-blue-600 shadow-sm">
                          <Download size={20} />
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 text-sm">{doc.name}</p>
                          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{doc.date} • {doc.type}</p>
                        </div>
                      </div>
                      <button className="p-2 text-gray-400 hover:text-blue-600 transition-colors">
                        <ExternalLink size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
          {activeTab === 'ehr' && (
            <motion.div 
              key="ehr"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-8"
            >
              {/* Vital Stats */}
              <div className="lg:col-span-1 space-y-6">
                <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="text-xl font-bold text-gray-900">Dados Vitais</h2>
                    <button 
                      onClick={() => isEditing ? handleSaveEHR() : setIsEditing(true)}
                      className="text-sm font-bold text-blue-600 hover:text-blue-700"
                    >
                      {isEditing ? 'Salvar' : 'Editar'}
                    </button>
                  </div>

                  <div className="space-y-6">
                    <div className="flex items-center gap-4 p-4 bg-red-50 rounded-2xl">
                      <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-red-600 shadow-sm">
                        <Heart size={24} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-red-400 uppercase tracking-widest">Tipo Sanguíneo</p>
                        {isEditing ? (
                          <input 
                            className="bg-transparent border-none focus:ring-0 font-bold text-red-700 p-0 w-20"
                            value={formData.bloodType}
                            onChange={(e) => setFormData({ ...formData, bloodType: e.target.value })}
                          />
                        ) : (
                          <p className="font-bold text-red-700 text-lg">{userProfile.bloodType || 'Não informado'}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-blue-50 rounded-2xl">
                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-600 shadow-sm mb-3">
                          <Ruler size={20} />
                        </div>
                        <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Altura</p>
                        {isEditing ? (
                          <input 
                            type="number"
                            className="bg-transparent border-none focus:ring-0 font-bold text-blue-700 p-0 w-full"
                            value={formData.height}
                            onChange={(e) => setFormData({ ...formData, height: Number(e.target.value) })}
                          />
                        ) : (
                          <p className="font-bold text-blue-700 text-lg">{userProfile.height ? `${userProfile.height} cm` : '--'}</p>
                        )}
                      </div>
                      <div className="p-4 bg-indigo-50 rounded-2xl">
                        <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm mb-3">
                          <Weight size={20} />
                        </div>
                        <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Peso</p>
                        {isEditing ? (
                          <input 
                            type="number"
                            className="bg-transparent border-none focus:ring-0 font-bold text-indigo-700 p-0 w-full"
                            value={formData.weight}
                            onChange={(e) => setFormData({ ...formData, weight: Number(e.target.value) })}
                          />
                        ) : (
                          <p className="font-bold text-indigo-700 text-lg">{userProfile.weight ? `${userProfile.weight} kg` : '--'}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-600 p-8 rounded-[2.5rem] text-white shadow-xl shadow-blue-200">
                  <Activity className="mb-4 opacity-50" size={32} />
                  <h3 className="text-xl font-bold mb-2">Saúde em Dia</h3>
                  <p className="text-blue-100 text-sm leading-relaxed">
                    Mantenha seus dados atualizados para que nossos médicos possam oferecer o melhor atendimento possível em casos de emergência ou teleconsulta.
                  </p>
                </div>
              </div>

              {/* Allergies & Medications */}
              <div className="lg:col-span-2 space-y-8">
                <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="w-10 h-10 bg-orange-100 text-orange-600 rounded-xl flex items-center justify-center">
                      <AlertCircle size={24} />
                    </div>
                    <h2 className="text-xl font-bold text-gray-900">Alergias e Restrições</h2>
                  </div>

                  {isEditing ? (
                    <textarea 
                      className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-orange-500 rounded-2xl text-sm min-h-[100px]"
                      placeholder="Ex: Penicilina, Glúten, Lactose (separados por vírgula)..."
                      value={formData.allergies}
                      onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                    />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {userProfile.allergies && userProfile.allergies.length > 0 ? (
                        userProfile.allergies.map(allergy => (
                          <span key={allergy} className="px-4 py-2 bg-orange-50 text-orange-700 rounded-xl text-sm font-bold border border-orange-100">
                            {allergy}
                          </span>
                        ))
                      ) : (
                        <p className="text-gray-400 italic text-sm">Nenhuma alergia cadastrada.</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="w-10 h-10 bg-green-100 text-green-600 rounded-xl flex items-center justify-center">
                      <Pill size={24} />
                    </div>
                    <h2 className="text-xl font-bold text-gray-900">Medicamentos de Uso Contínuo</h2>
                  </div>

                  {isEditing ? (
                    <textarea 
                      className="w-full p-4 bg-gray-50 border-none focus:ring-2 focus:ring-green-500 rounded-2xl text-sm min-h-[100px]"
                      placeholder="Ex: Losartana, Metformina (separados por vírgula)..."
                      value={formData.medications}
                      onChange={(e) => setFormData({ ...formData, medications: e.target.value })}
                    />
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {userProfile.medications && userProfile.medications.length > 0 ? (
                        userProfile.medications.map(med => (
                          <span key={med} className="px-4 py-2 bg-green-50 text-green-700 rounded-xl text-sm font-bold border border-green-100">
                            {med}
                          </span>
                        ))
                      ) : (
                        <p className="text-gray-400 italic text-sm">Nenhum medicamento cadastrado.</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'results' && (
            <motion.div 
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {examResults.length === 0 ? (
                <div className="bg-white p-20 rounded-[3rem] border border-dashed border-gray-200 text-center">
                  <Microscope className="mx-auto text-gray-200 mb-6" size={64} />
                  <h3 className="text-xl font-bold text-gray-900">Nenhum laudo disponível</h3>
                  <p className="text-gray-500 mt-2">Assim que seus exames forem concluídos, os laudos aparecerão aqui.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {examResults.map((result) => (
                    <motion.div 
                      key={result.id}
                      whileHover={{ y: -5 }}
                      className="bg-white p-6 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-gray-200/20 group"
                    >
                      <div className="flex justify-between items-start mb-6">
                        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                          <Microscope size={24} />
                        </div>
                        <span className="text-[10px] font-bold px-3 py-1 bg-green-100 text-green-700 rounded-full uppercase tracking-widest">
                          Disponível
                        </span>
                      </div>
                      
                      <h3 className="font-bold text-gray-900 text-lg mb-1">{result.examType}</h3>
                      <p className="text-sm text-gray-500 mb-6">{result.labName}</p>
                      
                      <div className="flex items-center justify-between pt-6 border-t border-gray-50">
                        <div className="flex items-center gap-2 text-xs text-gray-400">
                          <Calendar size={14} />
                          {formatDateBR(result.date)}
                        </div>
                        <button className="flex items-center gap-2 text-blue-600 font-bold text-sm hover:underline">
                          <Download size={16} /> Laudo PDF
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'pharmacy' && (
            <motion.div 
              key="pharmacy"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="bg-indigo-600 p-12 rounded-[3rem] text-white relative overflow-hidden shadow-2xl shadow-indigo-200">
                <div className="relative z-10 max-w-2xl">
                  <h2 className="text-3xl font-extrabold mb-4">Benefícios em Farmácias</h2>
                  <p className="text-indigo-100 text-lg mb-8">
                    Como usuário IDMedic, você tem descontos exclusivos em medicamentos e produtos de saúde nas maiores redes do Brasil.
                  </p>
                  <div className="flex items-center gap-4">
                    <div className="bg-white/20 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/30">
                      <p className="text-[10px] uppercase font-bold tracking-widest opacity-70">Seu Código de Desconto</p>
                      <p className="text-2xl font-black tracking-tighter">HEALTH2026</p>
                    </div>
                    <button className="bg-white text-indigo-600 px-8 py-4 rounded-2xl font-bold hover:bg-indigo-50 transition-all flex items-center gap-2">
                      <ShoppingBag size={20} /> Ver Lojas Próximas
                    </button>
                  </div>
                </div>
                <Tag className="absolute -right-8 -bottom-8 text-white/10 w-64 h-64 rotate-12" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {pharmacies.map((pharmacy) => (
                  <div key={pharmacy.name} className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-xl shadow-gray-200/20 hover:border-indigo-100 transition-all">
                    <div className="text-4xl mb-6">{pharmacy.icon}</div>
                    <h3 className="font-bold text-gray-900 text-xl mb-1">{pharmacy.name}</h3>
                    <p className="text-xs text-gray-400 font-medium mb-6">{pharmacy.category}</p>
                    
                    <div className="flex items-center justify-between pt-6 border-t border-gray-50">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Desconto de até</span>
                        <span className="text-2xl font-black text-indigo-600">{pharmacy.discount}</span>
                      </div>
                      <ChevronRight className="text-gray-300" size={24} />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
          {activeTab === 'treatment' && (
            <motion.div 
              key="treatment"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              <div className="bg-white p-8 rounded-[3rem] border border-gray-100 shadow-xl shadow-gray-200/20">
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">Meu Tratamento</h2>
                    <p className="text-gray-500 text-sm mt-1">Acompanhe seus medicamentos e horários prescritos.</p>
                  </div>
                </div>
                <MedicationTracker patientUid={userProfile.uid} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {isSymptomCheckerOpen && (
        <SymptomChecker 
          onClose={() => setIsSymptomCheckerOpen(false)}
          onSuggestSpecialty={(spec) => {
            setSuggestedSpecialty(spec);
            setIsSymptomCheckerOpen(false);
            // In a real app, this could scroll to a booking section or filter doctors
          }}
        />
      )}

      {trackingAppointment && (
        <AppointmentTracking 
          appointment={trackingAppointment}
          onClose={() => setTrackingAppointment(null)}
        />
      )}
    </div>
  );
}
