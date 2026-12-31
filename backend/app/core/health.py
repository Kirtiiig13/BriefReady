"""The renderer should route traffic only after connectivity and the expected migration are verified."""

from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError

from app.models.project import Project
from app.models.scope import ScopeVersion

EXPECTED_HEAD = "0004"


def ready(db):
    try:
        versions = db.scalars(text("select version_num from alembic_version")).all()
        if versions != [EXPECTED_HEAD]:
            return False
        db.execute(select(Project.id).limit(1))
        db.execute(select(ScopeVersion.id).limit(1))
        return True
    except SQLAlchemyError:
        return False
