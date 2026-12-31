from alembic import context

from app.database.session import Base, engine
from app.models import (
    analysis,  # register Phase 2 tables
    intelligence,  # register Phase 3 tables
    scope,  # register scope controls
)
from app.models.project import Project, Workspace  # register tables


def run():
    if context.is_offline_mode():
        context.configure(url=engine.url, target_metadata=Base.metadata, literal_binds=True)
        with context.begin_transaction():
            context.run_migrations()
    else:
        with engine.connect() as connection:
            context.configure(
                connection=connection,
                target_metadata=Base.metadata,
                render_as_batch=engine.dialect.name == "sqlite",
            )
            with context.begin_transaction():
                if connection.dialect.name == "postgresql":
                    # One transactional migrator, even if rolling releases overlap.
                    if not connection.exec_driver_sql(
                        "SELECT pg_try_advisory_xact_lock(861035211)"
                    ).scalar_one():
                        raise RuntimeError("Another BriefReady migration is in progress")
                context.run_migrations()


run()
