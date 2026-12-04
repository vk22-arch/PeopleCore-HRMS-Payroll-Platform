from decimal import Decimal, ROUND_HALF_UP
from typing import List, Optional
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, field_validator

app = FastAPI(title="PeopleCore Payroll & Workforce Analytics Service", version="1.0.0")

TWO_PLACES = Decimal("0.01")


def round_money(value: Decimal) -> Decimal:
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


class EmployeePayInput(BaseModel):
    employee_id: str
    base_salary: Decimal = Field(..., ge=0)
    housing_allowance: Decimal = Field(default=Decimal("0.00"), ge=0)
    transport_allowance: Decimal = Field(default=Decimal("0.00"), ge=0)
    overtime_hours: Decimal = Field(default=Decimal("0.00"), ge=0)
    overtime_rate_multiplier: Decimal = Field(default=Decimal("1.50"), ge=Decimal("1.00"))
    unpaid_leave_days: Decimal = Field(default=Decimal("0.00"), ge=0)
    working_days_in_period: int = Field(default=22, gt=0, le=31)
    tax_rate_pct: Decimal = Field(default=Decimal("10.00"), ge=0, le=100)
    social_security_pct: Decimal = Field(default=Decimal("5.00"), ge=0, le=100)
    currency: str = Field(default="USD", min_length=3, max_length=8)

    @field_validator("unpaid_leave_days")
    @classmethod
    def validate_unpaid_leave(cls, v: Decimal, info) -> Decimal:
        days = info.data.get("working_days_in_period", 22)
        if v > Decimal(days):
            raise ValueError("unpaid_leave_days cannot exceed working_days_in_period")
        return v


class PayslipCalculation(BaseModel):
    employee_id: str
    gross_pay: Decimal
    overtime_pay: Decimal
    unpaid_leave_deduction: Decimal
    tax_deduction: Decimal
    social_security_deduction: Decimal
    total_deductions: Decimal
    net_pay: Decimal
    currency: str


class PayrollBatchRequest(BaseModel):
    period_code: str
    employees: List[EmployeePayInput]


class PayrollBatchResponse(BaseModel):
    period_code: str
    items: List[PayslipCalculation]
    total_gross: Decimal
    total_deductions: Decimal
    total_net: Decimal


class AnalyticsSeriesPoint(BaseModel):
    period: str
    headcount: int
    hires: int
    attrition: int
    attendance_rate_pct: Decimal
    leave_utilization_pct: Decimal


class AnalyticsReportResponse(BaseModel):
    generated_for: str
    series: List[AnalyticsSeriesPoint]
    summary: dict


@app.get("/health")
def health():
    return {"status": "ok", "service": "payroll-analytics"}


def calculate_single_payslip(item: EmployeePayInput) -> PayslipCalculation:
    hourly_base = item.base_salary / Decimal(item.working_days_in_period * 8)
    overtime_pay = round_money(hourly_base * item.overtime_hours * item.overtime_rate_multiplier)

    daily_base = item.base_salary / Decimal(item.working_days_in_period)
    unpaid_deduction = round_money(daily_base * item.unpaid_leave_days)

    raw_gross = (
        item.base_salary
        + item.housing_allowance
        + item.transport_allowance
        + overtime_pay
        - unpaid_deduction
    )
    gross_pay = round_money(max(Decimal("0.00"), raw_gross))

    tax_deduction = round_money(gross_pay * (item.tax_rate_pct / Decimal("100")))
    social_deduction = round_money(gross_pay * (item.social_security_pct / Decimal("100")))
    total_deductions = round_money(tax_deduction + social_deduction)
    net_pay = round_money(max(Decimal("0.00"), gross_pay - total_deductions))

    return PayslipCalculation(
        employee_id=item.employee_id,
        gross_pay=gross_pay,
        overtime_pay=overtime_pay,
        unpaid_leave_deduction=unpaid_deduction,
        tax_deduction=tax_deduction,
        social_security_deduction=social_security_deduction,
        total_deductions=total_deductions,
        net_pay=net_pay,
        currency=item.currency,
    )


@app.post("/api/v1/payroll/calculate", response_model=PayrollBatchResponse)
def calculate_payroll(
    req: PayrollBatchRequest,
    x_internal_api_key: Optional[str] = Header(default=None),
):
    if x_internal_api_key is None or len(x_internal_api_key.strip()) < 8:
        raise HTTPException(status_code=401, detail="Invalid or missing internal service API key")

    items = [calculate_single_payslip(emp) for emp in req.employees]
    total_gross = round_money(sum((i.gross_pay for i in items), Decimal("0.00")))
    total_deductions = round_money(sum((i.total_deductions for i in items), Decimal("0.00")))
    total_net = round_money(sum((i.net_pay for i in items), Decimal("0.00")))

    return PayrollBatchResponse(
        period_code=req.period_code,
        items=items,
        total_gross=total_gross,
        total_deductions=total_deductions,
        total_net=total_net,
    )


@app.get("/api/v1/analytics/workforce", response_model=AnalyticsReportResponse)
def workforce_analytics(department: str = "ALL"):
    series = [
        AnalyticsSeriesPoint(
            period="2026-09",
            headcount=120,
            hires=6,
            attrition=2,
            attendance_rate_pct=Decimal("96.40"),
            leave_utilization_pct=Decimal("41.20"),
        ),
        AnalyticsSeriesPoint(
            period="2026-10",
            headcount=124,
            hires=7,
            attrition=3,
            attendance_rate_pct=Decimal("95.80"),
            leave_utilization_pct=Decimal("44.50"),
        ),
        AnalyticsSeriesPoint(
            period="2026-11",
            headcount=128,
            hires=5,
            attrition=1,
            attendance_rate_pct=Decimal("97.10"),
            leave_utilization_pct=Decimal("46.00"),
        ),
    ]
    return AnalyticsReportResponse(
        generated_for=department.upper(),
        series=series,
        summary={
            "latest_headcount": 128,
            "net_hires_q4": 12,
            "avg_attendance_pct": "96.43",
        },
    )
