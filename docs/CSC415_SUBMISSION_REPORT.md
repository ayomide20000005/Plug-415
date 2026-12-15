# CSC 415 Project Submission Report: Plug415 — LAN-Based Campus Merchandise Marketplace

**Course:** CSC 415 (E-Commerce / Distributed Web Systems)  
**Product Name:** Plug415 — LAN-Based Campus Merchandise Marketplace  
**Architecture:** React + TypeScript (Vite) Frontend · Python FastAPI Backend · SQLite (WAL) Database  

---

## 1. System Architecture

Plug415 is a full-stack, offline-capable two-sided campus e-commerce platform designed to run on a single host computer and serve classmates across a Local Area Network (LAN) without requiring internet connectivity. It uses a clean **three-tier client-server architecture**:

1. **Presentation Tier (LAN Client Devices):** A responsive React 18 + TypeScript single-page application (SPA) bundled locally with Vite. All styling, Lucide icons, and system typography are self-contained with zero external CDN dependencies. API calls use host-relative paths (`/api/...`, `/uploads/...`) so phones, tablets, and laptops communicate seamlessly with `http://<HOST_LAN_IP>:8000` without hardcoded `localhost` references.
2. **Application Tier (FastAPI + Uvicorn on Host):** Bound to `0.0.0.0:8000`, FastAPI serves both the compiled SPA (`frontend/dist`), local uploaded media (`/uploads`), and modular REST APIs covering authentication, catalogue browsing, session carts, virtual wallets, transactional checkout, student seller management, administrator controls, and optional Paystack integration. Role-based access control (RBAC) enforces three roles—**Regular Shopper**, **Student Seller** (who retains shopper abilities), and **Platform Administrator**—directly in backend dependencies.
3. **Data Tier (SQLite + Local Media Storage):** A normalized 14-table relational SQLite database (`data/plug415.db`) configured with Write-Ahead Logging (`PRAGMA journal_mode = WAL`), foreign key enforcement (`PRAGMA foreign_keys = ON`), and a 5,000 ms busy timeout. Uploaded product and store images are validated and stored locally under `backend/uploads/`.

---

## 2. Maintaining the Shopping Cart Across Requests Using Sessions

Because HTTP is stateless, Plug415 persists shopping carts on the server rather than relying solely on browser memory or React component state:

- **Server-Side Session Management:** When a user registers or logs in, the backend generates a 384-bit cryptographically random session token (`secrets.token_urlsafe(48)`), stores its **SHA-256 hash** in the `sessions` table with an expiration timestamp, and issues an `HttpOnly`, `SameSite=Lax` cookie (`plug415_session`).
- **Authenticated & Guest Cart Persistence:** Each authenticated user has a dedicated row in `carts` linked via `user_id` (`UNIQUE`), with line items in `cart_items` (`UNIQUE(cart_id, product_id)`). If an unauthenticated visitor adds an item, the backend issues a guest session cookie and links the cart via `session_token_hash`. Upon login or registration, any guest cart items are automatically merged into the user's account cart.
- **Isolation & Server Validation:** Because cart lookups are derived exclusively from the server-validated session cookie, carts are strictly isolated per customer and survive page refreshes, route changes, and browser restarts. During checkout, the server ignores any client-side totals and recomputes prices and stock availability directly from the `products` table.

---

## 3. Payment Simulation and Verification

Plug415 supports two payment mechanisms while defaulting to fully offline operation (`PAYMENT_PROVIDER=wallet`):

### A. Offline Virtual Campus Wallet (Primary)
- Every newly registered account automatically receives a `wallets` record credited with **₦50,000.00** (`5,000,000` integer kobo) and an `initial_credit` entry in `wallet_transactions`. No real money is processed.
- Monetary values are stored exclusively as **exact integer kobo** (`BIGINT`) to eliminate floating-point rounding errors.
- Every balance change is paired with an immutable ledger row recording `reference`, `transaction_type`, `amount_kobo`, `balance_before_kobo`, `balance_after_kobo`, `order_id`, and `status`.
- On checkout, the buyer's wallet is atomically debited (`purchase_debit`), student sellers are credited (`seller_credit`) for their items, and official departmental merchandise revenue is credited to a dedicated **Platform Treasury Wallet** (`platform_credit`). Order cancellations atomically restore stock and issue `refund_credit` / `refund_debit` ledger entries.

