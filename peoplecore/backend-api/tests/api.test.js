const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

function request(port, method, path, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        headers: {
          "content-type": "application/json",
          ...(payload ? { "content-length": Buffer.byteLength(payload) } : {}),
          ...headers,
        },
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => (raw += chunk));
        res.on("end", () => {
          resolve({ status: res.statusCode, headers: res.headers, body: raw ? JSON.parse(raw) : null });
        });
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test("Health endpoint and RBAC + Idempotent Payroll Run", async () => {
  const { app } = require("../dist/server.js");
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const health = await request(port, "GET", "/health");
    assert.equal(health.status, 200);
    assert.ok(health.headers["x-request-id"]);

    const forbidden = await request(port, "GET", "/api/v1/employees/emp-002/salary", {
      authorization: "Bearer role:EMPLOYEE:emp-005",
    });
    assert.equal(forbidden.status, 403);

    const body = {
      periodId: "2026-11",
      employeeSalaries: [{ employeeId: "emp-005", grossAmount: 5000, deductionsAmount: 750 }],
    };
    const headers = {
      authorization: "Bearer role:PAYROLL_SPECIALIST:emp-004",
      "idempotency-key": "idem-2026-11-run-01",
    };

    const first = await request(port, "POST", "/api/v1/payroll-runs", headers, body);
    assert.equal(first.status, 201);
    assert.equal(first.body.idempotentReplay, false);

    const second = await request(port, "POST", "/api/v1/payroll-runs", headers, body);
    assert.equal(second.status, 200);
    assert.equal(second.body.idempotentReplay, true);
    assert.equal(second.body.data.runId, first.body.data.runId);
  } finally {
    server.close();
  }
});
