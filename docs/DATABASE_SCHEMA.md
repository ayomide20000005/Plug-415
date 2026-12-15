# Plug415 Database Schema Documentation

Plug415 uses a normalized relational **SQLite** database (`data/plug415.db`) with `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, and `PRAGMA busy_timeout = 5000`.

The complete executable SQL DDL export is available in [DATABASE_SCHEMA.sql](DATABASE_SCHEMA.sql) (generated via `python scripts/export_schema.py`).

---

## 1. Entity Summary (14 Tables)

| Table | Purpose | Key Constraints & Integrity Rules |
|---|---|---|
| `users` | Registered shoppers, student sellers, and platform administrators | `email` UNIQUE; `CHECK (role IN ('shopper','seller','admin'))` |
| `seller_profiles` | Independent student store metadata (name, slug, description, logo) | `user_id` UNIQUE FK → `users(id) ON DELETE CASCADE`; `store_name` & `store_slug` UNIQUE |
| `categories` | Product catalogue categories | `name` & `slug` UNIQUE |
| `products` | Official departmental & student seller merchandise | `sku` & `slug` UNIQUE; `CHECK (price_kobo >= 0)`; `CHECK (stock_quantity >= 0)`; FK → `categories(id) ON DELETE RESTRICT`, `users(id) ON DELETE RESTRICT`, `seller_profiles(id) ON DELETE SET NULL` |
| `product_images` | Primary & gallery images per product (relative `/uploads/...` paths) | FK → `products(id) ON DELETE CASCADE` |
| `sessions` | Server-side authentication & guest sessions | `token_hash` (SHA-256) UNIQUE; FK → `users(id) ON DELETE CASCADE` |
| `carts` | Persistent shopping carts linked to `user_id` or guest `session_token_hash` | `user_id` UNIQUE; `session_token_hash` UNIQUE |
| `cart_items` | Line items inside a cart | `UNIQUE(cart_id, product_id)`; `CHECK (quantity > 0)`; FK → `carts(id)` & `products(id) ON DELETE CASCADE` |
| `wallets` | Virtual currency wallets (`user` wallets + 1 `platform` treasury wallet) | `CHECK (balance_kobo >= 0)`; `CHECK (wallet_type IN ('user','platform'))`; FK → `users(id) ON DELETE RESTRICT` |
| `wallet_transactions` | Immutable financial ledger for every balance mutation | `reference` UNIQUE; `CHECK (amount_kobo > 0)`; `CHECK (balance_after_kobo >= 0)`; FK → `wallets(id) ON DELETE RESTRICT`, `orders(id) ON DELETE SET NULL` |
| `orders` | Customer purchase orders | `order_number`, `transaction_reference`, `idempotency_key` UNIQUE; `CHECK (total_kobo >= 0)`; FK → `users(id) ON DELETE RESTRICT` |
| `order_items` | Immutable purchase-time snapshots of each ordered product | FK → `orders(id) ON DELETE CASCADE`, `products(id) ON DELETE SET NULL`, `users(id) ON DELETE RESTRICT`; preserves order history even if a product is removed |
| `payment_records` | Audit log for virtual wallet & Paystack payment attempts/verifications | `reference` & `idempotency_key` UNIQUE; FK → `orders(id) ON DELETE SET NULL`, `users(id) ON DELETE RESTRICT` |
| `admin_activity_logs` | Audit trail of all mutating administrator operations | FK → `users(id) ON DELETE RESTRICT` |

---

## 2. Monetary Precision & Historical Preservation

- **Exact Integer Representation:** All prices, subtotals, order totals, and wallet balances are stored in **kobo** (`BIGINT`, where `₦50,000.00 = 5,000,000` kobo).
- **Safe Product Deletion:** `order_items` stores `product_name_snapshot`, `product_sku_snapshot`, `product_image_snapshot`, and `unit_price_kobo` at checkout time, and references `products(id)` with `ON DELETE SET NULL`. Additionally, deleting a product with existing order history automatically archives it (`status = 'archived'`) rather than hard-deleting it.
- **Financial Protection:** `wallets` and `wallet_transactions` use `ON DELETE RESTRICT` to prevent accidental cascading deletion of financial audit records.
