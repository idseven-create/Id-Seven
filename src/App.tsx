import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, MapPin, Star, Calendar, Clock, Video, Shield, Users, Award, ChevronRight, X, Filter, ArrowRight, Building2, Stethoscope, Heart, Brain, Baby, Eye, Bone, Zap, Activity, Sparkles, Apple, CheckCircle, Phone, MessageSquare, Map } from 'lucide-react';
import { Doctor, Specialty, Appointment, UserProfile, Lab, ExamBooking, SearchFilters } from './types';
import { auth, db, onAuthStateChanged, collection, onSnapshot, query, where, orderBy, FirebaseUser, handleFirestoreError, OperationType, doc, getDoc, setDoc, Timestamp } from './firebase';
import { seedDatabase } from './seed';
import { LABS, DOCTORS, SPECIALTIES, CLINICS, CITIES, SAAS_PLANS } from './constants';
import { formatDateBR, cn } from './lib/utils';
import { useBranding } from './hooks/useBranding';
import { useModules } from './hooks/useModules';

// Components
import { Navbar } from './components/Navigation';
import { HeroSection } from './components/HeroSection';
import { SpecialtiesGrid } from './components/SpecialtiesGrid';
import { DoctorList } from './components/DoctorList';
import { DoctorMap } from './components/DoctorMap';
import { DoctorProfile } from './components/DoctorProfile';
import { BookingModal } from './components/BookingModal';
import { AdminDashboard } from './components/AdminDashboard';
import { DoctorDashboard } from './components/DoctorDashboard';
import { PatientHealthPortal } from './components/PatientHealthPortal';
import { StaffDashboard } from './components/StaffDashboard';
import { ReceptionTVPanel } from './components/ReceptionTVPanel';
import { ReviewModal } from './components/ReviewModal';
import { MedicalHistoryModal } from './components/MedicalHistoryModal';
import { TeleconsultationRoom } from './components/TeleconsultationRoom';
import { ChatRoom } from './components/ChatRoom';
import { ExamBookingModal } from './components/ExamBookingModal';
import { ExamTracking } from './components/ExamTracking';
import { CheckoutModal } from './components/CheckoutModal';
import { LegalModal } from './components/LegalModal';
import { ProfessionalModal } from './components/ProfessionalModal';
import { Login } from './components/Login';
import { Register } from './components/Register';
import { AIConsultant } from './components/AIConsultant';
import { PricingSection } from './components/PricingSection';
import { SearchPage } from './components/SearchPage';
import { Footer } from './components/Footer';
import { AppointmentTracking } from './components/AppointmentTracking';

