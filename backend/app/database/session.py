"""SQLite engine with WAL mode, foreign key enforcement, and busy timeout."""
from contextlib import contextmanager
from typing import Generator
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

db_url = settings.resolved_database_url
is_sqlite = db_url.startswith("sqlite")

engine = create_engine(
    db_url,
    connect_args={"check_same_thread": False, "timeout": settings.SQLITE_BUSY_TIMEOUT_MS / 1000.0}
    if is_sqlite
    else {},
    future=True,
    pool_pre_ping=True,
)

if is_sqlite:
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON;")
        cursor.execute("PRAGMA journal_mode=WAL;")
        cursor.execute("PRAGMA synchronous=NORMAL;")
        cursor.execute(f"PRAGMA busy_timeout={int(settings.SQLITE_BUSY_TIMEOUT_MS)};")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@contextmanager
def immediate_session() -> Generator[Session, None, None]:
    """
    Open a dedicated SQLAlchemy Session inside an explicit SQLite
    BEGIN IMMEDIATE transaction so concurrent checkouts acquire a RESERVED
    write lock up front, serialize cleanly, and roll back atomically on error.
    """
    if not is_sqlite:
        db = SessionLocal()
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()
        return

    conn = engine.connect().execution_options(isolation_level="AUTOCOMMIT")
    db = Session(bind=conn, autocommit=False, autoflush=False, future=True)
    conn.exec_driver_sql("BEGIN IMMEDIATE")
    try:
        yield db
        db.flush()
        conn.exec_driver_sql("COMMIT")
    except Exception:
        try:
            conn.exec_driver_sql("ROLLBACK")
        except Exception:
            pass
        raise
    finally:
        db.close()
        conn.close()
