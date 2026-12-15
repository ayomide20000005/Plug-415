"""Application configuration loaded from environment variables."""
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Plug415"
    APP_ENV: str = "development"
    APP_HOST: str = "0.0.0.0"
    APP_PORT: int = 8000

    # Local Network mDNS (Multicast DNS)
    MDNS_ENABLED: bool = True
    MDNS_HOSTNAME: str = "plug415"
    MDNS_ADVERTISE_PORT: int = 80

    DATABASE_URL: str = "sqlite:///./data/plug415.db"
    SQLITE_BUSY_TIMEOUT_MS: int = 5000

    SECRET_KEY: str = "dev-insecure-fallback-change-me"
    SESSION_COOKIE_NAME: str = "plug415_session"
    SESSION_COOKIE_SECURE: bool = False
    SESSION_COOKIE_HTTPONLY: bool = True
    SESSION_COOKIE_SAMESITE: str = "lax"
    SESSION_EXPIRE_HOURS: int = 168

    UPLOAD_DIR: str = "backend/uploads"
    MAX_UPLOAD_SIZE_MB: int = 5

    INITIAL_WALLET_BALANCE: int = 50000  # In Naira

    PAYMENT_PROVIDER: str = "wallet"
    PAYSTACK_SECRET_KEY: str = ""
    PAYSTACK_PUBLIC_KEY: str = ""
    PAYSTACK_CALLBACK_URL: str = ""
    PAYSTACK_WEBHOOK_SECRET: str = ""

    ADMIN_BOOTSTRAP_NAME: str = ""
    ADMIN_BOOTSTRAP_EMAIL: str = ""
    ADMIN_BOOTSTRAP_PASSWORD: str = ""

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def project_root(self) -> Path:
        return PROJECT_ROOT

    @property
    def upload_path(self) -> Path:
        p = Path(self.UPLOAD_DIR)
        if not p.is_absolute():
            p = PROJECT_ROOT / p
        return p

    @property
    def frontend_dist_path(self) -> Path:
        return PROJECT_ROOT / "frontend" / "dist"

    @property
    def resolved_database_url(self) -> str:
        url = self.DATABASE_URL
        if url.startswith("sqlite:///./"):
            rel = url[len("sqlite:///./"):]
            abs_path = (PROJECT_ROOT / rel).resolve()
            abs_path.parent.mkdir(parents=True, exist_ok=True)
            return f"sqlite:///{abs_path.as_posix()}"
        return url

    @property
    def initial_wallet_kobo(self) -> int:
        return int(self.INITIAL_WALLET_BALANCE) * 100

    @property
    def max_upload_bytes(self) -> int:
        return int(self.MAX_UPLOAD_SIZE_MB) * 1024 * 1024

    @property
    def cors_origins_list(self) -> List[str]:
        if not self.CORS_ORIGINS.strip():
            return []
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def paystack_configured(self) -> bool:
        return bool(self.PAYSTACK_SECRET_KEY.strip() and self.PAYSTACK_PUBLIC_KEY.strip())


settings = Settings()
