"""Generate a cryptographically secure SECRET_KEY for Plug415."""
import secrets
import sys
from pathlib import Path

DEFAULT_ENV_TEMPLATE = """# Plug415 Application Configuration
APP_NAME=Plug415
APP_ENV=development
APP_HOST=0.0.0.0
APP_PORT=8000

# Database (SQLite with WAL mode & FK enforcement)
DATABASE_URL=sqlite:///./data/plug415.db
SQLITE_BUSY_TIMEOUT_MS=5000

# Security & Sessions
SECRET_KEY={secret_key}
SESSION_COOKIE_NAME=plug415_session
SESSION_COOKIE_SECURE=false
SESSION_COOKIE_HTTPONLY=true
SESSION_COOKIE_SAMESITE=lax
SESSION_EXPIRE_HOURS=168

# Uploads
UPLOAD_DIR=backend/uploads
MAX_UPLOAD_SIZE_MB=5

# Virtual Wallet (values in Naira; stored internally as integer kobo)
INITIAL_WALLET_BALANCE=50000

# Payment Provider: "wallet" (default, offline) or "paystack" (optional online test mode)
PAYMENT_PROVIDER=wallet
PAYSTACK_SECRET_KEY=
PAYSTACK_PUBLIC_KEY=
PAYSTACK_CALLBACK_URL=
PAYSTACK_WEBHOOK_SECRET=

# Optional Admin Bootstrap (used by scripts/create_admin.py or first-run CLI)
ADMIN_BOOTSTRAP_NAME=
ADMIN_BOOTSTRAP_EMAIL=
ADMIN_BOOTSTRAP_PASSWORD=

# CORS (comma-separated origins for Vite dev mode; empty = same-origin production mode)
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
"""


def generate_secret(nbytes: int = 48) -> str:
    return secrets.token_urlsafe(nbytes)


if __name__ == "__main__":
    key = generate_secret()
    print(key)
    if "--write-env" in sys.argv:
        root = Path(__file__).resolve().parent.parent
        env_file = root / ".env"
        if env_file.exists():
            text = env_file.read_text(encoding="utf-8")
            lines = []
            replaced = False
            for line in text.splitlines():
                if line.startswith("SECRET_KEY="):
                    lines.append(f"SECRET_KEY={key}")
                    replaced = True
                else:
                    lines.append(line)
            if not replaced:
                lines.append(f"SECRET_KEY={key}")
            env_file.write_text("\n".join(lines) + "\n", encoding="utf-8")
        else:
            env_file.write_text(DEFAULT_ENV_TEMPLATE.format(secret_key=key), encoding="utf-8")
        print(f"Updated {env_file} with a new SECRET_KEY.")
