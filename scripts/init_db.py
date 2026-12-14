"""Initialize the Plug415 SQLite database, WAL mode, platform wallet, and categories."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.database.init_db import init_database  # noqa: E402


if __name__ == "__main__":
    no_demo = "--no-demo" in sys.argv
    info = init_database(seed_demo=not no_demo)
    print("Plug415 database initialized successfully.")
    print(f"  Categories ready:      {info['categories_count']}")
    print(f"  Admin account present: {info['admin_present']}")
    print(f"  Demo products seeded:  {info['demo_products_created']}")
    if not info["admin_present"]:
        print("\nNext step: create an administrator account using:")
        print("  python scripts/create_admin.py")
