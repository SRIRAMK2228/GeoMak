# Pro Desk Geomak – Enterprise Office & HR Management Platform

Production-grade corporate enterprise HR, PRO & Office Administration platform built with **Python (FastAPI + SQLAlchemy)**, **PostgreSQL**, and **React 19 + TypeScript + Vite**.

---

## 🏗️ Architecture & Tech Stack

### Backend (Python & PostgreSQL)
- **Framework**: [FastAPI](https://fastapi.tiangolo.com/) (High-performance asynchronous Python API framework)
- **ASGI Server**: [Uvicorn](https://www.uvicorn.org/) with auto-reload
- **Database ORM**: [SQLAlchemy 2.0](https://www.sqlalchemy.org/)
- **Database Driver**: [psycopg2-binary](https://www.psycopg.org/)
- **Database Engine**: **PostgreSQL** (`geomak_db`, Default Port 5432)
- **Validation**: [Pydantic v2](https://docs.pydantic.dev/) schemas with bidirectional camelCase/snake_case mapping
- **API Documentation**: Automated Swagger UI at `http://127.0.0.1:8000/docs` & ReDoc at `http://127.0.0.1:8000/redoc`

### Frontend (React & TypeScript)
- **Core**: React 19 + TypeScript 5.8 + Vite 6
- **Routing**: React Router v7
- **Icons**: Lucide Icons
- **Date Handling**: date-fns
- **UI Design**: Enterprise Corporate ERP (#172B4D Primary, #2563EB Secondary, #F4F6F8 Background, #16845B Success, #DC4444 Danger)
- **Resilience**: Direct API integration with automatic offline fallback to local cache

---

## 📁 Project Directory Structure

```
PRO DESK GEOMAK/
├── backend/
│   ├── .env                      # Database & server environment variables
│   ├── .env.example              # Example environment template
│   ├── database.py               # SQLAlchemy engine & session factory
│   ├── models.py                 # Database table models (Zero salary fields)
│   ├── schemas.py                # Pydantic validation schemas
│   ├── crud.py                   # Database CRUD query operations
│   ├── main.py                   # FastAPI REST API application & endpoints
│   ├── schema.sql                # Production MySQL DDL script with indexes
│   ├── init_db.py                # Database tables initialization script
│   ├── test_crud.py              # Automated verification test script
│   ├── run.py                    # Python API server entry point
│   ├── start.bat                 # One-click Windows batch runner for backend
│   └── requirements.txt          # Python dependencies
├── src/
│   ├── components/               # Reusable UI & Layout components
│   ├── data/                     # Data contracts (starts clean for manual entry)
│   ├── pages/                    # ERP Module pages:
│   │   ├── dashboard/            # Executive office administration dashboard
│   │   ├── employees/            # Employee management (No salary fields)
│   │   ├── documents/            # Passport, Visa, Emirates ID tracking
│   │   ├── visa/                 # MoHRE & GDRFA visa workflows
│   │   ├── insurance/            # Corporate health insurance policies
│   │   ├── licenses/             # Trade licenses & commercial permits
│   │   ├── tasks/                # Office tasks & renewal workflows
│   │   ├── reports/              # Compliance & statutory reports
│   │   └── settings/             # System settings & Python/MySQL status
│   ├── services/
│   │   └── api.ts                # Asynchronous API service layer
│   ├── types/                    # Unified TypeScript type definitions
│   └── utils/                    # Formatting & storage utilities
├── start_all.bat                 # Windows one-click Full-Stack launcher
├── vite.config.ts                # Vite config with API reverse proxy
└── package.json                  # Frontend dependencies
```

---

## 🚀 Quick Start Guide

### Option 1: One-Click Launch (Windows)
Double-click `start_all.bat` in the root folder. It will:
1. Start the Python FastAPI backend on `http://127.0.0.1:8000`
2. Start the React Vite frontend on `http://localhost:5173`

---

### Option 2: Manual Step-by-Step Start

#### 1. Setup MySQL Database
1. Open **MySQL Workbench**, **phpMyAdmin**, or **mysql CLI**.
2. Run the SQL script from `backend/schema.sql`:
   ```sql
   source backend/schema.sql;
   ```
   *(This creates the `geomak_db` database and all 8 tables with proper indexes and foreign keys).*
3. Verify your connection in `backend/.env`:
   ```env
   DATABASE_URL=mysql+pymysql://root:YOUR_PASSWORD@localhost:3306/geomak_db
   ```

#### 2. Start the Python Backend
```powershell
cd backend
pip install -r requirements.txt
python run.py
```
- API Server: `http://127.0.0.1:8000`
- Interactive Swagger API Documentation: `http://127.0.0.1:8000/docs`

#### 3. Start the React Frontend
In a new terminal window:
```powershell
npm install
npm run dev
```
- Open your browser at `http://localhost:5173`

---

## 🔒 Security & Data Integrity Compliance
- **Zero Salary Mentions**: All salary references have been completely excluded across database schemas, APIs, TypeScript interfaces, and UI pages.
- **Empty Initial State**: The database and application start clean so you can manually input all your employees, documents, visas, licenses, insurance policies, and tasks.
- **Corporate Branding**: Strictly styled under the name **Pro Desk Geomak** with footer displaying only `Pro Desk Geomak © {year}`.