type ViewState = 'home' | 'admin' | 'exams' | 'doctor' | 'health' | 'tv' | 'search' | 'pricing';

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [searchFilters, setSearchFilters] = useState<SearchFilters>({ specialty: '', location: '' });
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
  const [isAppointmentTrackingOpen, setIsAppointmentTrackingOpen] = useState(false);
  const [trackingAppointment, setTrackingAppointment] = useState<Appointment | null>(null);

  const { config: brandingConfig } = useBranding();
  const { isEnabled: isModuleEnabled } = useModules();

  const isStaff = userProfile?.role === 'staff';
  const isAdmin = userProfile?.role === 'admin';
  const isDoctor = userProfile?.role === 'doctor';
  const isPatient = userProfile?.role === 'patient';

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
              createdAt: Timestamp.now(),
            };
            await setDoc(userRef, newProfile);
            setUserProfile(newProfile);
          } else {
            const profile = userSnap.data() as UserProfile;
            if (!profile.tenantId) {
              await setDoc(userRef, { ...profile, tenantId }, { merge: true });
              profile.tenantId = tenantId;
            }
            setUserProfile(profile);
            if (profile.role === 'doctor') setView('doctor');
            else if (profile.role === 'staff') setView('home');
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
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (paymentStatus === 'cancel') {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Fetch data from Firestore
  useEffect(() => {
    if (!isAuthReady) return;

    const specialtiesUnsubscribe = onSnapshot(
      collection(db, 'specialties'),
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Specialty));
        setSpecialties(data.length > 0 ? data : SPECIALTIES);
        const isAdminUser = user?.email === 'idseven@idseven.com.br';
        if (data.length === 0 && isAdminUser) seedDatabase();
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'specialties')
    );

    const doctorsUnsubscribe = onSnapshot(
      collection(db, 'doctors'),
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Doctor));
        setDoctors(data.length > 0 ? data : DOCTORS);
        setIsLoading(false);
      },
      (error) => {
        setDoctors(DOCTORS);
        setIsLoading(false);
      }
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
      where('patientUid', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q,
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Appointment));
        setAppointments(data);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'appointments')
    );

    return () => unsubscribe();
  }, [user, userProfile]);

  // Fetch exam bookings
  useEffect(() => {
    if (!user) { setExamBookings([]); return; }
    const q = query(
      collection(db, 'exam_bookings'),
      where('patientUid', '==', user.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q,
      (snapshot) => {
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ExamBooking));
        setExamBookings(data);
      },
      () => setExamBookings([])
    );
    return () => unsubscribe();
  }, [user]);

  const handleSearch = useCallback((specialty: string, location: string) => {
    setSearchFilters(prev => ({ ...prev, specialty, location }));
    setSelectedSpecialty(specialties.find(s => s.name === specialty) || null);
    setView('search');
  }, [specialties]);

  const handleSpecialtySelect = useCallback((specialty: Specialty) => {
    setSelectedSpecialty(specialty);
    setSearchFilters(prev => ({ ...prev, specialty: specialty.name }));
    setView('search');
  }, []);

  const handleDoctorSelect = useCallback((doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setIsBookingOpen(true);
  }, []);

  const handleDoctorProfileOpen = useCallback((doctor: Doctor) => {
    setSelectedDoctorProfile(doctor);
  }, []);

  const handleBookingOpen = useCallback((doctor: Doctor) => {
    if (!user) { setIsLoginOpen(true); return; }
    setSelectedDoctor(doctor);
    setIsBookingOpen(true);
  }, [user]);

  const handlePayment = useCallback((amount: number, title: string, subtitle: string, onSuccess: () => void) => {
    setCheckoutData({ amount, title, subtitle, onSuccess });
    setIsCheckoutOpen(true);
  }, []);

  const handleNavigate = useCallback((newView: string) => {
    if (newView === 'home') {
      setView('home');
      setSelectedSpecialty(null);
      setSearchFilters({ specialty: '', location: '' });
    } else if (newView === 'admin' && (isAdmin || isStaff)) {
      setView('admin');
    } else if (newView === 'doctor' && isDoctor) {
      setView('doctor');
    } else if (newView === 'health') {
      setView('health');
    } else if (newView === 'exams') {
      if (user) setView('health');
      else { setView('home'); setIsLoginOpen(true); }
    } else if (newView === 'tv') {
      setView('tv');
    } else if (newView === 'pricing') {
      setView('pricing');
    } else if (newView === 'search') {
      setView('search');
    }
  }, [isAdmin, isStaff, isDoctor]);

  // Render based on role and view
  if (!isAuthReady) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-teal-50 to-emerald-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-[#007e65] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600 font-medium">Carregando IDMedic...</p>
        </div>
      </div>
    );
  }

  // Staff Dashboard
  if (isStaff && view !== 'home') {
    return <StaffDashboard userProfile={userProfile!} onNavigate={handleNavigate} />;
  }

  // Admin Dashboard
  if (isAdmin && view === 'admin') {
    return <AdminDashboard onNavigate={handleNavigate} />;
  }

  // Doctor Dashboard
  if (isDoctor && view === 'doctor') {
    return <DoctorDashboard doctorId={user!.uid} userProfile={userProfile!} />;
  }

  // TV Panel
  if (view === 'tv') {
    return <ReceptionTVPanel onClose={() => setView('home')} />;
  }

  // Patient Health Portal
  if (view === 'health' && user) {
    return (
      <div>
        <Navbar
          onSearch={handleSearch}
          user={user}
          onNavigate={handleNavigate}
          branding={brandingConfig}
          onLoginClick={() => setIsLoginOpen(true)}
          onLegalClick={setLegalModal}
          onAIConsultantClick={() => setIsAIOpen(true)}
        />
        <PatientHealthPortal
          user={user}
          userProfile={userProfile}
          appointments={appointments}
          examBookings={examBookings}
          onBookAppointment={() => setView('search')}
          onPayment={handlePayment}
          onOpenChat={(appt) => { setActiveChat(appt); }}
          onOpenCall={(appt) => { setActiveCall(appt); }}
          onOpenReview={(appt) => { setSelectedAppointment(appt); setIsReviewOpen(true); }}
          onOpenHistory={() => setIsHistoryOpen(true)}
          onOpenExamTracking={(booking) => { setSelectedExamBooking(booking); setIsExamTrackingOpen(true); }}
          onTrackAppointment={(appt) => { setTrackingAppointment(appt); setIsAppointmentTrackingOpen(true); }}
        />
        <Footer onNavigate={handleNavigate} onLegalClick={setLegalModal} />
        {isAIOpen && <AIConsultant onClose={() => setIsAIOpen(false)} userProfile={userProfile} />}
        {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}
        {isHistoryOpen && <MedicalHistoryModal user={user} onClose={() => setIsHistoryOpen(false)} />}
        {isReviewOpen && selectedAppointment && (
          <ReviewModal appointment={selectedAppointment} user={user} onClose={() => setIsReviewOpen(false)} />
        )}
        {activeCall && <TeleconsultationRoom appointment={activeCall} user={user} onClose={() => setActiveCall(null)} />}
        {activeChat && <ChatRoom appointment={activeChat} user={user} userProfile={userProfile} onClose={() => setActiveChat(null)} />}
        {isAppointmentTrackingOpen && trackingAppointment && (
          <AppointmentTracking appointment={trackingAppointment} onClose={() => setIsAppointmentTrackingOpen(false)} />
        )}
      </div>
    );
  }

  // Pricing Page
  if (view === 'pricing') {
    return (
      <div>
        <Navbar
          onSearch={handleSearch}
          user={user}
          onNavigate={handleNavigate}
          branding={brandingConfig}
          onLoginClick={() => setIsLoginOpen(true)}
          onLegalClick={setLegalModal}
          onAIConsultantClick={() => setIsAIOpen(true)}
        />
        <PricingSection onNavigate={handleNavigate} onPayment={handlePayment} user={user} userProfile={userProfile} />
        <Footer onNavigate={handleNavigate} onLegalClick={setLegalModal} />
        {isLoginOpen && (
          <Login
            onClose={() => setIsLoginOpen(false)}
            onRegisterClick={(type) => { setIsLoginOpen(false); setRegisterType(type); setIsRegisterOpen(true); }}
          />
        )}
        {isCheckoutOpen && checkoutData && (
          <CheckoutModal
            amount={checkoutData.amount}
            title={checkoutData.title}
            subtitle={checkoutData.subtitle}
            onSuccess={() => { checkoutData.onSuccess(); setIsCheckoutOpen(false); }}
            onClose={() => setIsCheckoutOpen(false)}
          />
        )}
        {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}
      </div>
    );
  }

  // Search Page
  if (view === 'search') {
    return (
      <div>
        <Navbar
          onSearch={handleSearch}
          user={user}
          onNavigate={handleNavigate}
          branding={brandingConfig}
          onLoginClick={() => setIsLoginOpen(true)}
          onLegalClick={setLegalModal}
          onAIConsultantClick={() => setIsAIOpen(true)}
        />
        <SearchPage
          doctors={doctors}
          specialties={specialties}
          initialFilters={searchFilters}
          onDoctorSelect={handleDoctorProfileOpen}
          onBookDoctor={handleBookingOpen}
          onFilterChange={setSearchFilters}
        />
        <Footer onNavigate={handleNavigate} onLegalClick={setLegalModal} />

        {selectedDoctorProfile && (
          <DoctorProfile
            doctor={selectedDoctorProfile}
            onBook={handleBookingOpen}
            onClose={() => setSelectedDoctorProfile(null)}
            user={user}
          />
        )}
        {isBookingOpen && selectedDoctor && (
          <BookingModal
            doctor={selectedDoctor}
            user={user}
            userProfile={userProfile}
            onClose={() => { setIsBookingOpen(false); setSelectedDoctor(null); }}
            onPayment={handlePayment}
          />
        )}
        {isLoginOpen && (
          <Login
            onClose={() => setIsLoginOpen(false)}
            onRegisterClick={(type) => { setIsLoginOpen(false); setRegisterType(type); setIsRegisterOpen(true); }}
          />
        )}
        {isRegisterOpen && (
          <Register
            type={registerType || 'patient'}
            onClose={() => setIsRegisterOpen(false)}
            onLoginClick={() => { setIsRegisterOpen(false); setIsLoginOpen(true); }}
          />
        )}
        {isAIOpen && <AIConsultant onClose={() => setIsAIOpen(false)} userProfile={userProfile} />}
        {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}
        {isCheckoutOpen && checkoutData && (
          <CheckoutModal
            amount={checkoutData.amount}
            title={checkoutData.title}
            subtitle={checkoutData.subtitle}
            onSuccess={() => { checkoutData.onSuccess(); setIsCheckoutOpen(false); }}
            onClose={() => setIsCheckoutOpen(false)}
          />
        )}
      </div>
    );
  }

  // Home Page
  return (
    <div className="min-h-screen bg-white">
      <Navbar
        onSearch={handleSearch}
        user={user}
        onNavigate={handleNavigate}
        branding={brandingConfig}
        onLoginClick={() => setIsLoginOpen(true)}
        onLegalClick={setLegalModal}
        onAIConsultantClick={() => setIsAIOpen(true)}
      />

      <HeroSection
        onSearch={handleSearch}
        onSpecialtySelect={handleSpecialtySelect}
        specialties={specialties}
        user={user}
        onLoginClick={() => setIsLoginOpen(true)}
        onNavigate={handleNavigate}
      />

      {/* Stats Bar */}
      <div className="bg-[#007e65] py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-white text-center">
            {[
              { value: '50.000+', label: 'Médicos cadastrados' },
              { value: '2 milhões+', label: 'Pacientes atendidos' },
              { value: '300+', label: 'Especialidades' },
              { value: '4.8★', label: 'Avaliação média' },
            ].map((stat, i) => (
              <div key={i}>
                <div className="text-2xl font-bold">{stat.value}</div>
                <div className="text-sm text-white/80">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Specialties Section */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Encontre sua especialidade</h2>
            <p className="text-gray-600 text-lg">Consultas presenciais e por telemedicina</p>
          </div>
          <SpecialtiesGrid
            specialties={specialties}
            onSpecialtySelect={handleSpecialtySelect}
          />
          <div className="text-center mt-8">
            <button
              onClick={() => setView('search')}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#007e65] text-white rounded-full font-semibold hover:bg-[#006354] transition-colors"
            >
              Ver todas as especialidades
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      {/* Featured Doctors */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Médicos em destaque</h2>
              <p className="text-gray-600">Os profissionais mais bem avaliados da plataforma</p>
            </div>
            <button
              onClick={() => setView('search')}
              className="hidden md:flex items-center gap-2 text-[#007e65] font-semibold hover:underline"
            >
              Ver todos <ChevronRight size={18} />
            </button>
          </div>
          <DoctorList
            doctors={doctors.slice(0, 6)}
            specialties={specialties}
            onDoctorSelect={handleDoctorProfileOpen}
            onBookDoctor={handleBookingOpen}
            isLoading={isLoading}
            compact
          />
          <div className="text-center mt-8 md:hidden">
            <button
              onClick={() => setView('search')}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#007e65] text-white rounded-full font-semibold hover:bg-[#006354] transition-colors"
            >
              Ver todos os médicos <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 bg-gradient-to-br from-teal-50 to-emerald-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Como funciona</h2>
            <p className="text-gray-600 text-lg">Agendamento simples e rápido em 3 passos</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: '1', icon: Search, title: 'Busque um médico', desc: 'Encontre o especialista ideal por especialidade, localização, convênio ou disponibilidade.' },
              { step: '2', icon: Calendar, title: 'Agende online', desc: 'Escolha o melhor horário e confirme sua consulta em segundos, sem precisar ligar.' },
              { step: '3', icon: CheckCircle, title: 'Consulte-se', desc: 'Compareça à consulta presencialmente ou por telemedicina. Receba seu prontuário digital.' },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-16 h-16 bg-[#007e65] rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                  <item.icon size={28} className="text-white" />
                </div>
                <div className="text-sm font-bold text-[#007e65] mb-2">PASSO {item.step}</div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-gray-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Telemedicine CTA */}
      {isModuleEnabled('telemedicine') && (
        <section className="py-16 bg-[#007e65]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="text-white">
                <div className="flex items-center gap-2 mb-3">
                  <Video size={24} />
                  <span className="font-semibold text-white/80">TELEMEDICINA</span>
                </div>
                <h2 className="text-3xl font-bold mb-3">Consulte de onde estiver</h2>
                <p className="text-white/90 text-lg max-w-xl">Telemedicina segura e com qualidade de imagem HD. Prontuário digital, prescrição eletrônica e receita digital — tudo em um só lugar.</p>
              </div>
              <button
                onClick={() => { setSearchFilters(prev => ({ ...prev, consultationType: 'telemedicina' })); setView('search'); }}
                className="flex-shrink-0 px-8 py-4 bg-white text-[#007e65] rounded-full font-bold text-lg hover:bg-gray-100 transition-colors shadow-lg"
              >
                Agendar teleconsulta
              </button>
            </div>
          </div>
        </section>
      )}

      {/* For Clinics / SaaS CTA */}
      <section className="py-20 bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 text-white px-4 py-2 rounded-full text-sm font-medium mb-6">
            <Building2 size={16} />
            Para clínicas e hospitais
          </div>
          <h2 className="text-4xl font-bold text-white mb-4">
            Sua clínica na era digital
          </h2>
          <p className="text-gray-300 text-lg mb-8 max-w-2xl mx-auto">
            Gerencie médicos, agendamentos, prontuários, convênios e muito mais com a plataforma SaaS mais completa do mercado.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={() => setView('pricing')}
              className="px-8 py-4 bg-[#007e65] text-white rounded-full font-bold text-lg hover:bg-[#006354] transition-colors"
            >
              Ver planos e preços
            </button>
            <button
              onClick={() => { setRegisterType('admin'); setIsRegisterOpen(true); }}
              className="px-8 py-4 bg-white/10 border border-white/20 text-white rounded-full font-bold text-lg hover:bg-white/20 transition-colors"
            >
              Testar grátis por 14 dias
            </button>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">O que dizem nossos usuários</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { name: 'Maria Fernanda', role: 'Paciente', text: 'Agendei uma consulta com cardiologista em menos de 2 minutos. A telemedicina foi incrível, recebi minha receita digital na hora!', rating: 5 },
              { name: 'Dr. Renato Alves', role: 'Cardiologista', text: 'Minha agenda ficou 100% organizada. O sistema de prontuário eletrônico e o AI Scribe economizam horas do meu dia.', rating: 5 },
              { name: 'Clínica Esperança', role: 'Administradora', text: 'Aumentamos o faturamento em 40% no primeiro mês. O sistema de faturamento de convênios é excepcional.', rating: 5 },
            ].map((t, i) => (
              <div key={i} className="bg-gray-50 rounded-2xl p-6 border border-gray-100">
                <div className="flex items-center gap-1 mb-3">
                  {Array.from({ length: t.rating }).map((_, j) => (
                    <Star key={j} size={16} className="text-yellow-400 fill-yellow-400" />
                  ))}
                </div>
                <p className="text-gray-700 mb-4 italic">"{t.text}"</p>
                <div>
                  <p className="font-semibold text-gray-900">{t.name}</p>
                  <p className="text-sm text-gray-500">{t.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer onNavigate={handleNavigate} onLegalClick={setLegalModal} />

      {/* Modals */}
      {isLoginOpen && (
        <Login
          onClose={() => setIsLoginOpen(false)}
          onRegisterClick={(type) => { setIsLoginOpen(false); setRegisterType(type); setIsRegisterOpen(true); }}
        />
      )}
      {isRegisterOpen && (
        <Register
          type={registerType || 'patient'}
          onClose={() => setIsRegisterOpen(false)}
          onLoginClick={() => { setIsRegisterOpen(false); setIsLoginOpen(true); }}
        />
      )}
      {selectedDoctorProfile && (
        <DoctorProfile
          doctor={selectedDoctorProfile}
          onBook={handleBookingOpen}
          onClose={() => setSelectedDoctorProfile(null)}
          user={user}
        />
      )}
      {isBookingOpen && selectedDoctor && (
        <BookingModal
          doctor={selectedDoctor}
          user={user}
          userProfile={userProfile}
          onClose={() => { setIsBookingOpen(false); setSelectedDoctor(null); }}
          onPayment={handlePayment}
        />
      )}
      {isAIOpen && <AIConsultant onClose={() => setIsAIOpen(false)} userProfile={userProfile} />}
      {isExamBookingOpen && selectedLab && (
        <ExamBookingModal
          lab={selectedLab}
          user={user}
          userProfile={userProfile}
          onClose={() => { setIsExamBookingOpen(false); setSelectedLab(null); }}
          onPayment={handlePayment}
        />
      )}
      {isExamTrackingOpen && selectedExamBooking && (
        <ExamTracking
          booking={selectedExamBooking}
          onClose={() => setIsExamTrackingOpen(false)}
        />
      )}
      {isCheckoutOpen && checkoutData && (
        <CheckoutModal
          amount={checkoutData.amount}
          title={checkoutData.title}
          subtitle={checkoutData.subtitle}
          onSuccess={() => { checkoutData.onSuccess(); setIsCheckoutOpen(false); }}
          onClose={() => setIsCheckoutOpen(false)}
        />
      )}
      {isProModalOpen && (
        <ProfessionalModal
          onClose={() => setIsProModalOpen(false)}
          onRegister={() => { setIsProModalOpen(false); setRegisterType('doctor'); setIsRegisterOpen(true); }}
        />
      )}
      {legalModal && <LegalModal type={legalModal} onClose={() => setLegalModal(null)} />}
      {isHistoryOpen && user && (
        <MedicalHistoryModal user={user} onClose={() => setIsHistoryOpen(false)} />
      )}
      {isReviewOpen && selectedAppointment && (
        <ReviewModal appointment={selectedAppointment} user={user!} onClose={() => setIsReviewOpen(false)} />
      )}
      {activeCall && (
        <TeleconsultationRoom appointment={activeCall} user={user!} onClose={() => setActiveCall(null)} />
      )}
      {activeChat && (
        <ChatRoom appointment={activeChat} user={user!} userProfile={userProfile} onClose={() => setActiveChat(null)} />
      )}
      {isAppointmentTrackingOpen && trackingAppointment && (
        <AppointmentTracking appointment={trackingAppointment} onClose={() => setIsAppointmentTrackingOpen(false)} />
      )}
    </div>
  );
}
