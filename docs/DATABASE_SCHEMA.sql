-- Plug415 Campus Merchandise Marketplace - SQLite Schema Export
-- Generated directly from SQLAlchemy ORM metadata
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE categories (
	id INTEGER NOT NULL, 
	name VARCHAR(80) NOT NULL, 
	slug VARCHAR(100) NOT NULL, 
	description TEXT NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (name)
);
CREATE UNIQUE INDEX ix_categories_slug ON categories (slug);

CREATE TABLE users (
	id INTEGER NOT NULL, 
	full_name VARCHAR(120) NOT NULL, 
	email VARCHAR(255) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	role VARCHAR(20) NOT NULL, 
	phone VARCHAR(30), 
	department VARCHAR(120), 
	matric_number VARCHAR(50), 
	is_active BOOLEAN NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_users_role CHECK (role IN ('shopper', 'seller', 'admin'))
);
CREATE UNIQUE INDEX ix_users_email ON users (email);
CREATE INDEX ix_users_role ON users (role);

CREATE TABLE admin_activity_logs (
	id INTEGER NOT NULL, 
	admin_user_id INTEGER NOT NULL, 
	action VARCHAR(80) NOT NULL, 
	target_type VARCHAR(60) NOT NULL, 
	target_id VARCHAR(64) NOT NULL, 
	details_json TEXT NOT NULL, 
	ip_address VARCHAR(64), 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(admin_user_id) REFERENCES users (id) ON DELETE RESTRICT
);
CREATE INDEX ix_admin_activity_logs_action ON admin_activity_logs (action);
CREATE INDEX ix_admin_activity_logs_admin_user_id ON admin_activity_logs (admin_user_id);
CREATE INDEX ix_admin_activity_logs_created_at ON admin_activity_logs (created_at);

