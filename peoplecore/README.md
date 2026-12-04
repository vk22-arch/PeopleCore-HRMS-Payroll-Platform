# PeopleCore HRMS Platform

Complete full-stack implementation covering **Assessments 01–15**, the **Idempotent Payroll Capstone Challenge**, Docker Compose orchestration, automated tests, and incident runbooks.

## Prerequisites
- **Docker & Docker Compose** (recommended for running the entire stack)
- Or locally: **Node.js 20+**, **Python 3.12+**, **PostgreSQL 16+**, **Redis 7+**

## Quick Start with Docker Compose
1. Copy the environment template:
   ```bash
   cp .env.example .env
   ```
2. Start all services (PostgreSQL, Redis, FastAPI Payroll & Analytics, Express API, Next.js Frontend):
   ```bash
   docker compose up --build -d
   ```
3. Verify service health:
   - Frontend UI: `http://localhost:3000`
   - Express API Health: `http://localhost:4000/health`
   - FastAPI Payroll & Analytics Health: `http://localhost:8000/health`

## Running Tests Locally
### 1. Python Payroll Engine & Analytics (`pytest`)
```bash
cd payroll-analytics-service
pip install -r requirements.txt
pytest -v
```

### 2. Node.js / Express API (`npm test`)
```bash
cd backend-api
npm install
npm run build
npm test
```
