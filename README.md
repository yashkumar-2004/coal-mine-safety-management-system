# AI-Based Smart Governance and Compliance Monitoring System for Coal Mines

A comprehensive full-stack platform for coal-mine compliance and smart governance under Directorate General of Mines Safety (DGMS), Coal Mines Regulations (CMR 2017), and MoEFCC statutory standards.

## Architecture & Layout

```
client/   React 19 + Vite + Tailwind CSS + Lucide Icons
server/   Node.js (ESM) + Express + PostgreSQL 16
```

## Phase 1 Feature Implementations

1. **Database Schema & Seeding**:
   - PostgreSQL schema with tables: `users`, `mines`, `compliance_regulations`, `inspections`, `violations`, `sensor_telemetry`, `audit_logs`.
   - Comprehensive seed dataset with realistic Indian coalfields (Jharia, Korba, Singrauli, Raniganj, Talcher), statutory standards, and initial audit logs.

2. **Core Domain APIs**:
   - `GET /api/health` — API liveness & PostgreSQL database diagnostics
   - `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/users` — Role-based access control (Admin, Compliance Officer, Mine Inspector, Mine Manager, Auditor)
   - `GET|POST /api/mines`, `GET|PUT|DELETE /api/mines/:id` — Opencast & Underground mine registry and risk rating
   - `GET|POST /api/regulations`, `GET|PUT /api/regulations/:id` — DGMS & MoEFCC statutory rulebook & threshold limits
   - `GET|POST|DELETE /api/inspections` — Digital field audits with scoring and automatic violation generator
   - `GET|POST|PUT|DELETE /api/violations` — Violations & Corrective and Preventive Action (CAPA) tracking
   - `GET|POST /api/telemetry`, `POST /api/telemetry/simulate` — Real-time Methane (CH4), CO, particulate dust, noise, and water pH sensor telemetry
   - `GET /api/analytics/dashboard` — Consolidated governance KPIs, National Compliance Index, and category distributions

3. **Smart Governance Frontend Dashboard**:
   - **Executive Overview**: National Compliance Index, active mine status, critical alerts, real-time sensor cards.
   - **Mines & Sites Directory**: Filterable directory with risk tiers, MTPA capacity, and mine telemetry profiles.
   - **Statutory Rulebook**: DGMS, CMR 2017, MoEFCC, and CPCB regulation browser.
   - **Digital Audits & Inspections**: Interactive field audit checklist with live scoring and automatic non-compliance violation creation.
   - **Violations & CAPA Registry**: Lifecycle status workflow (`OPEN` -> `CAPA_PENDING` -> `RESOLVED` -> `VERIFIED`).
   - **Live Sensor Telemetry**: Continuous real-time sensor streams with live simulation toggle and statutory threshold alarms.
   - **Reports & Export**: Printable statutory compliance audit report with JSON export.
   - **System Health**: Preserved diagnostics displaying API status, database latency, and table row counts.

## Prerequisites

- Node.js 20+
- PostgreSQL 16+ (or Docker)

## Configuration

Secrets and hostnames come from environment files. Do not hardcode credentials.

1. Copy `.env.example` to `.env` at the repo root (used by Docker Compose).
2. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL`.
3. Copy `client/.env.example` to `client/.env`.

`DATABASE_URL` shape:

```
postgresql://USER:PASSWORD@HOST:PORT/DB_NAME
```

## Role-Based Statutory Governance & Architecture

The platform provides role-based access control and strict data isolation across India's coalfields:

### Statutory Roles:

1. **Admin (`ADMIN`)**:
   - **National Oversight**: Full global access across all registered coal mines in India.
   - **User Management**: Register and manage statutory personnel, assign/reassign mine sites, activate or deactivate accounts.
   - **National Dashboard Drill-Down**: Toggle between national aggregated metrics and individual mine drill-downs.
   - **Site Administration**: Register and decommission coal mine operations.

2. **Mine Manager (`MINE_MANAGER`)**:
   - **Strict Mine Isolation**: Scoped strictly to their designated coal mine. Mismatched access or query tampering returns `403 Forbidden`.
   - **Mine Workspace**: View mine site operational profiles, live telemetry streams, and shift inspections for their designated pit.
   - **CAPA Remediation**: Submit test findings, upload evidence, and progress violation lifecycles from `OPEN` to `CAPA_PENDING` and `RESOLVED`.

3. **Mine Inspector (`MINE_INSPECTOR`)**:
   - **Assigned Field Audits**: Scoped strictly to their assigned coal mine.
   - **Digital Field Inspections**: Conduct shift audits with DGMS statutory checklists, automated compliance scoring, and violation generation on non-compliant checklist items.
   - **Manual Sensor Ingestion**: Submit field gas/environmental readings directly evaluated against statutory safe limits.
   - **Enforcement Notices**: Issue statutory violation notices and verify remediation actions (`VERIFIED`).

---

## Seed Accounts & Test Credentials

| Role | Name | Employee ID | Email / Login | Password | Assigned Mine |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin** | Arjun Sharma | `ADM001` | `admin@coalguard.com` / `ADM001` | `admin123` | *Global (All Mines)* |
| **Mine Manager** | Rohit Verma | `MGR001` | `manager@coalguard.com` / `MGR001` | `manager123` | Jharia Deep Underground (`MINE-JH-01`) |
| **Mine Inspector** | Vikram Singh | `INS001` | `inspector@coalguard.com` / `INS001` | `inspector123` | Jharia Deep Underground (`MINE-JH-01`) |

*Additional registry employees are pre-seeded in `employee_registry` for signup testing (e.g. Ramesh Chandra `MGR002` / Gevra Opencast, Priya Nair `INS002` / Gevra Opencast).*

---

## Dynamic Compliance Engine & Automated Violations

The backend (`server/src/services/complianceEngine.js`) evaluates sensory readings and digital audits in real-time against statutory database regulations:
- **Methane ($CH_4$)**: Safe $\le 0.75\%$, Warning $0.75\% - 1.25\%$, Critical Breach $> 1.25\%$ (CMR Regulation 153).
- **Carbon Monoxide ($CO$)**: Safe $\le 30$ ppm, Warning $30 - 50$ ppm, Critical Breach $> 50$ ppm.
- **Particulate Dust ($PM10$)**: Safe $\le 100\,\mu\text{g/m}^3$, Critical Breach $> 150\,\mu\text{g/m}^3$ (MoEFCC).
- **Effluent Discharge pH**: Permissible envelope $6.5 - 8.5$, Critical Breach $< 5.5$ or $> 9.5$ (CPCB).
- **Automated Violation Generation**: Breach conditions automatically create statutory violation records and penalize the mine's dynamic compliance score.

---

## Running the Platform

### 1. Database & Migrations

```bash
docker compose up -d
cd server
npm run db:init
```

### 2. Backend Server (Port 4000)

```bash
cd server
npm run dev
```

### 3. Frontend Client (Port 5173)

```bash
cd client
npm run dev
```
