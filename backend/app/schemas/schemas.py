"""Pydantic request and response schemas for Plug415 API."""
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ---------- Auth & User ----------

class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    password_confirmation: str = Field(..., min_length=8, max_length=128)
    phone: Optional[str] = Field(default=None, max_length=30)
    department: Optional[str] = Field(default=None, max_length=120)
    matric_number: Optional[str] = Field(default=None, max_length=50)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    department: Optional[str] = Field(default=None, max_length=120)
    matric_number: Optional[str] = Field(default=None, max_length=50)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)
    new_password_confirmation: str = Field(..., min_length=8, max_length=128)


class SellerProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    store_name: str
    store_slug: str
    store_description: str
    logo_url: Optional[str] = None
    is_verified: bool
    is_active: bool
    created_at: datetime


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: str
    phone: Optional[str] = None
    department: Optional[str] = None
    matric_number: Optional[str] = None
    is_active: bool
    created_at: datetime
    wallet_balance_kobo: int = 0
    seller_profile: Optional[SellerProfileOut] = None


# ---------- Seller ----------

class SellerActivateRequest(BaseModel):
    store_name: str = Field(..., min_length=2, max_length=120)
    store_description: str = Field(default="", max_length=1000)


class SellerProfileUpdateRequest(BaseModel):
    store_name: str = Field(..., min_length=2, max_length=120)
    store_description: str = Field(default="", max_length=1000)


# ---------- Category & Product ----------

class CategoryCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    description: str = Field(default="", max_length=500)
    is_active: bool = True


class CategoryUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    description: Optional[str] = Field(default=None, max_length=500)
    is_active: Optional[bool] = None


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    description: str
    is_active: bool
    product_count: int = 0


class ProductImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    image_url: str
    alt_text: str
    sort_order: int
    is_primary: bool


class ProductCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=180)
    description: str = Field(default="", max_length=4000)
    price_naira: float = Field(..., ge=0)
    stock_quantity: int = Field(..., ge=0)
    category_id: int
    status: str = Field(default="active")
    main_image_url: Optional[str] = None
    additional_image_urls: List[str] = Field(default_factory=list)


class ProductUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=180)
    description: Optional[str] = Field(default=None, max_length=4000)
    price_naira: Optional[float] = Field(default=None, ge=0)
    stock_quantity: Optional[int] = Field(default=None, ge=0)
    category_id: Optional[int] = None
    status: Optional[str] = None
    main_image_url: Optional[str] = None
    additional_image_urls: Optional[List[str]] = None


class ProductOut(BaseModel):
    id: int
    sku: str
    name: str
    slug: str
    description: str
    price_kobo: int
    stock_quantity: int
    category_id: int
    category_name: str
    category_slug: str
    owner_user_id: int
    owner_name: str
    seller_profile_id: Optional[int] = None
    store_name: Optional[str] = None
    is_official: bool
    is_demo: bool
    main_image_url: Optional[str] = None
    status: str
    images: List[ProductImageOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


# ---------- Cart ----------

class CartItemAddRequest(BaseModel):
    product_id: int
    quantity: int = Field(default=1, ge=1, le=99)


class CartItemUpdateRequest(BaseModel):
    quantity: int = Field(..., ge=0, le=99)


class CartItemOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    product_slug: str
    product_sku: str
    main_image_url: Optional[str] = None
    unit_price_kobo: int
    quantity: int
    line_total_kobo: int
    stock_quantity: int
    status: str
    is_official: bool
    store_name: Optional[str] = None
    is_own_product: bool = False


class CartOut(BaseModel):
    items: List[CartItemOut]
    item_count: int
    subtotal_kobo: int
    total_kobo: int


# ---------- Wallet ----------

class WalletTransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    wallet_id: int
    reference: str
    transaction_type: str
    amount_kobo: int
    balance_before_kobo: int
    balance_after_kobo: int
    status: str
    order_id: Optional[int] = None
    description: str
    created_at: datetime


class WalletOut(BaseModel):
    id: int
    wallet_type: str
    balance_kobo: int
    currency: str
    transactions: List[WalletTransactionOut] = Field(default_factory=list)


# ---------- Checkout & Orders ----------

class CheckoutRequest(BaseModel):
    payment_method: str = Field(default="wallet")
    idempotency_key: Optional[str] = Field(default=None, max_length=120)
    delivery_note: str = Field(default="", max_length=300)


class OrderItemOut(BaseModel):
    id: int
    product_id: Optional[int] = None
    seller_user_id: int
    seller_name: str
    store_name: Optional[str] = None
    is_official: bool
    product_name_snapshot: str
    product_sku_snapshot: str
    product_image_snapshot: Optional[str] = None
    unit_price_kobo: int
    quantity: int
    line_total_kobo: int
    item_status: str


class OrderOut(BaseModel):
    id: int
    order_number: str
    buyer_id: int
    buyer_name: str
    buyer_email: str
    total_kobo: int
    payment_method: str
    payment_status: str
    order_status: str
    transaction_reference: str
    delivery_note: str
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemOut] = Field(default_factory=list)


class OrderStatusUpdateRequest(BaseModel):
    status: str


class AdminUserStatusRequest(BaseModel):
    is_active: bool


class AdminSellerStatusRequest(BaseModel):
    is_active: Optional[bool] = None
    is_verified: Optional[bool] = None
