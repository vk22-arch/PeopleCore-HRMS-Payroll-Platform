# PeopleCore HRMS — Assessments 01–15, Capstone & Incident Runbooks

## Service Ownership & Boundaries
- **Next.js Frontend (`frontend/`)**: Employee self-service, manager approvals, HR admin, attendance, leave, payroll runs, payslips, and performance UI.
- **Node.js / Express API (`backend-api/`)**: Primary REST API, authentication/RBAC, audit logs, transactional workflows, and idempotent payroll orchestration.
- **Python / FastAPI Service (`payroll-analytics-service/`)**: High-precision `Decimal` payroll calculations (`ROUND_HALF_UP`) and workforce analytics (headcount, attendance, leave utilization, hiring, attrition).
- **PostgreSQL (`database/migrations/001_init_schema.sql`)**: System of record with unique constraints, foreign keys, and `UNIQUE (period_id, idempotency_key)` on `payroll_runs`.
- **Redis**: Caching and asynchronous/retryable job state.

## Capstone Idempotency Guarantee
Every payroll run requires an `Idempotency-Key` header and is keyed by `(period_id, idempotency_key)` in PostgreSQL (`payroll_runs`) and verified with a SHA-256 `payload_hash`. Retrying the same request replays the existing `runId` without creating duplicate payslips or payments; reusing the key with altered inputs returns `409 IDEMPOTENCY_CONFLICT`.

## Incident Simulation Playbooks (Assessment 15)
1. **Incorrect Pay Totals**: Inspect `salary_components`, `unpaid_leave_days`, `overtime_hours`, and rounding rules in `payroll-analytics-service/app/main.py`; verify `Decimal` precision and re-run period with a new idempotency key after fixing input data.
2. **Duplicate Payroll**: Confirm `UNIQUE (period_id, idempotency_key)` and `UNIQUE (period_id, employee_id)` constraints in PostgreSQL; block non-idempotent retries and audit `audit_logs`.
3. **Attendance Discrepancies**: Inspect `attendance_events` (`occurred_at`, `timezone`, `overnight` shift rules) and record an explicit `CORRECTION` event rather than mutating history silently.
4. **Unauthorized Salary Access**: Query `audit_logs` for `UNAUTHORIZED_SALARY_ACCESS_ATTEMPT` and verify server-side role/ownership checks on `/api/v1/employees/:id/salary`.
5. **Failed Scheduled Jobs**: Check worker/container health (`/health`, `/ready`), inspect failed job logs, fix root cause, and replay idempotent jobs safely.
