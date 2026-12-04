import time
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from app.main import app, calculate_single_payslip, EmployeePayInput

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_decimal_rounding_and_overtime_and_unpaid_leave():
    emp = EmployeePayInput(
        employee_id="emp-1",
        base_salary=Decimal("4400.00"),
        housing_allowance=Decimal("600.00"),
        transport_allowance=Decimal("200.00"),
        overtime_hours=Decimal("4.00"),
        overtime_rate_multiplier=Decimal("1.50"),
        unpaid_leave_days=Decimal("1.00"),
        working_days_in_period=22,
        tax_rate_pct=Decimal("10.00"),
        social_security_pct=Decimal("5.00"),
    )
    slip = calculate_single_payslip(emp)
    assert slip.overtime_pay == Decimal("150.00")
    assert slip.unpaid_leave_deduction == Decimal("200.00")
    assert slip.gross_pay == Decimal("5150.00")
    assert slip.tax_deduction == Decimal("515.00")
    assert slip.social_security_deduction == Decimal("257.50")
    assert slip.total_deductions == Decimal("772.50")
    assert slip.net_pay == Decimal("4377.50")


def test_invalid_unpaid_leave_exceeds_period():
    with pytest.raises(ValueError):
        EmployeePayInput(
            employee_id="emp-bad",
            base_salary=Decimal("3000.00"),
            unpaid_leave_days=Decimal("25.00"),
            working_days_in_period=22,
        )


def test_batch_endpoint_requires_key():
    res = client.post(
        "/api/v1/payroll/calculate",
        json={"period_code": "2026-11", "employees": []},
    )
    assert res.status_code == 401


def test_batch_benchmark_500_employees():
    start = time.perf_counter()
    employees = [
        {
            "employee_id": f"emp-{i}",
            "base_salary": "5000.00",
            "housing_allowance": "500.00",
            "transport_allowance": "150.00",
            "overtime_hours": "2.5",
            "unpaid_leave_days": "0.5",
        }
        for i in range(500)
    ]
    res = client.post(
        "/api/v1/payroll/calculate",
        headers={"x-internal-api-key": "test_internal_key_12345"},
        json={"period_code": "2026-11", "employees": employees},
    )
    elapsed = time.perf_counter() - start
    assert res.status_code == 200
    assert len(res.json()["items"]) == 500
    assert elapsed < 1.0
