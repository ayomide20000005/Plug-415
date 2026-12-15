# Plug415 — LAN-Based Campus Merchandise Marketplace

**Plug415** is a full-stack, offline-capable campus e-commerce marketplace built for local area network (LAN) deployment. Students can browse and purchase official departmental merchandise as well as activate independent student seller stores, upload product photographs, manage inventory, and earn virtual sales revenue.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, React Router 6, Lucide React icons, responsive CSS (zero external CDN or font dependencies)
- **Backend:** Python, FastAPI, Uvicorn, SQLAlchemy 2.x, Pydantic v2, bcrypt password hashing, Pillow image validation
- **Database:** SQLite with WAL journal mode, foreign key enforcement (`PRAGMA foreign_keys = ON`), `BEGIN IMMEDIATE` transactional checkout, and exact integer `kobo` monetary storage
- **Payments:** Offline Virtual Campus Wallet (default, ₦50,000 initial simulated credit per new user) + optional Paystack Test Mode integration

---

## Project Structure

```text
Plug 415/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI routers (auth, catalog, cart, wallet, checkout, orders, seller, admin, system)
│   │   ├── core/           # Config, security/hashing, LAN IP detection, image upload validation
│   │   ├── database/       # SQLite engine, WAL/FK pragmas, BEGIN IMMEDIATE context, init/seed
│   │   ├── models/         # Normalized SQLAlchemy ORM models (14 tables)
│   │   ├── schemas/        # Pydantic v2 request/response schemas
│   │   ├── services/       # Wallet ledger, transactional checkout, Paystack, admin audit
│   │   └── main.py         # FastAPI entry point (serves API, /uploads, and built frontend SPA)
│   ├── uploads/            # Local image storage (products/, stores/, seed/)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # Navbar, ProductCard, StatusBadge, ProtectedRoute
│   │   ├── context/        # Global AppContext (session, cart, categories, toasts)
│   │   ├── layouts/        # MainLayout, SellerLayout, AdminLayout
│   │   ├── pages/          # Shopper, Seller Studio, and Admin Console pages
│   │   ├── services/       # Host-relative API client and currency/date formatters
│   │   ├── styles/         # Mobile-first responsive CSS
│   │   └── types/          # Shared TypeScript interfaces
│   ├── package.json
│   └── vite.config.ts
├── scripts/
│   ├── init_db.py          # Initialize database, platform wallet, categories, optional demo items
│   ├── create_admin.py     # Secure CLI to bootstrap the initial administrator account
│   ├── export_schema.py    # Export SQLite DDL to docs/DATABASE_SCHEMA.sql
│   └── generate_secret.py  # Cryptographically secure SECRET_KEY generator
├── data/                   # SQLite database file (excluded from Git)
├── docs/
│   ├── ARCHITECTURE.md
│   ├── LAN_SETUP.md
│   ├── SECURITY.md
│   ├── DATABASE_SCHEMA.md
│   ├── DATABASE_SCHEMA.sql
│   └── CSC415_SUBMISSION_REPORT.md
├── .gitignore
├── run.bat                 # Windows one-command launcher
└── run.sh                  # Linux/macOS one-command launcher
```

---

## Prerequisites

- **Python 3.11+** (tested on Python 3.14)
- **Node.js 20+** and **npm** (only needed once to build the frontend bundle; runtime is 100% offline)

---

## Installation & Setup

### 1. Environment Configuration

Generate a fresh local `.env` with a cryptographically secure `SECRET_KEY`:

```powershell
python scripts/generate_secret.py --write-env
```

Review `.env` if you need to adjust `APP_PORT`, `INITIAL_WALLET_BALANCE`, or optional Paystack test keys.

### 2. Install Dependencies

