"""Main FastAPI entry point for Plug415 (API + local uploads + built SPA static serving)."""
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api import admin, auth, cart, catalog, checkout, orders, seller, system, wallet
from app.core.config import settings
from app.core.network import get_primary_lan_ip
from app.core.uploads import ensure_upload_dirs
from app.database.init_db import init_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_upload_dirs()
    init_database(seed_demo=True)
    lan_ip = get_primary_lan_ip()
    print("=" * 60)
    print(f"  {settings.APP_NAME} — LAN Campus Merchandise Marketplace")
    print(f"  Local URL:  http://127.0.0.1:{settings.APP_PORT}")
    print(f"  LAN URL:    http://{lan_ip}:{settings.APP_PORT}")
    print(f"  API Docs:   http://{lan_ip}:{settings.APP_PORT}/docs")
    print("=" * 60)
    yield


app = FastAPI(
    title="Plug415 Campus Merchandise Marketplace API",
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS for local development (Vite dev server)
if settings.cors_origins_list:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Register API routers
app.include_router(system.router)
app.include_router(auth.router)
app.include_router(catalog.router)
app.include_router(cart.router)
app.include_router(wallet.router)
app.include_router(checkout.router)
app.include_router(orders.router)
app.include_router(seller.router)
app.include_router(admin.router)

# Serve locally uploaded product & store images
ensure_upload_dirs()
app.mount("/uploads", StaticFiles(directory=str(settings.upload_path)), name="uploads")

# Serve built React frontend in LAN / production mode
dist_dir = settings.frontend_dist_path
if dist_dir.exists() and (dist_dir / "index.html").exists():
    assets_dir = dist_dir / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path.startswith("uploads/"):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = (dist_dir / full_path).resolve()
        if full_path and candidate.is_file() and str(candidate).startswith(str(dist_dir.resolve())):
            return FileResponse(candidate)
        return FileResponse(dist_dir / "index.html")
