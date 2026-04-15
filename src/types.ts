export interface Specialty {
  id: string;
  name: string;
  icon: string;
  description: string;
  category?: string;
  avgPrice?: number;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  comment: string;
  date: string;
  isVerified?: boolean;
  response?: string;
  responseDate?: string;
}

export interface Doctor {
  id: string;
  name: string;
  specialtyId: string;
  specialtyName: string;
  clinicIds: string[];
  clinicNames: string[];
  location: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  rating: number;
  reviewCount: number;
  price: number;
  teleconsultationPrice?: number;
  imageUrl: string;
  coverUrl?: string;
  bio: string;
  crm?: string;
  crmState?: string;
  education?: string[];
  experience?: string[];
  languages?: string[];
  services: string[];
  availability: string[];
  acceptsInsurance?: boolean;
  insurancePlans?: string[];
  isVerified?: boolean;
  gender?: string;
  subSpecialties?: string[];
  appointmentDuration?: number;
}

export interface Clinic {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  coordinates: { lat: number; lng: number };
  phone: string;
  imageUrl: string;
  description?: string;
  openingHours?: Record<string, string>;
  email?: string;
  website?: string;
}

export interface Appointment {
  id: string;
  tenantId: string;
  doctorId: string;
  doctorName: string;
  doctorUid?: string;
  clinicId?: string;
  clinicName?: string;
  date: string;
  time: string;
  patientName: string;
  patientEmail: string;
  patientUid: string;
  patientPhone?: string;
  status: 'pending' | 'confirmed' | 'arrived' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  specialtyName?: string;
  reason?: string;
  notes?: string;
  paymentStatus: 'paid' | 'unpaid' | 'refunded';
  price: number;
  teleconsultationLink?: string;
  reviewId?: string;
  medicalNotes?: string;
  protocolNumber?: string;
  priority?: 'normal' | 'preferential' | 'emergency';
  priorityColor?: string;
  roomNumber?: string;
  consultationType?: 'presencial' | 'telemedicina';
  estimatedDuration?: number;
  trackingHistory?: {
    status: string;
    timestamp: any;
    message: string;
  }[];
  prescriptions?: string[];
  medicationSchedules?: string[];
  digitalSignature?: {
    signedAt: any;
    hash: string;
    doctorName: string;
  };
  billing?: {
    insuranceName?: string;
    insuranceId?: string;
    ansCode?: string;
    tussCode?: string;
    value?: number;
    guideNumber?: string;
    status: 'pending' | 'submitted' | 'paid' | 'denied';
  };
  rndsSyncStatus?: {
    status: 'synced' | 'pending' | 'failed';
    syncedAt?: any;
    documentId?: string;
  };
  createdAt: any;
}

export type UserRole = 'patient' | 'admin' | 'doctor' | 'staff';

export interface UserProfile {
  uid: string;
  tenantId: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  requestedRole?: 'doctor' | 'staff' | 'clinic' | null;
  status?: 'pending_approval' | 'approved' | 'rejected';
  clinicId?: string;
  createdAt: any;
  updatedAt?: any;
  plan?: 'free' | 'pro' | 'premium';
  subscriptionStatus?: 'active' | 'past_due' | 'canceled' | 'incomplete';
  stripeCustomerId?: string;
  // EHR Fields
  bloodType?: string;
  allergies?: string[];
  medications?: string[];
  height?: number;
  weight?: number;
  weightHistory?: { date: string; value: number }[];
  birthDate?: string;
  cpf?: string;
  gender?: string;
  avatarUrl?: string;
  address?: {
    street?: string;
    number?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
    zip?: string;
  };
}

export interface Template {
  id: string;
  doctorId: string;
  title: string;
  content: string;
  type: 'prescription' | 'certificate' | 'exam_request';
}

export interface MedicationLog {
  time: string;
  taken: boolean;
  takenAt?: any;
}

export interface MedicationSchedule {
  id: string;
  appointmentId: string;
  patientUid: string;
  doctorName: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  startDate: string;
  logs: MedicationLog[];
  active: boolean;
}

export interface Lab {
  id: string;
  name: string;
  location: string;
  coordinates: { lat: number; lng: number };
  rating: number;
  imageUrl: string;
}

export interface ExamBooking {
  id: string;
  tenantId: string;
  labId: string;
  labName: string;
  examType: string;
  date: string;
  time: string;
  patientName: string;
  patientUid: string;
  patientWhatsapp: string;
  status: 'scheduled' | 'preparing' | 'arrived' | 'in_progress' | 'completed' | 'results_ready';
  paymentStatus: 'paid' | 'unpaid';
  price: number;
  protocolNumber: string;
  priority: 'normal' | 'preferential' | 'urgent';
  estimatedDuration: string;
  roomNumber: string;
  resultUrl?: string;
  resultDate?: any;
  trackingHistory: {
    status: string;
    timestamp: any;
    message: string;
  }[];
  createdAt: any;
}

export interface MedicalRecord {
  id: string;
  tenantId: string;
  patientUid: string;
  doctorId: string;
  doctorName: string;
  appointmentId: string;
  date: string;
  anamnesis: string;
  physicalExam: string;
  diagnosis: string;
  icdCode?: string;
  conduct: string;
  prescriptions?: any[];
  examRequests?: any[];
  rndsSyncStatus?: {
    status: 'synced' | 'pending' | 'failed';
    syncedAt?: any;
    documentId?: string;
  };
  createdAt: any;
}

export interface Prescription {
  id: string;
  tenantId: string;
  patientUid: string;
  doctorId: string;
  doctorName: string;
  appointmentId: string;
  date: string;
  medications: {
    name: string;
    dosage: string;
    instructions: string;
  }[];
  notes?: string;
  digitalSignature?: {
    signedAt: any;
    hash: string;
  };
  rndsSyncStatus?: {
    status: 'synced' | 'pending' | 'failed';
    syncedAt?: any;
    documentId?: string;
  };
  createdAt: any;
}

export interface ClinicConfig {
  clinicId: string;
  name: string;
  logoUrl?: string;
  faviconUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  hostname?: string;
  modules?: Record<string, boolean>;
  updatedAt: any;
}

export interface AuditLog {
  id: string;
  tenantId: string;
  userId: string;
  userName: string;
  action: string;
  resourceId: string;
  resourceType: 'medical_record' | 'prescription' | 'appointment' | 'user_profile';
  details: string;
  ipAddress?: string;
  createdAt: any;
}

export interface SaasPlan {
  id: string;
  name: string;
  price: number;
  yearlyPrice: number;
  description: string;
  color: string;
  badge?: string;
  features: string[];
  notIncluded: string[];
}

export interface SearchFilters {
  specialty: string;
  location: string;
  date?: string;
  consultationType?: 'presencial' | 'telemedicina' | 'all';
  insurance?: string;
  maxPrice?: number;
  minRating?: number;
  gender?: string;
  sortBy?: 'rating' | 'price_asc' | 'price_desc' | 'reviews';
}
