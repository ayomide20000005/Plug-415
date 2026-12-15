# Plug415 Security Architecture & Threat Considerations

This document summarizes the security controls actually implemented in Plug415 as well as the transport-layer limitations of plain HTTP on a local area network.

---

## 1. Authentication & Password Security

- **Adaptive Password Hashing:** All user passwords are hashed using `bcrypt` with a per-user salt (cost factor 12) via `backend/app/core/security.py`. Plaintext passwords are never stored or logged.
- **Password Policy:** Registration and password updates enforce a minimum length of 8 characters containing both letters and digits, plus confirmation matching.
- **Server-Side Sessions:** Sessions are stored in the SQLite `sessions` table. Raw session tokens are generated using `secrets.token_urlsafe(48)` (384 bits of entropy) and only their **SHA-256 hash** is stored in the database—meaning a database leak alone cannot replay active session cookies.
- **Cookie Protections:** Session cookies are set with `HttpOnly=true` (mitigating XSS cookie theft) and `SameSite=lax` (mitigating cross-site request forgery). `localStorage` is never used as an authoritative authentication store.
- **Session Revocation:** Logout marks `sessions.revoked_at` in the database and clears the browser cookie.

---

## 2. Authorization & Data Isolation (RBAC)

- **Backend-Enforced Roles:** Every protected endpoint uses FastAPI dependency guards (`require_user`, `require_seller`, `require_admin`). Hiding links in the UI is never relied upon for security.
- **Resource Ownership Checks:**
  - Student sellers can only edit or delete products where `product.owner_user_id == user.id`.
  - Seller order endpoints filter `order_items` strictly to `seller_user_id == user.id`, preventing cross-seller data exposure.
  - Shoppers can only view orders where `order.buyer_id == user.id`.
  - Self-purchase is blocked on both cart addition and transactional checkout (`product.owner_user_id != buyer_id`).
- **Safe Admin Bootstrap:** No default administrator password is hardcoded in source code. Administrators are created via the interactive CLI (`scripts/create_admin.py`) or environment variables.

---

## 3. Financial, Inventory & Payment Security

- **Server-Authoritative Pricing:** Cart totals and unit prices are always re-fetched and computed from the `products` table inside the checkout transaction. Client-submitted prices or totals are never accepted.
- **Integer Kobo Precision:** All currency fields (`price_kobo`, `balance_kobo`, `total_kobo`, `amount_kobo`) are stored as exact integer kobo (`1 NGN = 100 kobo`), eliminating floating-point rounding discrepancies.
- **Immutable Ledger & Atomic Transactions:** Every wallet balance change is paired with a `wallet_transactions` ledger record inside a single SQLite `BEGIN IMMEDIATE` transaction with `CHECK (balance_kobo >= 0)` database constraints.
- **Idempotency Protection:** Checkout requests include a unique `idempotency_key`, preventing duplicate charges from double-clicks or network retries.
- **Paystack Verification & Webhooks:**
  - Secret keys (`PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`) remain strictly on the backend and are never exposed to the frontend or logs.
  - Orders paid via Paystack are never marked paid based on frontend redirects; the backend independently calls Paystack's `/transaction/verify/{reference}` API and verifies both `status == "success"` and `amount >= order.total_kobo`.
  - Incoming webhooks at `/api/checkout/paystack/webhook` are verified with constant-time HMAC-SHA512 (`hmac.compare_digest`).

---

## 4. Input & File Upload Security

- **SQL Injection Prevention:** All queries use SQLAlchemy parameterized statements and ORM bindings.
- **Schema Validation:** Request bodies are strictly validated with Pydantic v2 models (`EmailStr`, length/range bounds).
- **Safe Image Uploads:** Uploaded product and store images (`backend/app/core/uploads.py`) are checked against an allowlist of MIME types (`image/jpeg`, `image/png`, `image/webp`), size-limited (`MAX_UPLOAD_SIZE_MB=5`), verified structurally with Pillow (`Image.verify()`), resized to safe bounds, re-encoded to strip EXIF metadata, and saved under randomized hexadecimal filenames.
- **Secret Hygiene:** `.env`, SQLite databases, and uploaded user files are excluded from version control via `.gitignore`.

---

## 5. Honest Limitation: Plain HTTP on a Local Network

Because Plug415 is designed for zero-configuration offline LAN demonstrations without a public domain or trusted CA certificate, it runs over **HTTP** (`SESSION_COOKIE_SECURE=false` by default).

**Important security implications:**
- Ordinary HTTP traffic over a LAN is **not encrypted in transit**. Credentials, session cookies, and request payloads could be observed by a passive sniffer on an untrusted Wi-Fi network.
- **Operational mitigation:** Run classroom demonstrations only on a **private, controlled Wi-Fi router or lab network** dedicated to the session, and never reuse real personal passwords during testing.
- **Production upgrade path:** For deployment beyond a closed LAN, place Plug415 behind a TLS-terminating reverse proxy (e.g., Nginx or Caddy with HTTPS) and set `SESSION_COOKIE_SECURE=true` in `.env`.
