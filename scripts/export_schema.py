"""Export the complete Plug415 SQLite DDL schema to docs/DATABASE_SCHEMA.sql."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from sqlalchemy.dialects import sqlite  # noqa: E402
from sqlalchemy.schema import CreateIndex, CreateTable  # noqa: E402
from app.database.base import Base  # noqa: E402
import app.models  # noqa: F401, E402


def export_schema(output_path: Path) -> None:
    lines = [
        "-- Plug415 Campus Merchandise Marketplace - SQLite Schema Export",
        "-- Generated directly from SQLAlchemy ORM metadata",
        "PRAGMA foreign_keys = ON;",
        "PRAGMA journal_mode = WAL;",
        "",
    ]
    dialect = sqlite.dialect()
    for table in Base.metadata.sorted_tables:
        ddl = str(CreateTable(table).compile(dialect=dialect)).strip()
        lines.append(f"{ddl};")
        for idx in sorted(table.indexes, key=lambda i: i.name or ""):
            idx_ddl = str(CreateIndex(idx).compile(dialect=dialect)).strip()
            lines.append(f"{idx_ddl};")
        lines.append("")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"Exported schema to {output_path}")


if __name__ == "__main__":
    export_schema(ROOT / "docs" / "DATABASE_SCHEMA.sql")
