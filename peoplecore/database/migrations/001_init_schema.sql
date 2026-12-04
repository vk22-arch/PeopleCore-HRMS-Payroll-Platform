-- PeopleCore HRMS PostgreSQL Schema (Assessment 03)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(24) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  cost_center VARCHAR(32) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE employees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_code VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  role VARCHAR(32) NOT NULL CHECK (role IN ('EMPLOYEE', 'MANAGER', 'HR_OFFICER', 'PAYROLL_SPECIALIST', 'ADMIN')),
  department_id UUID NOT NULL REFERENCES departments(id),
  manager_id UUID REFERENCES employees(id) ON DELETE SET NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
  hire_date DATE NOT NULL,
  termination_date DATE,
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ONBOARDING', 'ACTIVE', 'SUSPENDED', 'OFFBOARDED')),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_employees_manager_id ON employees(manager_id);
CREATE INDEX idx_employees_department_id ON employees(department_id);
CREATE INDEX idx_employees_status ON employees(status);

CREATE TABLE shifts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(80) NOT NULL UNIQUE,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  overnight BOOLEAN NOT NULL DEFAULT FALSE,
  grace_minutes INT NOT NULL DEFAULT 15 CHECK (grace_minutes >= 0)
);

CREATE TABLE attendance_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  shift_id UUID REFERENCES shifts(id),
  event_type VARCHAR(16) NOT NULL CHECK (event_type IN ('CLOCK_IN', 'CLOCK_OUT', 'CORRECTION')),
  occurred_at TIMESTAMPTZ NOT NULL,
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_attendance_emp_time ON attendance_events(employee_id, occurred_at DESC);

CREATE TABLE leave_types (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(24) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  is_paid BOOLEAN NOT NULL DEFAULT TRUE,
  annual_allowance_days NUMERIC(5,2) NOT NULL DEFAULT 15.00
);

CREATE TABLE leave_balances (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  leave_type_id UUID NOT NULL REFERENCES leave_types(id),
  year INT NOT NULL,
  allocated_days NUMERIC(6,2) NOT NULL CHECK (allocated_days >= 0),
  used_days NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (used_days >= 0),
  UNIQUE (employee_id, leave_type_id, year)
);

CREATE TABLE leave_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  leave_type_id UUID NOT NULL REFERENCES leave_types(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL CHECK (end_date >= start_date),
  days_count NUMERIC(6,2) NOT NULL CHECK (days_count > 0),
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  approver_id UUID REFERENCES employees(id),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_leave_requests_emp_dates ON leave_requests(employee_id, start_date, end_date);

CREATE TABLE salary_components (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  base_salary NUMERIC(12,2) NOT NULL CHECK (base_salary >= 0),
  housing_allowance NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (housing_allowance >= 0),
  transport_allowance NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (transport_allowance >= 0),
  tax_rate_pct NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (tax_rate_pct >= 0 AND tax_rate_pct <= 100),
  social_security_pct NUMERIC(5,2) NOT NULL DEFAULT 5.00 CHECK (social_security_pct >= 0 AND social_security_pct <= 100),
  overtime_rate_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.50 CHECK (overtime_rate_multiplier >= 1.00),
  currency VARCHAR(8) NOT NULL DEFAULT 'USD',
  effective_from DATE NOT NULL,
  effective_to DATE,
  UNIQUE (employee_id, effective_from)
);

CREATE TABLE payroll_periods (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  period_code VARCHAR(32) NOT NULL UNIQUE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL CHECK (end_date >= start_date),
  pay_date DATE NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'LOCKED', 'PAID'))
);

CREATE TABLE payroll_runs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  period_id UUID NOT NULL REFERENCES payroll_periods(id),
  idempotency_key VARCHAR(128) NOT NULL,
  payload_hash VARCHAR(128) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('PROCESSING', 'COMPLETED', 'FAILED')),
  total_gross NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_deductions NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_net NUMERIC(14,2) NOT NULL DEFAULT 0,
  created_by UUID REFERENCES employees(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (period_id, idempotency_key)
);

CREATE TABLE payslips (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payroll_run_id UUID NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  period_id UUID NOT NULL REFERENCES payroll_periods(id),
  employee_id UUID NOT NULL REFERENCES employees(id),
  gross_pay NUMERIC(12,2) NOT NULL,
  overtime_pay NUMERIC(12,2) NOT NULL DEFAULT 0,
  unpaid_leave_deduction NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_deduction NUMERIC(12,2) NOT NULL DEFAULT 0,
  social_deduction NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_deductions NUMERIC(12,2) NOT NULL,
  net_pay NUMERIC(12,2) NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'USD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (period_id, employee_id)
);

CREATE TABLE performance_reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  reviewer_id UUID NOT NULL REFERENCES employees(id),
  cycle_label VARCHAR(40) NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE employee_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  doc_type VARCHAR(40) NOT NULL,
  file_key VARCHAR(255) NOT NULL,
  sensitivity VARCHAR(24) NOT NULL DEFAULT 'INTERNAL' CHECK (sensitivity IN ('PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'PAYROLL_RESTRICTED')),
  uploaded_by UUID REFERENCES employees(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id VARCHAR(64),
  actor_id UUID REFERENCES employees(id),
  actor_role VARCHAR(32),
  action VARCHAR(80) NOT NULL,
  resource_type VARCHAR(64) NOT NULL,
  resource_id VARCHAR(128),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_actor_time ON audit_logs(actor_id, created_at DESC);
