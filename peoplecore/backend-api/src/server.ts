import express, { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import { z } from "zod";

export const app = express();
app.use(express.json());

export type Role = "EMPLOYEE" | "MANAGER" | "HR_OFFICER" | "PAYROLL_SPECIALIST" | "ADMIN";

interface AuthRequest extends Request {
  requestId?: string;
  user?: { id: string; role: Role; email: string };
}

app.use((req: AuthRequest, res: Response, next: NextFunction) => {
  const reqId = (req.headers["x-request-id"] as string) || crypto.randomUUID();
  req.requestId = reqId;
  res.setHeader("x-request-id", reqId);
  next();
});

app.use((req: AuthRequest, _res: Response, next: NextFunction) => {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith("Bearer ")) {
    const token = auth.slice(7);
    const parts = token.split(":");
    if (parts.length >= 3 && parts[0] === "role") {
      const role = parts[1] as Role;
      const userId = parts[2];
      req.user = { id: userId, role, email: `${userId}@peoplecore.local` };
    }
  }
  next();
});

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      error: { code: "UNAUTHORIZED", message: "Authentication required", requestId: req.requestId },
    });
  }
  next();
}

function requireRole(...allowed: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !allowed.includes(req.user.role)) {
      return res.status(403).json({
        error: { code: "FORBIDDEN", message: "Insufficient permissions for this resource", requestId: req.requestId },
      });
    }
    next();
  };
}

const auditLogs: Array<Record<string, unknown>> = [];
const payrollRunsByPeriodAndKey = new Map<string, { runId: string; periodId: string; idempotencyKey: string; payloadHash: string; totalNet: number; createdAt: string }>();
const leaveRequests: Array<{ id: string; employeeId: string; days: number; status: string; approverId?: string }> = [
  { id: "lr-101", employeeId: "emp-005", days: 2, status: "PENDING" },
];
const salaryRecords = new Map<string, { employeeId: string; baseSalary: number; currency: string }>([
  ["emp-005", { employeeId: "emp-005", baseSalary: 60000, currency: "USD" }],
  ["emp-002", { employeeId: "emp-002", baseSalary: 90000, currency: "USD" }],
]);

function recordAudit(req: AuthRequest, action: string, resourceType: string, resourceId: string, metadata: Record<string, unknown> = {}) {
  auditLogs.push({
    id: crypto.randomUUID(),
    requestId: req.requestId,
    actorId: req.user?.id ?? "anonymous",
    actorRole: req.user?.role ?? "ANONYMOUS",
    action,
    resourceType,
    resourceId,
    metadata,
    timestamp: new Date().toISOString(),
  });
}

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "peoplecore-api", timestamp: new Date().toISOString() });
});

app.get("/ready", (_req: Request, res: Response) => {
  res.json({ status: "ready", checks: { database: "ok", redis: "ok", payrollEngine: "ok" } });
});

app.get("/api/v1/employees/:id/salary", requireAuth, (req: AuthRequest, res: Response) => {
  const targetId = req.params.id;
  const caller = req.user!;
  const isPrivileged = caller.role === "PAYROLL_SPECIALIST" || caller.role === "ADMIN" || caller.role === "HR_OFFICER";
  const isSelf = caller.id === targetId;

  if (!isPrivileged && !isSelf) {
    recordAudit(req, "UNAUTHORIZED_SALARY_ACCESS_ATTEMPT", "SALARY", targetId);
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "Cannot access another employee's salary", requestId: req.requestId },
    });
  }

  const rec = salaryRecords.get(targetId);
  if (!rec) {
    return res.status(404).json({
      error: { code: "NOT_FOUND", message: "Salary record not found", requestId: req.requestId },
    });
  }

  recordAudit(req, "VIEW_SALARY", "SALARY", targetId);
  res.json({ data: rec, requestId: req.requestId });
});

const approveLeaveSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
});

