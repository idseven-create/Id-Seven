export interface Specialty {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  comment: string;
  date: string;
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
  imageUrl: string;
  bio: string;
  education?: string[];
  experience?: string[];
  languages?: string[];
  services: string[];
  availability: string[];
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
}

export interface Appointment {
  id: string;
  tenantId: string;
  doctorId: string;
  doctorName: string;
  clinicId?: string;
  clinicName?: string;
  date: string;
  time: string;
  patientName: string;
  patientEmail: string;
  patientUid: string;
  status: 'pending' | 'confirmed' | 'arrived' | 'in_progress' | 'completed' | 'cancelled';
  specialtyName?: string;
  reason?: string;
  paymentStatus: 'paid' | 'unpaid';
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
  medicationSchedules?: string[]; // IDs of MedicationSchedule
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
  clinicId?: string; // For staff/doctors linked to a specific unit
  createdAt: any;
  plan?: 'free' | 'pro' | 'premium';
  subscriptionStatus?: 'active' | 'past_due' | 'canceled' | 'incomplete';
  stripeCustomerId?: string;
  // EHR Fields
  bloodType?: string;
  allergies?: string[];
  medications?: string[];
  height?: number;
  weight?: number;
  weightHistory?: { date: string, value: number }[];
  birthDate?: string;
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
  frequency: string; // e.g., "8/8h"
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
  conduct: string;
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
