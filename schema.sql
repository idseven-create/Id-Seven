-- ==========================================
-- MASTER DATABASE (idmedic_master)
-- ==========================================

CREATE TABLE tenants (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    hostname VARCHAR(255) UNIQUE NOT NULL,
    db_config JSONB NOT NULL, -- { host, port, user, password, database }
    branding JSONB, -- { name, logoUrl, faviconUrl, primaryColor, secondaryColor }
    modules JSONB DEFAULT '{"telemedicine": true, "exams": true}'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Example Insert:
-- INSERT INTO tenants (name, hostname, db_config, branding) 
-- VALUES ('Clínica Sorriso', 'sorriso.idmedic.com', '{"host": "localhost", "database": "idmedic_sorriso", "user": "postgres"}', '{"name": "Sorriso Med", "primaryColor": "#10b981"}');


-- ==========================================
-- TENANT DATABASE (idmedic_tenant_x)
-- ==========================================

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    uid VARCHAR(255) UNIQUE NOT NULL, -- Firebase Auth UID
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    role VARCHAR(50) DEFAULT 'patient',
    clinic_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE appointments (
    id SERIAL PRIMARY KEY,
    patient_uid VARCHAR(255) REFERENCES users(uid),
    doctor_name VARCHAR(255) NOT NULL,
    specialty VARCHAR(255) NOT NULL,
    date DATE NOT NULL,
    time TIME NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    type VARCHAR(50) DEFAULT 'presential',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE exam_bookings (
    id SERIAL PRIMARY KEY,
    patient_uid VARCHAR(255) REFERENCES users(uid),
    exam_type VARCHAR(255) NOT NULL,
    lab_name VARCHAR(255) NOT NULL,
    date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'scheduled',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
