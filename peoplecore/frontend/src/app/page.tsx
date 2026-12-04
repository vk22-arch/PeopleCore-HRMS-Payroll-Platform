"use client";
import { useState } from "react";

type TabKey = "directory" | "attendance" | "leave" | "payroll" | "performance";

export default function PeopleCoreDashboard() {
  const [activeTab, setActiveTab] = useState<TabKey>("directory");
  const [leaveStatus, setLeaveStatus] = useState<string>("PENDING");
  const [payrollRunResult, setPayrollRunResult] = useState<string>("Not executed yet");

  async function triggerIdempotentPayroll() {
    const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api/v1";
    try {
      const res = await fetch(`${apiBase}/payroll-runs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer role:PAYROLL_SPECIALIST:emp-004",
          "Idempotency-Key": "ui-demo-period-2026-11",
        },
        body: JSON.stringify({
          periodId: "2026-11",
          employeeSalaries: [{ employeeId: "emp-005", grossAmount: 5000, deductionsAmount: 750 }],
        }),
      });
      const json = await res.json();
      setPayrollRunResult(JSON.stringify(json, null, 2));
    } catch {
      setPayrollRunResult("API offline or unreachable — start backend-api on port 4000 to execute live call.");
    }
  }

  return (
    <main style={{ maxWidth: 1040, margin: "0 auto", padding: "2rem" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.75rem" }}>PeopleCore HRMS</h1>
          <p style={{ margin: "0.25rem 0 0", color: "#475569" }}>
            Employee Lifecycle, Attendance, Leave, Payroll &amp; Workforce Analytics
          </p>
        </div>
        <span style={{ background: "#e2e8f0", padding: "0.4rem 0.75rem", borderRadius: 6, fontSize: "0.875rem" }}>
          Role: HR / Payroll Operations
        </span>
      </header>

      <nav aria-label="HRMS Modules" style={{ display: "flex", gap: "0.5rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
        {(["directory", "attendance", "leave", "payroll", "performance"] as TabKey[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            style={{
              padding: "0.55rem 1rem",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              background: activeTab === tab ? "#0f172a" : "#ffffff",
              color: activeTab === tab ? "#ffffff" : "#0f172a",
              cursor: "pointer",
              textTransform: "capitalize",
            }}
          >
            {tab}
          </button>
        ))}
      </nav>

      {activeTab === "directory" && (
        <section style={{ background: "#fff", padding: "1.25rem", borderRadius: 8, border: "1px solid #e2e8f0" }}>
          <h2>Employee Directory &amp; Reporting Hierarchy</h2>
          <p>EMP-005 Kabir Patel (Engineering) &rarr; Reports to EMP-002 Meera Krishnan (Manager)</p>
        </section>
      )}

      {activeTab === "attendance" && (
        <section style={{ background: "#fff", padding: "1.25rem", borderRadius: 8, border: "1px solid #e2e8f0" }}>
          <h2>Attendance &amp; Shift Schedules</h2>
          <p>Supports Day Shift (09:00–17:00), Overnight Shift (22:00–06:00), time zones, and corrections.</p>
        </section>
      )}

      {activeTab === "leave" && (
        <section style={{ background: "#fff", padding: "1.25rem", borderRadius: 8, border: "1px solid #e2e8f0" }}>
          <h2>Leave Request &amp; Manager Approval</h2>
          <p>Request LR-101 (Kabir Patel, 2 days): <strong>{leaveStatus}</strong></p>
          <button type="button" onClick={() => setLeaveStatus("APPROVED")} style={{ marginRight: "0.5rem" }}>
            Approve Leave
          </button>
          <button type="button" onClick={() => setLeaveStatus("REJECTED")}>
            Reject Leave
          </button>
        </section>
      )}

      {activeTab === "payroll" && (
        <section style={{ background: "#fff", padding: "1.25rem", borderRadius: 8, border: "1px solid #e2e8f0" }}>
          <h2>Idempotent Payroll Run &amp; Payslips</h2>
          <p>Re-running with the same Idempotency-Key returns the existing run without duplicating payslips.</p>
          <button type="button" onClick={triggerIdempotentPayroll} style={{ padding: "0.5rem 1rem" }}>
            Run Payroll (Idempotent)
          </button>
          <pre style={{ background: "#0f172a", color: "#f8fafc", padding: "1rem", borderRadius: 6, marginTop: "1rem", overflowX: "auto" }}>
            {payrollRunResult}
          </pre>
        </section>
      )}

      {activeTab === "performance" && (
        <section style={{ background: "#fff", padding: "1.25rem", borderRadius: 8, border: "1px solid #e2e8f0" }}>
          <h2>Performance Reviews &amp; Documents</h2>
          <p>Cycle 2026-H2 reviews, role-scoped document access, and immutable audit trail.</p>
        </section>
      )}
    </main>
  );
}