**Backend (Windows PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r backend\requirements.txt
```

**Frontend (for building the LAN bundle):**
```powershell
cd frontend
npm install
npm run build
cd ..
```

### 3. Initialize the Database

```powershell
.\.venv\Scripts\python.exe scripts\init_db.py
```

### 4. Create the Platform Administrator Account

Plug415 never exposes hardcoded default admin credentials. Create your administrator account safely using the CLI:

```powershell
.\.venv\Scripts\python.exe scripts\create_admin.py --seed-demo
```

The `--seed-demo` flag optionally populates 6 clearly labeled demo official products (including a 1-unit limited varsity jacket for concurrent checkout testing). Administrators can edit or delete any demo product from `/admin/products`.

---

## Starting the Application

### Production / LAN Mode (Recommended for Class Demonstration)

**Windows:**
```powershell
.\run.bat
```

**macOS / Linux:**
```bash
chmod +x run.sh
./run.sh
```

FastAPI binds to `0.0.0.0:8000`, starts the built-in mDNS (`zeroconf`) responder for `plug415.local`, serves the built React frontend from `frontend/dist`, serves uploaded images from `/uploads`, and prints all access URLs on startup:

```text
  Local URL:     http://127.0.0.1:8000
  LAN IP URL:    http://192.168.1.105:8000
  mDNS URL:      http://plug415.local
```

### Development Mode (Hot Reload)

1. Terminal 1 (Backend):
   ```powershell
   $env:PYTHONPATH="backend"
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
2. Terminal 2 (Frontend):
   ```powershell
   cd frontend
   npm run dev
   ```

---

## Accessing from Other LAN Devices

1. Connect the host laptop and classmates' phones/laptops to the same Wi-Fi router, lab switch, or mobile hotspot.
2. On Windows, run `setup_lan_firewall.bat` once (allows inbound **TCP 80**, **TCP 8000**, and **UDP 5353**, and forwards port `80` → `8000`).
3. Open **`http://plug415.local`** in any mDNS-capable browser on the network, or use **`http://<HOST_LAN_IP>:8000`** as a universal fallback (see [docs/LAN_SETUP.md](docs/LAN_SETUP.md) for OS-specific `.local` notes).

---

## Virtual Wallet Operation

- Every newly registered user receives **₦50,000.00** (`5,000,000` kobo) in simulated credit.
- No real money is processed by the virtual wallet.
- All balance updates are stored as exact integer kobo and paired with immutable `wallet_transactions` ledger entries.
- When a shopper buys a student seller's product, the buyer's wallet is debited and the seller's wallet is credited inside the same atomic SQLite transaction.
- When a shopper buys an official departmental product, revenue is credited to the **Platform Treasury Wallet**.

---

## Optional Paystack Test Mode Configuration

Plug415 runs completely offline by default (`PAYMENT_PROVIDER=wallet`). To enable optional Paystack Test Mode when internet is available:

1. Obtain your Test Secret Key and Test Public Key from the Paystack Dashboard.
2. Add them to `.env`:
   ```env
   PAYMENT_PROVIDER=wallet
   PAYSTACK_SECRET_KEY=sk_test_...
   PAYSTACK_PUBLIC_KEY=pk_test_...
   PAYSTACK_CALLBACK_URL=http://<HOST_LAN_IP>:8000/checkout/paystack/callback
   PAYSTACK_WEBHOOK_SECRET=sk_test_...
   ```
3. Restart the server. Paystack will automatically appear as a selectable option on `/checkout` alongside Virtual Wallet.

---

## Troubleshooting

- **Other devices cannot reach the host:** Verify Windows Defender Firewall allows inbound TCP port `8000` on Private networks, confirm the Wi-Fi network profile is set to **Private** (not Public), and disable AP/Client Isolation on the router.
- **Session cookie not persisting:** Ensure all devices access the app via the same host IP/origin and do not block first-party cookies.
- **Database locked during extreme load:** SQLite WAL mode and a 5,000 ms busy timeout (`SQLITE_BUSY_TIMEOUT_MS=5000`) are enabled by default; increase `SQLITE_BUSY_TIMEOUT_MS` in `.env` if needed.

See [docs/LAN_SETUP.md](docs/LAN_SETUP.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SECURITY.md](docs/SECURITY.md), and [docs/CSC415_SUBMISSION_REPORT.md](docs/CSC415_SUBMISSION_REPORT.md) for full details.
