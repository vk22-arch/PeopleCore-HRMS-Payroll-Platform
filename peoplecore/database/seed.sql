-- Synthetic Seed Data for PeopleCore HRMS
INSERT INTO departments (id, code, name, cost_center) VALUES
  ('11111111-1111-1111-1111-111111111111', 'ENG', 'Engineering', 'CC-100'),
  ('22222222-2222-2222-2222-222222222222', 'HR', 'People & HR', 'CC-200'),
  ('33333333-3333-3333-3333-333333333333', 'FIN', 'Finance & Payroll', 'CC-300')
ON CONFLICT DO NOTHING;

INSERT INTO employees (id, employee_code, full_name, email, role, department_id, manager_id, timezone, hire_date, status, password_hash) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'EMP-001', 'Aarav Nair', 'aarav.nair@peoplecore.local', 'ADMIN', '11111111-1111-1111-1111-111111111111', NULL, 'Asia/Kolkata', '2023-01-10', 'ACTIVE', '$2b$10$demo_hash_placeholder_replace_in_prod'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'EMP-002', 'Meera Krishnan', 'meera.k@peoplecore.local', 'MANAGER', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Asia/Kolkata', '2023-03-15', 'ACTIVE', '$2b$10$demo_hash_placeholder_replace_in_prod'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'EMP-003', 'Rohan Verma', 'rohan.v@peoplecore.local', 'HR_OFFICER', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'UTC', '2023-05-01', 'ACTIVE', '$2b$10$demo_hash_placeholder_replace_in_prod'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'EMP-004', 'Priya Sharma', 'priya.s@peoplecore.local', 'PAYROLL_SPECIALIST', '33333333-3333-3333-3333-333333333333', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'UTC', '2023-06-01', 'ACTIVE', '$2b$10$demo_hash_placeholder_replace_in_prod'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'EMP-005', 'Kabir Patel', 'kabir.p@peoplecore.local', 'EMPLOYEE', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Asia/Kolkata', '2024-02-01', 'ACTIVE', '$2b$10$demo_hash_placeholder_replace_in_prod')
ON CONFLICT DO NOTHING;

INSERT INTO shifts (id, name, start_time, end_time, overnight, grace_minutes) VALUES
  ('55555555-5555-5555-5555-555555555551', 'Day Shift', '09:00:00', '17:00:00', FALSE, 15),
  ('55555555-5555-5555-5555-555555555552', 'Night Shift', '22:00:00', '06:00:00', TRUE, 15)
ON CONFLICT DO NOTHING;

INSERT INTO salary_components (employee_id, base_salary, housing_allowance, transport_allowance, tax_rate_pct, social_security_pct, overtime_rate_multiplier, currency, effective_from) VALUES
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 5000.00, 800.00, 200.00, 12.00, 5.00, 1.50, 'USD', '2026-01-01'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 7500.00, 1200.00, 300.00, 18.00, 5.00, 1.50, 'USD', '2026-01-01')
ON CONFLICT DO NOTHING;

INSERT INTO payroll_periods (id, period_code, start_date, end_date, pay_date, status) VALUES
  ('99999999-9999-9999-9999-999999999991', '2026-11', '2026-11-01', '2026-11-30', '2026-12-01', 'OPEN')
ON CONFLICT DO NOTHING;