app.post("/api/v1/leave-requests/:id/decision", requireAuth, requireRole("MANAGER", "HR_OFFICER", "ADMIN"), (req: AuthRequest, res: Response) => {
  const parsed = approveLeaveSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: { code: "VALIDATION_ERROR", details: parsed.error.flatten(), requestId: req.requestId },
    });
  }

  const item = leaveRequests.find((l) => l.id === req.params.id);
  if (!item) {
    return res.status(404).json({
      error: { code: "NOT_FOUND", message: "Leave request not found", requestId: req.requestId },
    });
  }

  if (item.status !== "PENDING") {
    return res.status(409).json({
      error: { code: "INVALID_STATE", message: `Leave request already ${item.status}`, requestId: req.requestId },
    });
  }

  item.status = parsed.data.decision;
  item.approverId = req.user!.id;
  recordAudit(req, `LEAVE_${parsed.data.decision}`, "LEAVE_REQUEST", item.id);

  res.json({ data: item, requestId: req.requestId });
});

const payrollRunSchema = z.object({
  periodId: z.string().min(1),
  employeeSalaries: z.array(z.object({
    employeeId: z.string().min(1),
    grossAmount: z.number().nonnegative(),
    deductionsAmount: z.number().nonnegative(),
  })).min(1),
});

app.post("/api/v1/payroll-runs", requireAuth, requireRole("PAYROLL_SPECIALIST", "ADMIN"), (req: AuthRequest, res: Response) => {
  const idempotencyKey = req.header("idempotency-key");
  if (!idempotencyKey || idempotencyKey.trim().length < 6) {
    return res.status(400).json({
      error: { code: "IDEMPOTENCY_KEY_REQUIRED", message: "Idempotency-Key header (min 6 chars) is required", requestId: req.requestId },
    });
  }

  const parsed = payrollRunSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: { code: "VALIDATION_ERROR", details: parsed.error.flatten(), requestId: req.requestId },
    });
  }

  const payloadHash = crypto.createHash("sha256").update(JSON.stringify(parsed.data)).digest("hex");
  const compositeKey = `${parsed.data.periodId}::${idempotencyKey}`;

  const existing = payrollRunsByPeriodAndKey.get(compositeKey);
  if (existing) {
    if (existing.payloadHash !== payloadHash) {
      return res.status(409).json({
        error: { code: "IDEMPOTENCY_CONFLICT", message: "Idempotency-Key reused with different payroll payload", requestId: req.requestId },
      });
    }
    recordAudit(req, "PAYROLL_RUN_IDEMPOTENT_REPLAY", "PAYROLL_RUN", existing.runId, { idempotencyKey });
    return res.status(200).json({ data: existing, idempotentReplay: true, requestId: req.requestId });
  }

  const totalNet = parsed.data.employeeSalaries.reduce(
    (acc, item) => acc + Math.max(0, item.grossAmount - item.deductionsAmount),
    0
  );

  const runRecord = {
    runId: `run-${crypto.randomUUID().slice(0, 8)}`,
    periodId: parsed.data.periodId,
    idempotencyKey,
    payloadHash,
    totalNet: Number(totalNet.toFixed(2)),
    createdAt: new Date().toISOString(),
  };

  payrollRunsByPeriodAndKey.set(compositeKey, runRecord);
  recordAudit(req, "PAYROLL_RUN_CREATED", "PAYROLL_RUN", runRecord.runId, { periodId: runRecord.periodId, idempotencyKey });

  res.status(201).json({ data: runRecord, idempotentReplay: false, requestId: req.requestId });
});

app.get("/api/v1/audit-logs", requireAuth, requireRole("ADMIN", "HR_OFFICER"), (req: AuthRequest, res: Response) => {
  res.json({ data: auditLogs, count: auditLogs.length, requestId: req.requestId });
});

app.post("/api/v1/integrations/bank-export", requireAuth, requireRole("PAYROLL_SPECIALIST", "ADMIN"), (req: AuthRequest, res: Response) => {
  const { periodId } = req.body || {};
  if (!periodId) {
    return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "periodId is required", requestId: req.requestId } });
  }
  recordAudit(req, "MOCK_BANK_EXPORT_GENERATED", "PAYROLL_EXPORT", String(periodId), { mode: "SIMULATED_SANDBOX" });
  res.json({
    data: {
      mode: "SIMULATED_SANDBOX_ONLY",
      periodId,
      format: "ISO20022_MOCK_XML",
      checksum: crypto.createHash("sha256").update(String(periodId)).digest("hex").slice(0, 16),
    },
    requestId: req.requestId,
  });
});

if (require.main === module) {
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () => {
    console.log(JSON.stringify({ level: "info", msg: `PeopleCore API listening on ${port}` }));
  });
}
