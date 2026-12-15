export interface SellerProfile {
  id: number;
  user_id: number;
  store_name: string;
  store_slug: string;
  store_description: string;
  logo_url: string | null;
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: 'shopper' | 'seller' | 'admin';
  phone: string | null;
  department: string | null;
  matric_number: string | null;
  is_active: boolean;
  created_at: string;
  wallet_balance_kobo: number;
  seller_profile: SellerProfile | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
  product_count: number;
}

export interface ProductImage {
  id: number;
  image_url: string;
  alt_text: string;
  sort_order: number;
  is_primary: boolean;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  slug: string;
  description: string;
  price_kobo: number;
  stock_quantity: number;
  category_id: number;
  category_name: string;
  category_slug: string;
  owner_user_id: number;
  owner_name: string;
  seller_profile_id: number | null;
  store_name: string | null;
  is_official: boolean;
  is_demo: boolean;
  main_image_url: string | null;
  status: 'active' | 'draft' | 'out_of_stock' | 'archived';
  images: ProductImage[];
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  id: number;
  product_id: number;
  product_name: string;
  product_slug: string;
  product_sku: string;
  main_image_url: string | null;
  unit_price_kobo: number;
  quantity: number;
  line_total_kobo: number;
  stock_quantity: number;
  status: string;
  is_official: boolean;
  store_name: string | null;
  is_own_product: boolean;
}

export interface Cart {
  items: CartItem[];
  item_count: number;
  subtotal_kobo: number;
  total_kobo: number;
}

export interface WalletTransaction {
  id: number;
  wallet_id: number;
  reference: string;
  transaction_type: string;
  amount_kobo: number;
  balance_before_kobo: number;
  balance_after_kobo: number;
  status: string;
  order_id: number | null;
  description: string;
  created_at: string;
}

export interface Wallet {
  id: number;
  wallet_type: string;
  balance_kobo: number;
  currency: string;
  transactions: WalletTransaction[];
}

export interface OrderItem {
  id: number;
  product_id: number | null;
  seller_user_id: number;
  seller_name: string;
  store_name: string | null;
  is_official: boolean;
  product_name_snapshot: string;
  product_sku_snapshot: string;
  product_image_snapshot: string | null;
  unit_price_kobo: number;
  quantity: number;
  line_total_kobo: number;
  item_status: string;
}

export interface Order {
  id: number;
  order_number: string;
  buyer_id: number;
  buyer_name: string;
  buyer_email: string;
  total_kobo: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  transaction_reference: string;
  delivery_note: string;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface SystemInfo {
  app_name: string;
  environment: string;
  payment_provider: string;
  paystack_enabled: boolean;
  paystack_public_key: string;
  initial_wallet_naira: number;
  lan_ip: string;
  lan_ips: string[];
  port: number;
  lan_url: string;
  mdns_enabled?: boolean;
  mdns_active?: boolean;
  mdns_hostname?: string;
  mdns_url?: string;
}
