-- ==============================================================================
-- PRO DESK GEOMAK - PostgreSQL Database Schema (Production Ready)
-- Database: geomak_db
-- Active Tables: employees, visa_records, insurance_policies, trade_licenses,
--                tasks, documents, activities, app_settings
-- ==============================================================================

CREATE TABLE IF NOT EXISTS employees (
  id VARCHAR(64) PRIMARY KEY,
  employee_id VARCHAR(32) NOT NULL UNIQUE,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL DEFAULT '',
  email VARCHAR(191) NOT NULL DEFAULT '',
  phone VARCHAR(50) DEFAULT '',
  department VARCHAR(100) DEFAULT 'Administration',
  designation VARCHAR(100) DEFAULT 'Staff',
  nationality VARCHAR(100) DEFAULT 'UAE',
  join_date VARCHAR(50) NOT NULL,
  status VARCHAR(50) DEFAULT 'Active',
  date_of_birth VARCHAR(50) DEFAULT NULL,
  gender VARCHAR(20) DEFAULT 'Male',
  marital_status VARCHAR(30) DEFAULT 'Single',
  emergency_contact_name VARCHAR(150) DEFAULT NULL,
  emergency_contact_phone VARCHAR(50) DEFAULT NULL,
  passport_number VARCHAR(50) DEFAULT NULL,
  passport_issue_date VARCHAR(50) DEFAULT NULL,
  passport_expiry VARCHAR(50) DEFAULT NULL,
  passport_issue_country VARCHAR(100) DEFAULT NULL,
  passport_place_of_birth VARCHAR(150) DEFAULT NULL,
  visa_number VARCHAR(50) DEFAULT NULL,
  visa_type VARCHAR(50) DEFAULT 'Employment',
  visa_issue_date VARCHAR(50) DEFAULT NULL,
  visa_expiry VARCHAR(50) DEFAULT NULL,
  visa_sponsor VARCHAR(150) DEFAULT NULL,
  visa_uid_number VARCHAR(50) DEFAULT NULL,
  visa_file_number VARCHAR(50) DEFAULT NULL,
  visa_status VARCHAR(50) DEFAULT 'Active',
  emirates_id VARCHAR(50) DEFAULT NULL,
  emirates_id_issue_date VARCHAR(50) DEFAULT NULL,
  emirates_id_expiry VARCHAR(50) DEFAULT NULL,
  labour_card_number VARCHAR(50) DEFAULT NULL,
  labour_card_issue_date VARCHAR(50) DEFAULT NULL,
  labour_card_expiry VARCHAR(50) DEFAULT NULL,
  labour_card_personal_number VARCHAR(50) DEFAULT NULL,
  trade_license_number VARCHAR(100) DEFAULT NULL,
  trade_license_name VARCHAR(255) DEFAULT NULL,
  trade_license_authority VARCHAR(150) DEFAULT NULL,
  trade_license_issue_date VARCHAR(50) DEFAULT NULL,
  trade_license_expiry VARCHAR(50) DEFAULT NULL,
  trade_license_type VARCHAR(50) DEFAULT 'Trade License',
  health_insurance_provider VARCHAR(150) DEFAULT NULL,
  health_insurance_policy_number VARCHAR(100) DEFAULT NULL,
  health_insurance_plan_type VARCHAR(50) DEFAULT 'Basic',
  health_insurance_start_date VARCHAR(50) DEFAULT NULL,
  health_insurance_end_date VARCHAR(50) DEFAULT NULL,
  health_insurance_card_number VARCHAR(100) DEFAULT NULL,
  health_insurance_members INT DEFAULT 1,
  tenancy_contract_number VARCHAR(100) DEFAULT NULL,
  tenancy_landlord_name VARCHAR(255) DEFAULT NULL,
  tenancy_property_address VARCHAR(255) DEFAULT NULL,
  tenancy_start_date VARCHAR(50) DEFAULT NULL,
  tenancy_end_date VARCHAR(50) DEFAULT NULL,
  tenancy_ejari_number VARCHAR(100) DEFAULT NULL,
  tenancy_annual_rent VARCHAR(50) DEFAULT NULL,
  vehicle_plate_number VARCHAR(50) DEFAULT NULL,
  vehicle_make VARCHAR(100) DEFAULT NULL,
  vehicle_model VARCHAR(100) DEFAULT NULL,
  vehicle_year VARCHAR(20) DEFAULT NULL,
  vehicle_color VARCHAR(50) DEFAULT NULL,
  vehicle_chassis_number VARCHAR(100) DEFAULT NULL,
  vehicle_registration_expiry VARCHAR(50) DEFAULT NULL,
  vehicle_insurance_expiry VARCHAR(50) DEFAULT NULL,
  vehicle_mulkiya_number VARCHAR(100) DEFAULT NULL,
  iloe_expiry VARCHAR(50) DEFAULT NULL,
  avatar VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_emp_department ON employees(department);
CREATE INDEX IF NOT EXISTS idx_emp_status ON employees(status);

CREATE TABLE IF NOT EXISTS visa_records (
  id VARCHAR(64) PRIMARY KEY,
  employee_id VARCHAR(64) NOT NULL,
  employee_name VARCHAR(255) NOT NULL,
  visa_type VARCHAR(100) DEFAULT 'Employment Visa',
  visa_number VARCHAR(100) NOT NULL DEFAULT '',
  issue_date VARCHAR(50) NOT NULL DEFAULT '',
  expiry_date VARCHAR(50) NOT NULL DEFAULT '',
  status VARCHAR(50) DEFAULT 'Active',
  sponsor_entity VARCHAR(255) DEFAULT 'GeoMak',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_visa_emp_id ON visa_records(employee_id);
CREATE INDEX IF NOT EXISTS idx_visa_expiry ON visa_records(expiry_date);
CREATE INDEX IF NOT EXISTS idx_visa_status ON visa_records(status);

CREATE TABLE IF NOT EXISTS insurance_policies (
  id VARCHAR(64) PRIMARY KEY,
  employee_id VARCHAR(64) NOT NULL,
  employee_name VARCHAR(255) NOT NULL,
  provider VARCHAR(150) NOT NULL DEFAULT 'Daman (National Health Insurance Company)',
  policy_number VARCHAR(100) NOT NULL DEFAULT '',
  plan_type VARCHAR(100) DEFAULT 'Comprehensive',
  start_date VARCHAR(50) NOT NULL DEFAULT '',
  end_date VARCHAR(50) NOT NULL DEFAULT '',
  premium DOUBLE PRECISION DEFAULT 0.00,
  status VARCHAR(50) DEFAULT 'Active',
  members INT DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ins_emp_id ON insurance_policies(employee_id);
CREATE INDEX IF NOT EXISTS idx_ins_end_date ON insurance_policies(end_date);
CREATE INDEX IF NOT EXISTS idx_ins_status ON insurance_policies(status);

CREATE TABLE IF NOT EXISTS trade_licenses (
  id VARCHAR(64) PRIMARY KEY,
  license_name VARCHAR(255) NOT NULL,
  license_number VARCHAR(100) NOT NULL,
  type VARCHAR(100) DEFAULT 'Commercial',
  issuing_authority VARCHAR(150) DEFAULT 'Department of Economy and Tourism (DET)',
  issue_date VARCHAR(50) NOT NULL DEFAULT '',
  expiry_date VARCHAR(50) NOT NULL,
  status VARCHAR(50) DEFAULT 'Active',
  entity VARCHAR(255) DEFAULT 'GeoMak',
  cost DOUBLE PRECISION DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_lic_number ON trade_licenses(license_number);
CREATE INDEX IF NOT EXISTS idx_lic_expiry ON trade_licenses(expiry_date);
CREATE INDEX IF NOT EXISTS idx_lic_status ON trade_licenses(status);

CREATE TABLE IF NOT EXISTS tasks (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT DEFAULT NULL,
  assigned_to VARCHAR(150) NOT NULL DEFAULT '',
  start_date VARCHAR(50) DEFAULT NULL,
  due_date VARCHAR(50) NOT NULL,
  priority VARCHAR(50) DEFAULT 'Medium',
  status VARCHAR(50) DEFAULT 'To Do',
  category VARCHAR(100) DEFAULT 'Administrative',
  created_date VARCHAR(50) NOT NULL DEFAULT '',
  employee_id VARCHAR(64) DEFAULT NULL,
  employee_name VARCHAR(255) DEFAULT NULL,
  document_type VARCHAR(100) DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_task_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_task_due ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_task_priority ON tasks(priority);
CREATE INDEX IF NOT EXISTS idx_task_emp ON tasks(employee_id);

CREATE TABLE IF NOT EXISTS documents (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  type VARCHAR(100) NOT NULL DEFAULT 'Other',
  related_to VARCHAR(255) NOT NULL DEFAULT 'General Corporate',
  related_entity_id VARCHAR(64) DEFAULT '',
  issue_date VARCHAR(50) NOT NULL DEFAULT '',
  expiry_date VARCHAR(50) NOT NULL,
  status VARCHAR(50) DEFAULT 'Valid',
  reference_number VARCHAR(100) DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_doc_expiry ON documents(expiry_date);

CREATE TABLE IF NOT EXISTS activities (
  id VARCHAR(64) PRIMARY KEY,
  action VARCHAR(100) NOT NULL,
  entity VARCHAR(255) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  "user" VARCHAR(150) NOT NULL DEFAULT 'Admin User',
  timestamp VARCHAR(64) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS app_settings (
  key VARCHAR(120) PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
