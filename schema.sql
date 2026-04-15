-- ==========================================
-- IDMedic - Complete SaaS Multi-Tenant Schema
-- ==========================================

-- ==========================================
-- MASTER DATABASE (idmedic_master)
-- ==========================================

CREATE TABLE IF NOT EXISTS tenants (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    hostname VARCHAR(255) UNIQUE NOT NULL,
    db_config JSONB NOT NULL,
    branding JSONB DEFAULT '{"name": "IDMedic", "primaryColor": "#007e65"}'::jsonb,
    modules JSONB DEFAULT '{"telemedicine": true, "exams": true, "ai_scribe": true, "billing": true}'::jsonb,
    plan VARCHAR(50) DEFAULT 'free', -- free, starter, pro, enterprise
    plan_status VARCHAR(50) DEFAULT 'active',
    stripe_customer_id VARCHAR(255),
    stripe_subscription_id VARCHAR(255),
    owner_email VARCHAR(255),
    max_doctors INT DEFAULT 5,
    max_appointments_per_month INT DEFAULT 100,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- TENANT DATABASE (idmedic_tenant_x)
-- ==========================================

-- Users (patients, doctors, staff, admins)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    uid VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(30),
    role VARCHAR(50) DEFAULT 'patient', -- patient, doctor, staff, admin
    cpf VARCHAR(20),
    birth_date DATE,
    gender VARCHAR(20),
    avatar_url TEXT,
    address JSONB, -- { street, number, neighborhood, city, state, zip }
    blood_type VARCHAR(10),
    allergies TEXT[],
    medications TEXT[],
    height DECIMAL(5,2),
    weight DECIMAL(5,2),
    plan VARCHAR(50) DEFAULT 'free',
    subscription_status VARCHAR(50) DEFAULT 'active',
    stripe_customer_id VARCHAR(255),
    status VARCHAR(50) DEFAULT 'active', -- active, pending_approval, suspended
    requested_role VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Specialties
CREATE TABLE IF NOT EXISTS specialties (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE,
    icon VARCHAR(100),
    description TEXT,
    category VARCHAR(100),
    avg_price DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Clinics / Units
CREATE TABLE IF NOT EXISTS clinics (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100),
    cnpj VARCHAR(20),
    address JSONB NOT NULL,
    phone VARCHAR(30),
    email VARCHAR(255),
    website VARCHAR(255),
    logo_url TEXT,
    cover_url TEXT,
    description TEXT,
    coordinates JSONB, -- { lat, lng }
    opening_hours JSONB,
    rating DECIMAL(3,2) DEFAULT 0,
    review_count INT DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Doctors
CREATE TABLE IF NOT EXISTS doctors (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id),
    uid VARCHAR(255) REFERENCES users(uid),
    name VARCHAR(255) NOT NULL,
    crm VARCHAR(50),
    crm_state VARCHAR(5),
    specialty_id INT REFERENCES specialties(id),
    specialty_name VARCHAR(255),
    sub_specialties TEXT[],
    clinic_ids INT[],
    bio TEXT,
    education JSONB, -- [{ institution, degree, year }]
    experience JSONB, -- [{ place, role, period }]
    languages TEXT[],
    services TEXT[],
    avatar_url TEXT,
    cover_url TEXT,
    rating DECIMAL(3,2) DEFAULT 0,
    review_count INT DEFAULT 0,
    consultation_price DECIMAL(10,2),
    teleconsultation_price DECIMAL(10,2),
    accepts_insurance BOOLEAN DEFAULT false,
    insurance_plans TEXT[],
    appointment_duration INT DEFAULT 30, -- minutes
    buffer_time INT DEFAULT 10, -- minutes between appointments
    is_active BOOLEAN DEFAULT true,
    is_verified BOOLEAN DEFAULT false,
    gender VARCHAR(20),
    coordinates JSONB,
    location VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Doctor availability schedules
CREATE TABLE IF NOT EXISTS doctor_schedules (
    id SERIAL PRIMARY KEY,
    doctor_id INT REFERENCES doctors(id),
    clinic_id INT REFERENCES clinics(id),
    day_of_week INT NOT NULL, -- 0=Sun, 1=Mon, ..., 6=Sat
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    slot_duration INT DEFAULT 30, -- minutes
    is_teleconsultation BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Doctor blocked time slots
CREATE TABLE IF NOT EXISTS doctor_blocked_slots (
    id SERIAL PRIMARY KEY,
    doctor_id INT REFERENCES doctors(id),
    blocked_date DATE NOT NULL,
    start_time TIME,
    end_time TIME,
    reason VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Appointments
CREATE TABLE IF NOT EXISTS appointments (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(255),
    patient_id INT REFERENCES users(id),
    patient_uid VARCHAR(255) REFERENCES users(uid),
    patient_name VARCHAR(255) NOT NULL,
    patient_email VARCHAR(255),
    patient_phone VARCHAR(30),
    doctor_id INT REFERENCES doctors(id),
    doctor_uid VARCHAR(255),
    doctor_name VARCHAR(255) NOT NULL,
    clinic_id INT REFERENCES clinics(id),
    clinic_name VARCHAR(255),
    specialty_id INT REFERENCES specialties(id),
    specialty_name VARCHAR(255),
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    duration INT DEFAULT 30, -- minutes
    consultation_type VARCHAR(50) DEFAULT 'presencial', -- presencial, telemedicina
    status VARCHAR(50) DEFAULT 'pending', -- pending, confirmed, arrived, in_progress, completed, cancelled, no_show
    reason TEXT,
    notes TEXT,
    price DECIMAL(10,2),
    payment_status VARCHAR(50) DEFAULT 'unpaid', -- unpaid, paid, refunded
    payment_method VARCHAR(50),
    stripe_payment_intent_id VARCHAR(255),
    teleconsultation_link TEXT,
    room_number VARCHAR(20),
    priority VARCHAR(50) DEFAULT 'normal', -- normal, preferential, emergency
    protocol_number VARCHAR(50),
    insurance_name VARCHAR(255),
    insurance_id VARCHAR(255),
    ans_code VARCHAR(50),
    tuss_code VARCHAR(50),
    review_id INT,
    medical_record_id INT,
    tracking_history JSONB DEFAULT '[]'::jsonb,
    digital_signature JSONB,
    rnds_sync_status JSONB,
    billing JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Medical Records (Prontuários)
CREATE TABLE IF NOT EXISTS medical_records (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(255),
    appointment_id INT REFERENCES appointments(id),
    patient_id INT REFERENCES users(id),
    patient_uid VARCHAR(255),
    doctor_id INT REFERENCES doctors(id),
    doctor_uid VARCHAR(255),
    doctor_name VARCHAR(255),
    record_date DATE NOT NULL,
    anamnesis TEXT,
    physical_exam TEXT,
    diagnosis TEXT,
    icd_code VARCHAR(20),
    conduct TEXT,
    prescriptions JSONB DEFAULT '[]'::jsonb,
    exam_requests JSONB DEFAULT '[]'::jsonb,
    attachments JSONB DEFAULT '[]'::jsonb,
    digital_signature JSONB,
    rnds_sync_status JSONB,
    is_confidential BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Prescriptions
CREATE TABLE IF NOT EXISTS prescriptions (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(255),
    appointment_id INT REFERENCES appointments(id),
    medical_record_id INT REFERENCES medical_records(id),
    patient_id INT REFERENCES users(id),
    patient_uid VARCHAR(255),
    doctor_id INT REFERENCES doctors(id),
    doctor_name VARCHAR(255),
    prescription_date DATE NOT NULL,
    medications JSONB NOT NULL, -- [{ name, dosage, instructions, duration }]
    notes TEXT,
    digital_signature JSONB,
    is_controlled BOOLEAN DEFAULT false,
    rnds_sync_status JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Reviews and Ratings
CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(255),
    appointment_id INT REFERENCES appointments(id),
    patient_id INT REFERENCES users(id),
    patient_uid VARCHAR(255),
    patient_name VARCHAR(255),
    doctor_id INT REFERENCES doctors(id),
    clinic_id INT REFERENCES clinics(id),
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    response TEXT, -- Doctor response
    response_date TIMESTAMP,
    is_anonymous BOOLEAN DEFAULT false,
    is_verified BOOLEAN DEFAULT true,
    is_published BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Labs
CREATE TABLE IF NOT EXISTS labs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    cnpj VARCHAR(20),
    address JSONB,
    phone VARCHAR(30),
    email VARCHAR(255),
    logo_url TEXT,
    coordinates JSONB,
    services TEXT[],
    rating DECIMAL(3,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Exam Bookings
CREATE TABLE IF NOT EXISTS exam_bookings (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(255),
    patient_id INT REFERENCES users(id),
    patient_uid VARCHAR(255),
    patient_name VARCHAR(255) NOT NULL,
    lab_id INT REFERENCES labs(id),
    lab_name VARCHAR(255),
    exam_type VARCHAR(255) NOT NULL,
    exam_date DATE NOT NULL,
    exam_time TIME,
    status VARCHAR(50) DEFAULT 'scheduled',
    payment_status VARCHAR(50) DEFAULT 'unpaid',
    price DECIMAL(10,2),
    protocol_number VARCHAR(50),
    result_url TEXT,
    result_date TIMESTAMP,
    tracking_history JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(255),
    user_uid VARCHAR(255),
    type VARCHAR(100), -- appointment_reminder, appointment_confirmed, etc.
    title VARCHAR(255),
    message TEXT,
    data JSONB,
    is_read BOOLEAN DEFAULT false,
    channel VARCHAR(50) DEFAULT 'push', -- push, email, sms, whatsapp
    sent_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    tenant_id VARCHAR(255),
    user_uid VARCHAR(255),
    user_name VARCHAR(255),
    action VARCHAR(255),
    resource_id VARCHAR(255),
    resource_type VARCHAR(100),
    details TEXT,
    ip_address VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Medication Schedules
CREATE TABLE IF NOT EXISTS medication_schedules (
    id SERIAL PRIMARY KEY,
    appointment_id INT REFERENCES appointments(id),
    patient_uid VARCHAR(255),
    doctor_name VARCHAR(255),
    medication_name VARCHAR(255) NOT NULL,
    dosage VARCHAR(100),
    frequency VARCHAR(100),
    duration_days INT,
    start_date DATE,
    logs JSONB DEFAULT '[]'::jsonb,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Chat Messages
CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    appointment_id INT REFERENCES appointments(id),
    sender_uid VARCHAR(255),
    sender_name VARCHAR(255),
    sender_role VARCHAR(50),
    message TEXT NOT NULL,
    attachments JSONB DEFAULT '[]'::jsonb,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_uid);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor ON appointments(doctor_uid);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
CREATE INDEX IF NOT EXISTS idx_appointments_tenant ON appointments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_medical_records_patient ON medical_records(patient_uid);
CREATE INDEX IF NOT EXISTS idx_reviews_doctor ON reviews(doctor_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_uid);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant ON audit_logs(tenant_id);