### B. Optional Paystack Test Mode Integration
- Configured purely via environment variables (`PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_CALLBACK_URL`, `PAYSTACK_WEBHOOK_SECRET`), without blocking offline startup when omitted.
- When enabled, `/api/checkout/paystack/initialize` creates a pending order and payment record, calls Paystack's initialize endpoint server-side, and redirects the shopper to Paystack's authorization URL.
- **Independent Server Verification:** Plug415 never trusts frontend callback success claims. Both `/api/checkout/paystack/verify/{reference}` and the HMAC-SHA512-verified webhook (`/api/checkout/paystack/webhook`) independently query Paystack's verification API, verify `status == "success"` and `amount >= order.total_kobo`, and fulfill the order idempotently.

---

## 4. Security Measures and LAN HTTP Considerations

Implemented security controls include:
- **Password & Session Security:** `bcrypt` hashing (cost 12); minimum 8-character alphanumeric passwords; hashed server-side session tokens; `HttpOnly` and `SameSite=Lax` cookies; database session revocation on logout.
- **Authorization & Ownership:** Backend RBAC guards (`require_user`, `require_seller`, `require_admin`), strict seller ownership verification on product edits/deletions, per-seller filtering of order items, and self-purchase prevention.
- **Financial & Input Integrity:** Parameterized SQLAlchemy queries, Pydantic v2 validation, checkout idempotency keys (`orders.idempotency_key`), Pillow-verified image uploads (MIME + binary validation + 5 MB cap + EXIF stripping + randomized filenames), and admin audit logging (`admin_activity_logs`).
- **Secret Hygiene:** No hardcoded admin credentials (created via `scripts/create_admin.py`); `.env`, database files, and user uploads excluded via `.gitignore`.
- **Plain HTTP Limitation:** Ordinary LAN HTTP traffic is unencrypted in transit. The application is intended for a private, controlled classroom router/network during demonstration; public deployment requires HTTPS termination via a reverse proxy and `SESSION_COOKIE_SECURE=true`.

---

## 5. Concurrent Inventory Handling

Preventing overselling when two devices simultaneously attempt to buy the last unit of an item is enforced at the database transaction layer (`backend/app/services/checkout_service.py`):

1. **Immediate Write Locking (`BEGIN IMMEDIATE`):** Checkout opens a dedicated SQLite connection in `AUTOCOMMIT` mode and executes `BEGIN IMMEDIATE`. Unlike SQLite's default `DEFERRED` transaction, `BEGIN IMMEDIATE` acquires a `RESERVED` write lock up front, serializing competing checkouts while WAL mode still permits concurrent reads and `busy_timeout=5000` prevents spurious lock errors.
2. **Atomic Conditional Stock Deduction:** Instead of an unprotected read-then-write, each cart line executes:
   ```sql
   UPDATE products
   SET stock_quantity = stock_quantity - :quantity,
       status = CASE WHEN stock_quantity - :quantity = 0 THEN 'out_of_stock' ELSE status END
   WHERE id = :product_id AND status = 'active' AND stock_quantity >= :quantity;
   ```
   The backend checks `rowcount == 1`. If `rowcount == 0`, an HTTP `409 Conflict` exception is raised and the entire transaction rolls back.
3. **All-or-Nothing Atomicity:** Stock deduction, buyer wallet debit (`WHERE balance_kobo >= :total`), seller/platform crediting, order creation, ledger recording, and cart clearing all execute inside the same transaction. Consequently, when two devices race for the last unit, exactly one succeeds and the second receives a clean out-of-stock message with zero wallet deduction and zero partial order records.

---

## 6. Class Test Observations & Problems Encountered

*Note: The live multi-device classroom demonstration has not yet been conducted at the time of initial build. Use the structured log below during the actual class test to record real network, device, and concurrency observations.*

| Test Area | Planned Verification | Actual Observation (Record During Class Test) | Resolution / Notes |
|---|---|---|---|
| LAN Discovery & Firewall | Connect 2+ phones/laptops to `http://<HOST_IP>:8000` | *Pending class test* | |
| Registration & Virtual Wallet | Register new student accounts; confirm ₦50,000 credit | *Pending class test* | |
| Student Seller Upload | Activate store, upload photo from phone, view on another device | *Pending class test* | |
| Concurrent Last-Unit Checkout | Two devices click Pay simultaneously on a 1-stock item | *Pending class test* | |
| Admin Moderation & Refund | Admin updates order status / cancels and verifies wallet refund | *Pending class test* | |
