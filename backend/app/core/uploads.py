"""Secure local image upload validation and storage."""
import io
import secrets
from pathlib import Path
from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.core.config import settings

ALLOWED_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

ALLOWED_PIL_FORMATS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}


async def save_uploaded_image(file: UploadFile, subfolder: str = "products") -> str:
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image type. Allowed formats: JPEG, PNG, WebP.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if len(content) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    # Verify actual image binary using Pillow (prevents spoofed MIME types)
    try:
        with Image.open(io.BytesIO(content)) as img:
            img.verify()
        with Image.open(io.BytesIO(content)) as img:
            fmt = (img.format or "").upper()
            if fmt not in ALLOWED_PIL_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid image format. Only JPEG, PNG, and WebP are accepted.",
                )
            ext = ALLOWED_PIL_FORMATS[fmt]
            # Re-encode cleanly to strip EXIF/metadata and ensure safe dimensions
            if img.width > 2000 or img.height > 2000:
                img.thumbnail((2000, 2000))
            if fmt == "JPEG" and img.mode not in ("RGB", "L"):
                img = img.convert("RGB")

            target_dir = settings.upload_path / subfolder
            target_dir.mkdir(parents=True, exist_ok=True)
            filename = f"{secrets.token_hex(12)}{ext}"
            dest = target_dir / filename
            img.save(dest, format=fmt, optimize=True)
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is not a valid image.",
        )

    return f"/uploads/{subfolder}/{filename}"


def ensure_upload_dirs() -> None:
    for sub in ("products", "stores", "seed"):
        d = settings.upload_path / sub
        d.mkdir(parents=True, exist_ok=True)
        gitkeep = d / ".gitkeep"
        if sub != "seed" and not gitkeep.exists():
            gitkeep.write_text("", encoding="utf-8")
