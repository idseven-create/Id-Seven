import { useState, useMemo, useEffect } from 'react';
import { Navbar, Hero } from './components/Navigation';
import { Login } from './components/Login';
import { SpecialtiesGrid } from './components/SpecialtiesGrid';
import { DoctorList } from './components/DoctorList';
import { DoctorMap } from './components/DoctorMap';
import { AIConsultant } from './components/AIConsultant';
import { BookingModal } from './components/BookingModal';
import { AdminDashboard } from './components/AdminDashboard';
import { ReviewModal } from './components/ReviewModal';
import { MedicalHistoryModal } from './components/MedicalHistoryModal';
import { DoctorProfile } from './components/DoctorProfile';
import { TeleconsultationRoom } from './components/TeleconsultationRoom';
import { ChatRoom } from './components/ChatRoom';
import { ExamBookingModal } from './components/ExamBookingModal';
import { ExamTracking } from './components/ExamTracking';
import { DoctorDashboard } from './components/DoctorDashboard';
import { PatientHealthPortal } from './components/PatientHealthPortal';
import { StaffDashboard } from './components/StaffDashboard';
import { ReceptionTVPanel } from './components/ReceptionTVPanel';
import { CheckoutModal } from './components/CheckoutModal';
import { LegalModal } from './components/LegalModal';
import { ProfessionalModal } from './components/ProfessionalModal';
import { Register } from './components/Register';
import { Doctor, Specialty, Appointment, UserProfile, Lab, ExamBooking } from './types';
import { useBranding } from './hooks/useBranding';
import { useModules } from './hooks/useModules';
import { motion, AnimatePresence } from 'motion/react';
import { Search, MapPin, X, Filter, Activity, LogOut, User as UserIcon, Calendar as CalendarIcon, Clock, ExternalLink, Star, MessageSquare, ClipboardList, Video, Microscope, ChevronRight } from 'lucide-react';
import { auth, db, onAuthStateChanged, collection, onSnapshot, query, where, orderBy, FirebaseUser, handleFirestoreError, OperationType, doc, getDoc, setDoc, Timestamp } from './firebase';
import { seedDatabase } from './seed';
import { LABS } from './constants';
import { formatDateBR } from './lib/utils';

