from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


class Base(DeclarativeBase):
    pass


sqlite = settings.database_url.startswith("sqlite")
options = {}
connect = {"check_same_thread": False} if sqlite else {}
if not sqlite:
    options = dict(
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        pool_timeout=3,
        pool_recycle=900,
    )
    connect = {"connect_timeout": 4}
    if settings.app_env == "production":
        from sqlalchemy.engine import make_url

        connect["sslmode"] = make_url(settings.database_url).query.get("sslmode", "require")
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    hide_parameters=True,
    connect_args=connect,
    **options,
)
if sqlite:

    @event.listens_for(engine, "connect")
    def enable_fk(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")


SessionFactory = sessionmaker(engine, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    with SessionFactory() as db:
        yield db
