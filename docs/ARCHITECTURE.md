# Plug415 System Architecture

Plug415 follows a clean **three-tier client-server architecture** optimized for offline-capable local area network (LAN) deployment from a single host machine.

---

## 1. Three-Tier Overview

```text
+-----------------------------------------------------------------------+
|  TIER 1: PRESENTATION TIER (LAN Client Devices)                       |
|  Phones, Tablets, Laptops accessing http://<HOST_IP>:8000             |
|  - React 18 + TypeScript SPA (bundled locally via Vite)               |
|  - Host-relative Fetch API calls (/api/*) with HttpOnly cookies       |
|  - Zero external CDNs, fonts, or third-party scripts                  |
+-----------------------------------+-----------------------------------+
                                    | HTTP over Local Area Network (Port 8000)
                                    v
+-----------------------------------------------------------------------+
|  TIER 2: APPLICATION TIER (Host Computer - FastAPI / Uvicorn)         |
|  - Static SPA & Local Media Server (/assets, /uploads)                |
|  - Session & RBAC Middleware (shopper, seller, admin)                 |
|  - REST API Routers: auth, catalog, cart, wallet, checkout,           |
|    orders, seller, admin, system                                      |
|  - Service Layer:                                                     |
|      * WalletService (integer kobo ledger)                            |
|      * CheckoutService (BEGIN IMMEDIATE + atomic stock deduction)     |
|      * PaystackService (optional server-side verify & HMAC webhook)   |
|      * AuditService (admin activity logging)                          |
+-----------------------------------+-----------------------------------+
                                    | SQLAlchemy 2.x ORM & Core SQL
                                    v
+-----------------------------------------------------------------------+
|  TIER 3: DATA TIER (Host Filesystem)                                  |
|  - SQLite Database (data/plug415.db)                                  |
|      * WAL Journal Mode (concurrent readers + serialized writers)     |
|      * PRAGMA foreign_keys = ON                                       |
|      * PRAGMA busy_timeout = 5000 ms                                  |
|      * 14 normalized tables with CHECK, UNIQUE, and FK constraints    |
|  - Local Media Storage (backend/uploads/products, stores, seed)       |
+-----------------------------------------------------------------------+
```

---

## 2. Role Separation & Access Control

| Role | Capabilities | Backend Guard |
|---|---|---|
| **Regular Shopper** | Browse, search, filter, cart, checkout, wallet ledger, order history, profile, activate seller store | `require_user` |
| **Student Seller** | All Shopper capabilities + store profile, product CRUD, local image uploads, own-product order fulfillment, sales history | `require_seller` + ownership checks (`product.owner_user_id == user.id`, `order_item.seller_user_id == user.id`) |
| **Platform Administrator** | All capabilities + official departmental products, category management, global inventory/order management, user & seller moderation, platform treasury & ledger inspection, audit logs | `require_admin` |

---

## 3. Request & Session Lifecycle

1. Clients send requests to host-relative paths (`/api/...`) with `credentials: "include"`.
2. On login or registration, the backend generates a 48-byte URL-safe random token (`secrets.token_urlsafe(48)`), stores its **SHA-256 hash** in the `sessions` table, and sets an `HttpOnly`, `SameSite=Lax` cookie (`plug415_session`).
3. If an unauthenticated visitor adds items to their cart, a guest session row and `carts` row keyed by `session_token_hash` are created. Upon login or registration, guest cart items are automatically merged into the authenticated user's cart.
4. On logout, the server sets `revoked_at` on the database session record and instructs the browser to delete the cookie.

---

## 4. Transactional Checkout Architecture

Checkout (`backend/app/services/checkout_service.py`) runs inside `immediate_session()`, which opens a dedicated SQLite connection with `isolation_level="AUTOCOMMIT"` and issues `BEGIN IMMEDIATE`:

1. **Idempotency check:** Rejects duplicate charges by returning any existing order matching `(buyer_id, idempotency_key)`.
2. **Authoritative pricing:** Reads `price_kobo` and `stock_quantity` from `products` on the server—client totals are ignored.
3. **Self-purchase prevention:** Verifies `product.owner_user_id != buyer_id`.
4. **Atomic conditional stock deduction:**
   ```sql
   UPDATE products
   SET stock_quantity = stock_quantity - :quantity,
       status = CASE WHEN stock_quantity - :quantity = 0 THEN 'out_of_stock' ELSE status END
   WHERE id = :product_id AND status = 'active' AND stock_quantity >= :quantity;
   ```
   If `rowcount != 1`, the transaction rolls back immediately with HTTP `409 Conflict`.
5. **Atomic wallet transfer & ledger recording:** Debits buyer wallet (`WHERE balance_kobo >= :total`), credits each student seller's wallet or the Platform Treasury Wallet (for official departmental items), creates `orders`, `order_items`, `wallet_transactions`, and `payment_records`, clears `cart_items`, and commits.