type ViewState = 'home' | 'admin' | 'exams' | 'doctor' | 'health' | 'tv';

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [searchQuery, setSearchQuery] = useState({ specialty: '', location: '' });
  const [selectedSpecialty, setSelectedSpecialty] = useState<Specialty | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDoctorProfile, setSelectedDoctorProfile] = useState<Doctor | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [selectedLab, setSelectedLab] = useState<Lab | null>(null);
  const [selectedExamBooking, setSelectedExamBooking] = useState<ExamBooking | null>(null);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isExamBookingOpen, setIsExamBookingOpen] = useState(false);
  const [isExamTrackingOpen, setIsExamTrackingOpen] = useState(false);
  const [activeCall, setActiveCall] = useState<Appointment | null>(null);
  const [activeChat, setActiveChat] = useState<Appointment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [view, setView] = useState<ViewState>('home');
  const [searchView, setSearchView] = useState<'list' | 'map'>('list');
  const [examBookings, setExamBookings] = useState<ExamBooking[]>([]);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isProModalOpen, setIsProModalOpen] = useState(false);
  const [checkoutData, setCheckoutData] = useState<{ amount: number; title: string; subtitle: string; onSuccess: () => void } | null>(null);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [registerType, setRegisterType] = useState<'patient' | 'doctor' | 'admin' | null>(null);
  const [isAIOpen, setIsAIOpen] = useState(false);

  // White Label Branding (Multi-Tenant API)
  const { config: brandingConfig } = useBranding();
  const { isEnabled: isModuleEnabled } = useModules();

  const isStaff = userProfile?.role === 'staff';
  const isAdmin = userProfile?.role === 'admin';
  const isDoctor = userProfile?.role === 'doctor';

  const tenantId = useMemo(() => window.location.hostname, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setIsAuthReady(true);
      if (firebaseUser) (window as any).currentUserId = firebaseUser.uid;
      else delete (window as any).currentUserId;

      if (firebaseUser) {
        try {
          const userRef = doc(db, 'users', firebaseUser.uid);
          const userSnap = await getDoc(userRef);
          
          if (!userSnap.exists()) {
            const newProfile: UserProfile = {
              uid: firebaseUser.uid,
              tenantId,
              name: firebaseUser.displayName || 'Usuário',
              email: firebaseUser.email || '',
              role: firebaseUser.email === 'idseven@idseven.com.br' ? 'admin' : 'patient',
              createdAt: Timestamp.now()
            };
            await setDoc(userRef, newProfile);
            setUserProfile(newProfile);
          } else {
            const profile = userSnap.data() as UserProfile;
            // Migration: If profile exists but no tenantId, update it
            if (!profile.tenantId) {
              await setDoc(userRef, { ...profile, tenantId }, { merge: true });
              profile.tenantId = tenantId;
            }
            setUserProfile(profile);
            if (profile.role === 'doctor') {
              setView('doctor');
            }
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      } else {
        setUserProfile(null);
        setView('home');
      }
    });
    return () => unsubscribe();
  }, [tenantId]);

  // Handle payment success/cancel from Stripe
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment');
    
    if (paymentStatus === 'success') {
      // Show success message or update state
      console.log('Pagamento realizado com sucesso!');
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (paymentStatus === 'cancel') {
      console.log('Pagamento cancelado.');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Fetch data from Firestore
  useEffect(() => {
    if (!isAuthReady) return;

    const specialtiesUnsubscribe = onSnapshot(
      collection(db, 'specialties'),
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Specialty));
        setSpecialties(data);
        
        const isAdmin = user?.email === 'idseven@idseven.com.br';
        if (data.length === 0 && isAdmin) {
          seedDatabase();
        }
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'specialties')
    );

    const doctorsUnsubscribe = onSnapshot(
      collection(db, 'doctors'),
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
        setDoctors(data);
        setIsLoading(false);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'doctors')
    );

    return () => {
      specialtiesUnsubscribe();
      doctorsUnsubscribe();
    };
  }, [isAuthReady, user]);

  // Fetch user appointments
  useEffect(() => {
    if (!user || !userProfile) {
      setAppointments([]);
      return;
    }

    const q = query(
      collection(db, 'appointments'),
      where('tenantId', '==', userProfile.tenantId),
      where('patientUid', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const appointmentsUnsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
        setAppointments(data);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'appointments')
    );

    const examsQ = query(
      collection(db, 'exam_bookings'),
      where('tenantId', '==', userProfile.tenantId),
      where('patientUid', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const examsUnsubscribe = onSnapshot(
      examsQ,
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ExamBooking));
        setExamBookings(data);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'exam_bookings')
    );

    return () => {
      appointmentsUnsubscribe();
      examsUnsubscribe();
    };
  }, [user, userProfile]);

  const filteredDoctors = useMemo(() => {
    return doctors.filter(doctor => {
      const matchesSpecialty = 
        !searchQuery.specialty || 
        doctor.specialtyName.toLowerCase().includes(searchQuery.specialty.toLowerCase()) ||
        (selectedSpecialty && doctor.specialtyId === selectedSpecialty.id);
      
      const matchesLocation = 
        !searchQuery.location || 
        doctor.location.toLowerCase().includes(searchQuery.location.toLowerCase());
      
      return matchesSpecialty && matchesLocation;
    });
  }, [doctors, searchQuery, selectedSpecialty]);

  const handleSearch = (specialty: string, location: string) => {
    setSearchQuery({ specialty, location });
    setSelectedSpecialty(null);
    setView('home');
    window.scrollTo({ top: 600, behavior: 'smooth' });
  };

  const handleSelectSpecialty = (specialty: Specialty) => {
    setSelectedSpecialty(specialty);
    setSearchQuery({ specialty: specialty.name, location: '' });
    setView('home');
    window.scrollTo({ top: 600, behavior: 'smooth' });
  };

  const handleBook = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setIsBookingOpen(true);
  };

  const clearSearch = () => {
    setSearchQuery({ specialty: '', location: '' });
    setSelectedSpecialty(null);
  };

  const isSearching = searchQuery.specialty || searchQuery.location || selectedSpecialty;

  const mapCenter = useMemo(() => {
    if (filteredDoctors.length > 0) {
      return [filteredDoctors[0].coordinates.lat, filteredDoctors[0].coordinates.lng] as [number, number];
    }
    return [-23.5505, -46.6333] as [number, number]; // Default to São Paulo
  }, [filteredDoctors]);

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <Activity className="w-12 h-12 text-blue-600 animate-pulse" />
          <p className="text-gray-500 font-medium">Carregando IDMedic...</p>
        </div>
      </div>
    );
  }

  const handleNavigate = (v: string) => {
    if (v === 'pro') {
      setView('home');
      setTimeout(() => {
        document.getElementById('pro-section')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      setView(v as ViewState);
    }
  };

  return (
    <div className="min-h-screen bg-white font-sans text-gray-900 selection:bg-blue-100 selection:text-blue-900">
      <Navbar 
        onSearch={handleSearch} 
        user={user} 
        onNavigate={handleNavigate} 
        branding={brandingConfig} 
        onLoginClick={() => setIsLoginOpen(true)}
        onLegalClick={setLegalModal}
        onAIConsultantClick={() => setIsAIOpen(true)}
      />
      
      {isAdmin && (
        <div className="fixed bottom-8 left-8 z-[60]">
          <button 
            onClick={() => setView(view === 'home' ? 'admin' : 'home')}
            className="bg-gray-900 text-white px-6 py-3 rounded-2xl font-bold shadow-2xl hover:bg-black transition-all flex items-center gap-2"
          >
            <Activity size={18} />
            {view === 'home' ? 'Ir para Painel Admin' : 'Voltar para o Site'}
          </button>
        </div>
      )}

      {isDoctor && (
        <div className="fixed bottom-8 left-8 z-[60]">
          <button 
            onClick={() => setView(view === 'home' ? 'doctor' : 'home')}
            className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-bold shadow-2xl hover:bg-blue-700 transition-all flex items-center gap-2"
          >
            <Activity size={18} />
            {view === 'home' ? 'Ir para Painel Médico' : 'Voltar para o Site'}
          </button>
        </div>
      )}

      {isStaff && (
        <div className="fixed bottom-8 left-8 z-[60]">
          <button 
            onClick={() => setView(view === 'home' ? 'admin' : 'home')}
            className="bg-indigo-600 text-white px-6 py-3 rounded-2xl font-bold shadow-2xl hover:bg-indigo-700 transition-all flex items-center gap-2"
          >
            <Activity size={18} />
            {view === 'home' ? 'Ir para Painel Recepção' : 'Voltar para o Site'}
          </button>
        </div>
      )}

      <main>
        {view === 'admin' ? (
          userProfile?.role === 'staff' ? (
            <StaffDashboard userProfile={userProfile} onNavigate={setView} />
          ) : (
            <AdminDashboard onNavigate={setView} />
          )
        ) : view === 'doctor' ? (
          <DoctorDashboard 
            doctorId={user?.uid || ''} 
            userProfile={userProfile}
            onStartCall={setActiveCall}
            onStartChat={setActiveChat}
          />
        ) : view === 'tv' ? (
          <ReceptionTVPanel onBack={() => setView('admin')} />
        ) : view === 'health' ? (
          userProfile && (
            <PatientHealthPortal 
              userProfile={userProfile} 
              onStartCall={setActiveCall}
              onStartChat={setActiveChat}
            />
          )
        ) : !isSearching ? (
          <>
            <Hero onSearch={handleSearch} user={user} onNavigate={(v) => setView(v as ViewState)} />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button 
                  onClick={() => setView('home')}
                  className={`p-6 rounded-3xl border transition-all flex items-center gap-4 ${
                    view === 'home' ? 'bg-blue-600 text-white border-blue-600 shadow-xl shadow-blue-100' : 'bg-white text-gray-600 border-gray-100 hover:border-blue-200'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${view === 'home' ? 'bg-white/20' : 'bg-blue-50 text-blue-600'}`}>
                    <Activity size={24} />
                  </div>
                  <div className="text-left">
                    <p className="font-bold">Consultas Médicas</p>
                    <p className={`text-xs ${view === 'home' ? 'text-blue-100' : 'text-gray-400'}`}>Agende com especialistas</p>
                  </div>
                </button>
                <button 
                  onClick={() => setView('exams')}
                  className={`p-6 rounded-3xl border transition-all flex items-center gap-4 ${
                    view === 'exams' ? 'bg-blue-600 text-white border-blue-600 shadow-xl shadow-blue-100' : 'bg-white text-gray-600 border-gray-100 hover:border-blue-200'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${view === 'exams' ? 'bg-white/20' : 'bg-blue-50 text-blue-600'}`}>
                    <Microscope size={24} />
                  </div>
                  <div className="text-left">
                    <p className="font-bold">Exames Laboratoriais</p>
                    <p className={`text-xs ${view === 'exams' ? 'text-blue-100' : 'text-gray-400'}`}>Agende e rastreie seus exames</p>
                  </div>
                </button>
              </div>
            </div>

            {view === 'home' ? (
              <>
                <SpecialtiesGrid specialties={specialties} onSelect={handleSelectSpecialty} />
                
                {/* User Appointments Section */}
                {user && appointments.length > 0 && (
                  <section className="py-16 bg-gray-50">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                      <div className="flex items-center justify-between mb-8">
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="text-blue-600" size={24} />
                          <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Meus Agendamentos</h2>
                        </div>
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">{appointments.length} Consultas</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {appointments.map((apt) => (
                          <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            key={apt.id} 
                            className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/20 flex flex-col gap-4 group hover:border-blue-100 transition-all"
                          >
                            <div className="flex justify-between items-start">
                              <div>
                                <h3 className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{apt.doctorName}</h3>
                                <p className="text-xs text-gray-400 font-medium mt-0.5 uppercase tracking-wider">
                                  {apt.clinicName ? `Consulta na ${apt.clinicName}` : 'Consulta Médica'}
                                </p>
                              </div>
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
                            
                            <div className="grid grid-cols-2 gap-3">
                              <div className="bg-gray-50 p-3 rounded-2xl">
                                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Data</p>
                                <p className="text-sm font-bold text-gray-700 flex items-center gap-1.5">
                                  <CalendarIcon size={14} className="text-blue-500" /> {apt.date}
                                </p>
                              </div>
                              <div className="bg-gray-50 p-3 rounded-2xl">
                                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Horário</p>
                                <p className="text-sm font-bold text-gray-700 flex items-center gap-1.5">
                                  <Clock size={14} className="text-blue-500" /> {apt.time}
                                </p>
                              </div>
                            </div>

                            <div className="flex gap-2">
                              {apt.status === 'confirmed' && apt.teleconsultationLink && (
                                <button 
                                  onClick={() => setActiveCall(apt)}
                                  className="flex-1 bg-blue-600 text-white py-3 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-100"
                                >
                                  <Video size={14} /> Entrar na Consulta
                                </button>
                              )}
                              {apt.status === 'completed' && (
                                <button 
                                  onClick={() => {
                                    setSelectedAppointment(apt);
                                    setIsHistoryOpen(true);
                                  }}
                                  className="flex-1 bg-green-600 text-white py-3 rounded-xl text-xs font-bold hover:bg-green-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-green-100"
                                >
                                  <ClipboardList size={14} /> Ver Prontuário
                                </button>
                              )}
                              {apt.status === 'completed' && !apt.reviewId && (
                                <button 
                                  onClick={() => {
                                    setSelectedAppointment(apt);
                                    setIsReviewOpen(true);
                                  }}
                                  className="flex-1 bg-white border border-gray-200 text-gray-700 py-3 rounded-xl text-xs font-bold hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                                >
                                  <Star size={14} className="text-yellow-400" /> Avaliar Atendimento
                                </button>
                              )}
                              <button 
                                onClick={() => {
                                  setSelectedAppointment(apt);
                                  setActiveChat(apt);
                                }}
                                className="p-3 bg-gray-50 text-gray-400 hover:text-blue-600 rounded-xl transition-all"
                                title="Chat"
                              >
                                <MessageSquare size={16} />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  </section>
                )}

                {/* Featured Section */}
                {isModuleEnabled('telemedicine') && (
                  <section id="pro-section" className="py-20">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                      <div className="bg-brand-primary rounded-[2.5rem] p-8 md:p-16 text-white relative overflow-hidden shadow-2xl shadow-brand-primary/20">
                        <div className="absolute top-0 right-0 w-1/2 h-full bg-white/5 -skew-x-12 translate-x-1/4" />
                        <div className="relative z-10 max-w-2xl">
                          <h2 className="text-3xl md:text-5xl font-bold mb-6 leading-tight">
                            É profissional de saúde? <br />
                            <span className="opacity-70">Comece a crescer já!</span>
                          </h2>
                          <p className="text-lg opacity-90 mb-10 leading-relaxed">
                            Junte-se a mais de 950 mil especialistas e clínicas. 
                            Gerencie sua agenda, receba agendamentos online e melhore sua visibilidade.
                          </p>
                          <div className="flex flex-wrap gap-4">
                            <button 
                              onClick={() => setIsProModalOpen(true)}
                              className="bg-white text-brand-primary px-8 py-4 rounded-2xl font-bold hover:bg-gray-50 transition-all shadow-lg active:scale-95"
                            >
                              Sou Profissional
                            </button>
                            <button 
                              onClick={() => document.getElementById('specialties-section')?.scrollIntoView({ behavior: 'smooth' })}
                              className="bg-white/10 backdrop-blur-md border border-white/20 text-white px-8 py-4 rounded-2xl font-bold hover:bg-white/20 transition-all active:scale-95"
                            >
                              Saiba Mais
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                )}
              </>
            ) : view === 'exams' ? (
              <div className="bg-gray-50 pt-16 pb-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  {/* My Exam Bookings */}
                  {user && examBookings.length > 0 && (
                    <section className="mb-16">
                      <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                        <Microscope className="text-blue-600" size={24} /> Meus Exames
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {examBookings.map((booking) => (
                          <motion.div 
                            key={booking.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-xl shadow-gray-200/50 space-y-6"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                                  <Microscope size={20} />
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-gray-900">{booking.examType}</p>
                                  <p className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">{booking.labName}</p>
                                </div>
                              </div>
                              <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                booking.status === 'completed' ? 'bg-green-100 text-green-700' :
                                booking.status === 'in_progress' ? 'bg-purple-100 text-purple-700' :
                                'bg-blue-100 text-blue-700'
                              }`}>
                                {booking.status}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div className="bg-gray-50 p-3 rounded-2xl">
                                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Data</p>
                                <p className="text-sm font-bold text-gray-700">{formatDateBR(booking.date)}</p>
                              </div>
                              <div className="bg-gray-50 p-3 rounded-2xl">
                                <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Horário</p>
                                <p className="text-sm font-bold text-gray-700">{booking.time}</p>
                              </div>
                            </div>

                            <button 
                              onClick={() => {
                                setSelectedExamBooking(booking);
                                setIsExamTrackingOpen(true);
                              }}
                              className="w-full bg-blue-600 text-white py-3 rounded-xl text-xs font-bold hover:bg-blue-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-100"
                            >
                              <MapPin size={14} /> Rastrear Exame
                            </button>
                          </motion.div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Lab Selection */}
                  <section>
                    <h2 className="text-xl font-bold text-gray-900 mb-6">Escolha um Laboratório</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                      {LABS.map((lab) => (
                        <motion.div 
                          key={lab.id}
                          whileHover={{ y: -10 }}
                          className="bg-white rounded-[2.5rem] overflow-hidden border border-gray-100 shadow-xl shadow-gray-200/50 group"
                        >
                          <div className="relative h-48 overflow-hidden">
                            <img 
                              src={lab.imageUrl} 
                              alt={lab.name}
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                              referrerPolicy="no-referrer"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                            <div className="absolute bottom-4 left-6">
                              <h3 className="text-xl font-bold text-white">{lab.name}</h3>
                              <p className="text-xs text-gray-200 flex items-center gap-1">
                                <MapPin size={12} /> {lab.location}
                              </p>
                            </div>
                          </div>
                          <div className="p-6 space-y-6">
                            <div className="flex items-center justify-between text-sm">
                              <div className="flex items-center gap-1">
                                <Star className="text-yellow-400 fill-yellow-400" size={16} />
                                <span className="font-bold text-gray-900">{lab.rating}</span>
                              </div>
                              <span className="text-green-600 font-bold">Aberto agora</span>
                            </div>
                            <button 
                              onClick={() => {
                                setSelectedLab(lab);
                                setIsExamBookingOpen(true);
                              }}
                              className="w-full bg-gray-900 text-white py-4 rounded-2xl font-bold hover:bg-black transition-all flex items-center justify-center gap-2"
                            >
                              Agendar Exame
                              <ChevronRight size={18} />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div className="bg-gray-50 min-h-screen">
            <div className="bg-white border-b border-gray-100 py-8 sticky top-16 z-40">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={clearSearch}
                      className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400"
                    >
                      <X size={20} />
                    </button>
                    <div>
                      <h1 className="text-2xl font-bold text-gray-900">
                        {searchQuery.specialty || 'Especialistas'}
                      </h1>
                      <p className="text-sm text-gray-500 flex items-center gap-1">
                        <MapPin size={14} />
                        {searchQuery.location || 'Brasil'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex bg-gray-100 p-1 rounded-xl">
                      <button 
                        onClick={() => setSearchView('list')}
                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${searchView === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                      >
                        Lista
                      </button>
                      <button 
                        onClick={() => setSearchView('map')}
                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${searchView === 'map' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                      >
                        Mapa
                      </button>
                    </div>
                    <button className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-all">
                      <Filter size={16} />
                      Filtros
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {searchView === 'list' ? (
              <DoctorList 
                doctors={filteredDoctors} 
                onBook={handleBook} 
                onViewProfile={setSelectedDoctorProfile}
              />
            ) : (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <DoctorMap 
                  doctors={filteredDoctors} 
                  onBook={handleBook} 
                  onViewProfile={setSelectedDoctorProfile}
                  center={mapCenter} 
                />
              </div>
            )}
            
            {filteredDoctors.length === 0 && !isLoading && (
              <div className="py-20 text-center">
                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6 text-gray-400">
                  <Search size={40} />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">Nenhum especialista encontrado</h3>
                <p className="text-gray-600 mb-8">Tente ajustar seus filtros ou buscar por outra especialidade.</p>
                <button 
                  onClick={clearSearch}
                  className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-700 transition-all"
                >
                  Ver todos os médicos
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-12 mb-16">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 mb-6">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
                  <Activity size={20} />
                </div>
                <span className="text-lg font-bold tracking-tight">IDMedic</span>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed">
                Transformando a saúde através da tecnologia. Conectamos pacientes aos melhores especialistas.
              </p>
            </div>
            <div>
              <h4 className="font-bold mb-6">Pacientes</h4>
              <ul className="space-y-4 text-sm text-gray-400">
                <li><a href="#" className="hover:text-blue-400 transition-colors">Especialistas</a></li>
                <li><a href="#" className="hover:text-blue-400 transition-colors">Clínicas</a></li>
                <li><a href="#" className="hover:text-blue-400 transition-colors">Teleconsulta</a></li>
                <li><a href="#" className="hover:text-blue-400 transition-colors">Pergunte ao Especialista</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-6">Profissionais</h4>
              <ul className="space-y-4 text-sm text-gray-400">
                <li><button onClick={() => setIsProModalOpen(true)} className="hover:text-blue-400 transition-colors">IDMedic Pro</button></li>
                <li><button onClick={() => setIsProModalOpen(true)} className="hover:text-blue-400 transition-colors">Software de Gestão</button></li>
                <li><button onClick={() => setIsProModalOpen(true)} className="hover:text-blue-400 transition-colors">Planos e Preços</button></li>
                <li><button onClick={() => setIsProModalOpen(true)} className="hover:text-blue-400 transition-colors">Suporte</button></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-6">Institucional</h4>
              <ul className="space-y-4 text-sm text-gray-400">
                <li><a href="#" className="hover:text-blue-400 transition-colors">Sobre Nós</a></li>
                <li><a href="#" className="hover:text-blue-400 transition-colors">Carreiras</a></li>
                <li><button onClick={() => setLegalModal('privacy')} className="hover:text-blue-400 transition-colors">Privacidade</button></li>
                <li><a href="#" className="hover:text-blue-400 transition-colors">Contato</a></li>
              </ul>
            </div>
          </div>
          <div className="pt-8 border-t border-gray-800 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-gray-500">
            <p>© 2026 IDMedic. Todos os direitos reservados.</p>
            <div className="flex gap-6">
              <button onClick={() => setLegalModal('terms')} className="hover:text-white transition-colors">Termos de Uso</button>
              <button onClick={() => setLegalModal('privacy')} className="hover:text-white transition-colors">Política de Cookies</button>
            </div>
          </div>
        </div>
      </footer>

      <AIConsultant isOpen={isAIOpen} onToggle={() => setIsAIOpen(!isAIOpen)} />
      
      {isBookingOpen && (
        <BookingModal 
          doctor={selectedDoctor} 
          user={user}
          onClose={() => setIsBookingOpen(false)} 
        />
      )}

      {isReviewOpen && selectedAppointment && (
        <ReviewModal 
          appointment={selectedAppointment}
          onClose={() => setIsReviewOpen(false)}
        />
      )}

      {isHistoryOpen && selectedAppointment && (
        <MedicalHistoryModal 
          appointment={selectedAppointment}
          onClose={() => setIsHistoryOpen(false)}
        />
      )}

      <AnimatePresence>
        {selectedDoctorProfile && (
          <DoctorProfile 
            doctor={selectedDoctorProfile}
            onClose={() => setSelectedDoctorProfile(null)}
            onBook={(doctor) => {
              setSelectedDoctorProfile(null);
              handleBook(doctor);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeCall && (
          <TeleconsultationRoom 
            appointment={activeCall}
            currentUserId={user?.uid || ''}
            currentUserName={user?.displayName || 'Usuário'}
            onClose={() => setActiveCall(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeChat && user && (
          <ChatRoom 
            appointment={activeChat}
            currentUserId={user.uid}
            currentUserName={user.displayName || 'Paciente'}
            onClose={() => setActiveChat(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isExamBookingOpen && selectedLab && (
          <ExamBookingModal 
            lab={selectedLab}
            user={user}
            onClose={() => setIsExamBookingOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isExamTrackingOpen && selectedExamBooking && (
          <ExamTracking 
            booking={selectedExamBooking}
            onClose={() => setIsExamTrackingOpen(false)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isProModalOpen && (
          <ProfessionalModal 
            user={user}
            userProfile={userProfile}
            onClose={() => setIsProModalOpen(false)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isLoginOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => setIsLoginOpen(false)} />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative z-10 w-full max-w-md"
            >
              <button 
                onClick={() => setIsLoginOpen(false)}
                className="absolute -top-12 right-0 p-2 text-white hover:bg-white/10 rounded-full transition-all"
              >
                <X size={24} />
              </button>
              <Login 
                onClose={() => setIsLoginOpen(false)} 
                onSwitchToRegister={(type) => {
                  setIsLoginOpen(false);
                  setRegisterType(type || null);
                  setIsRegisterOpen(true);
                }}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isRegisterOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => setIsRegisterOpen(false)} />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative z-10 w-full max-w-4xl"
            >
              <button 
                onClick={() => setIsRegisterOpen(false)}
                className="absolute -top-12 right-0 p-2 text-white hover:bg-white/10 rounded-full transition-all"
              >
                <X size={24} />
              </button>
              <Register 
                initialType={registerType}
                onClose={() => setIsRegisterOpen(false)} 
                onSwitchToLogin={() => {
                  setIsRegisterOpen(false);
                  setIsLoginOpen(true);
                }}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {legalModal && (
          <LegalModal 
            type={legalModal} 
            onClose={() => setLegalModal(null)} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}

import * as Icons from 'lucide-react';