CREATE TABLE carts (
	id INTEGER NOT NULL, 
	user_id INTEGER, 
	session_token_hash VARCHAR(64), 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX ix_carts_session_token_hash ON carts (session_token_hash);
CREATE UNIQUE INDEX ix_carts_user_id ON carts (user_id);

CREATE TABLE orders (
	id INTEGER NOT NULL, 
	order_number VARCHAR(40) NOT NULL, 
	buyer_id INTEGER NOT NULL, 
	total_kobo BIGINT NOT NULL, 
	payment_method VARCHAR(20) NOT NULL, 
	payment_status VARCHAR(20) NOT NULL, 
	order_status VARCHAR(30) NOT NULL, 
	transaction_reference VARCHAR(80) NOT NULL, 
	idempotency_key VARCHAR(120), 
	delivery_note VARCHAR(300) NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_orders_total_nonneg CHECK (total_kobo >= 0), 
	CONSTRAINT ck_orders_payment_method CHECK (payment_method IN ('wallet', 'paystack')), 
	CONSTRAINT ck_orders_payment_status CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')), 
	CONSTRAINT ck_orders_status CHECK (order_status IN ('pending', 'confirmed', 'processing', 'ready_for_collection', 'completed', 'cancelled')), 
	FOREIGN KEY(buyer_id) REFERENCES users (id) ON DELETE RESTRICT
);
CREATE INDEX ix_orders_buyer_id ON orders (buyer_id);
CREATE INDEX ix_orders_created_at ON orders (created_at);
CREATE UNIQUE INDEX ix_orders_idempotency_key ON orders (idempotency_key);
CREATE UNIQUE INDEX ix_orders_order_number ON orders (order_number);
CREATE INDEX ix_orders_order_status ON orders (order_status);
CREATE UNIQUE INDEX ix_orders_transaction_reference ON orders (transaction_reference);

CREATE TABLE seller_profiles (
	id INTEGER NOT NULL, 
	user_id INTEGER NOT NULL, 
	store_name VARCHAR(120) NOT NULL, 
	store_slug VARCHAR(140) NOT NULL, 
	store_description TEXT NOT NULL, 
	logo_url VARCHAR(500), 
	is_verified BOOLEAN NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX ix_seller_profiles_store_name ON seller_profiles (store_name);
CREATE UNIQUE INDEX ix_seller_profiles_store_slug ON seller_profiles (store_slug);
CREATE UNIQUE INDEX ix_seller_profiles_user_id ON seller_profiles (user_id);

CREATE TABLE sessions (
	id INTEGER NOT NULL, 
	token_hash VARCHAR(64) NOT NULL, 
	user_id INTEGER, 
	ip_address VARCHAR(64), 
	user_agent VARCHAR(300), 
	expires_at DATETIME NOT NULL, 
	created_at DATETIME NOT NULL, 
	last_seen_at DATETIME NOT NULL, 
	revoked_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX ix_sessions_expires_at ON sessions (expires_at);
CREATE UNIQUE INDEX ix_sessions_token_hash ON sessions (token_hash);
CREATE INDEX ix_sessions_user_id ON sessions (user_id);

CREATE TABLE wallets (
	id INTEGER NOT NULL, 
	user_id INTEGER, 
	wallet_type VARCHAR(20) NOT NULL, 
	balance_kobo BIGINT NOT NULL, 
	currency VARCHAR(10) NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_wallets_balance_nonneg CHECK (balance_kobo >= 0), 
	CONSTRAINT ck_wallets_type CHECK (wallet_type IN ('user', 'platform')), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX ix_wallets_user_id ON wallets (user_id);
CREATE INDEX ix_wallets_wallet_type ON wallets (wallet_type);

CREATE TABLE payment_records (
	id INTEGER NOT NULL, 
	order_id INTEGER, 
	user_id INTEGER NOT NULL, 
	provider VARCHAR(20) NOT NULL, 
	reference VARCHAR(80) NOT NULL, 
	idempotency_key VARCHAR(120), 
	amount_kobo BIGINT NOT NULL, 
	currency VARCHAR(10) NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	provider_response_json TEXT NOT NULL, 
	verified_at DATETIME, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_payrec_amount_nonneg CHECK (amount_kobo >= 0), 
	CONSTRAINT ck_payrec_provider CHECK (provider IN ('wallet', 'paystack')), 
	CONSTRAINT ck_payrec_status CHECK (status IN ('initialized', 'pending', 'success', 'failed', 'reversed')), 
	FOREIGN KEY(order_id) REFERENCES orders (id) ON DELETE SET NULL, 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX ix_payment_records_idempotency_key ON payment_records (idempotency_key);
CREATE INDEX ix_payment_records_order_id ON payment_records (order_id);
CREATE UNIQUE INDEX ix_payment_records_reference ON payment_records (reference);
CREATE INDEX ix_payment_records_user_id ON payment_records (user_id);

CREATE TABLE products (
	id INTEGER NOT NULL, 
	sku VARCHAR(64) NOT NULL, 
	name VARCHAR(180) NOT NULL, 
	slug VARCHAR(200) NOT NULL, 
	description TEXT NOT NULL, 
	price_kobo BIGINT NOT NULL, 
	stock_quantity INTEGER NOT NULL, 
	category_id INTEGER NOT NULL, 
	owner_user_id INTEGER NOT NULL, 
	seller_profile_id INTEGER, 
	is_official BOOLEAN NOT NULL, 
	is_demo BOOLEAN NOT NULL, 
	main_image_url VARCHAR(500), 
	status VARCHAR(20) NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_products_price_nonneg CHECK (price_kobo >= 0), 
	CONSTRAINT ck_products_stock_nonneg CHECK (stock_quantity >= 0), 
	CONSTRAINT ck_products_status CHECK (status IN ('active', 'draft', 'out_of_stock', 'archived')), 
	FOREIGN KEY(category_id) REFERENCES categories (id) ON DELETE RESTRICT, 
	FOREIGN KEY(owner_user_id) REFERENCES users (id) ON DELETE RESTRICT, 
	FOREIGN KEY(seller_profile_id) REFERENCES seller_profiles (id) ON DELETE SET NULL
);
CREATE INDEX ix_products_category_id ON products (category_id);
CREATE INDEX ix_products_category_status ON products (category_id, status);
CREATE INDEX ix_products_name ON products (name);
CREATE INDEX ix_products_owner_user_id ON products (owner_user_id);
CREATE INDEX ix_products_seller_profile_id ON products (seller_profile_id);
CREATE UNIQUE INDEX ix_products_sku ON products (sku);
CREATE UNIQUE INDEX ix_products_slug ON products (slug);
CREATE INDEX ix_products_status ON products (status);

CREATE TABLE wallet_transactions (
	id INTEGER NOT NULL, 
	wallet_id INTEGER NOT NULL, 
	reference VARCHAR(80) NOT NULL, 
	transaction_type VARCHAR(30) NOT NULL, 
	amount_kobo BIGINT NOT NULL, 
	balance_before_kobo BIGINT NOT NULL, 
	balance_after_kobo BIGINT NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	order_id INTEGER, 
	description VARCHAR(300) NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_wtx_amount_pos CHECK (amount_kobo > 0), 
	CONSTRAINT ck_wtx_balance_after_nonneg CHECK (balance_after_kobo >= 0), 
	CONSTRAINT ck_wtx_type CHECK (transaction_type IN ('initial_credit', 'purchase_debit', 'seller_credit', 'platform_credit', 'refund_credit', 'refund_debit', 'admin_adjustment')), 
	CONSTRAINT ck_wtx_status CHECK (status IN ('completed', 'pending', 'failed', 'reversed')), 
	FOREIGN KEY(wallet_id) REFERENCES wallets (id) ON DELETE RESTRICT, 
	FOREIGN KEY(order_id) REFERENCES orders (id) ON DELETE SET NULL
);
CREATE INDEX ix_wallet_transactions_created_at ON wallet_transactions (created_at);
CREATE INDEX ix_wallet_transactions_order_id ON wallet_transactions (order_id);
CREATE UNIQUE INDEX ix_wallet_transactions_reference ON wallet_transactions (reference);
CREATE INDEX ix_wallet_transactions_transaction_type ON wallet_transactions (transaction_type);
CREATE INDEX ix_wallet_transactions_wallet_id ON wallet_transactions (wallet_id);

CREATE TABLE cart_items (
	id INTEGER NOT NULL, 
	cart_id INTEGER NOT NULL, 
	product_id INTEGER NOT NULL, 
	quantity INTEGER NOT NULL, 
	created_at DATETIME NOT NULL, 
	updated_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT uq_cart_items_cart_product UNIQUE (cart_id, product_id), 
	CONSTRAINT ck_cart_items_qty_pos CHECK (quantity > 0), 
	FOREIGN KEY(cart_id) REFERENCES carts (id) ON DELETE CASCADE, 
	FOREIGN KEY(product_id) REFERENCES products (id) ON DELETE CASCADE
);
CREATE INDEX ix_cart_items_cart_id ON cart_items (cart_id);
CREATE INDEX ix_cart_items_product_id ON cart_items (product_id);

CREATE TABLE order_items (
	id INTEGER NOT NULL, 
	order_id INTEGER NOT NULL, 
	product_id INTEGER, 
	seller_user_id INTEGER NOT NULL, 
	seller_profile_id INTEGER, 
	is_official BOOLEAN NOT NULL, 
	product_name_snapshot VARCHAR(180) NOT NULL, 
	product_sku_snapshot VARCHAR(64) NOT NULL, 
	product_image_snapshot VARCHAR(500), 
	unit_price_kobo BIGINT NOT NULL, 
	quantity INTEGER NOT NULL, 
	line_total_kobo BIGINT NOT NULL, 
	item_status VARCHAR(30) NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_order_items_unit_nonneg CHECK (unit_price_kobo >= 0), 
	CONSTRAINT ck_order_items_qty_pos CHECK (quantity > 0), 
	CONSTRAINT ck_order_items_line_nonneg CHECK (line_total_kobo >= 0), 
	CONSTRAINT ck_order_items_status CHECK (item_status IN ('pending', 'confirmed', 'processing', 'ready_for_collection', 'completed', 'cancelled')), 
	FOREIGN KEY(order_id) REFERENCES orders (id) ON DELETE CASCADE, 
	FOREIGN KEY(product_id) REFERENCES products (id) ON DELETE SET NULL, 
	FOREIGN KEY(seller_user_id) REFERENCES users (id) ON DELETE RESTRICT, 
	FOREIGN KEY(seller_profile_id) REFERENCES seller_profiles (id) ON DELETE SET NULL
);
CREATE INDEX ix_order_items_order_id ON order_items (order_id);
CREATE INDEX ix_order_items_product_id ON order_items (product_id);
CREATE INDEX ix_order_items_seller_profile_id ON order_items (seller_profile_id);
CREATE INDEX ix_order_items_seller_user_id ON order_items (seller_user_id);

CREATE TABLE product_images (
	id INTEGER NOT NULL, 
	product_id INTEGER NOT NULL, 
	image_url VARCHAR(500) NOT NULL, 
	alt_text VARCHAR(200) NOT NULL, 
	sort_order INTEGER NOT NULL, 
	is_primary BOOLEAN NOT NULL, 
	created_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(product_id) REFERENCES products (id) ON DELETE CASCADE
);
CREATE INDEX ix_product_images_product_id ON product_images (product_id);
