from uuid import UUID

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import select

from app.models.project import Project
from app.schemas.projects import CreateProject, EditProject, ProjectOut, Summary
from app.services.workspaces import DB, Owner

router = APIRouter(tags=["Workspace"])


@router.post("/session", status_code=204)
def open_workspace(owner: Owner) -> None:
    """Create a browser workspace if no valid cookie exists."""
    return None


def owned(project_id: UUID, owner: Owner, db: DB) -> Project:
    item = db.scalar(
        select(Project).where(
            Project.id == project_id,
            Project.workspace_id == owner.id,
        )
    )
    if not item:
        raise HTTPException(404, "Project not found")
    return item


@router.get("/projects", response_model=list[Summary])
def projects(owner: Owner, db: DB):
    return db.scalars(
        select(Project)
        .where(
            Project.workspace_id == owner.id,
        )
        .order_by(Project.updated_at.desc(), Project.id)
    ).all()


@router.post("/projects", response_model=ProjectOut, status_code=201)
def create(data: CreateProject, owner: Owner, db: DB):
    item = Project(workspace_id=owner.id, **data.model_dump())
    db.add(item)
    db.commit()
    return item


@router.get("/projects/{project_id}", response_model=ProjectOut)
def get(project_id: UUID, owner: Owner, db: DB):
    return owned(project_id, owner, db)


@router.patch("/projects/{project_id}", response_model=ProjectOut)
def update(project_id: UUID, data: EditProject, owner: Owner, db: DB):
    item = owned(project_id, owner, db)
    if data.version is not None and item.version != data.version:
        raise HTTPException(409, "This project changed in another tab. Reopen it before saving.")
    for field, value in data.model_dump(exclude_unset=True, exclude={"version"}).items():
        setattr(item, field, value)
    db.commit()
    return item


@router.delete("/projects/{project_id}", status_code=204)
def remove(project_id: UUID, owner: Owner, db: DB, version: int | None = None):
    item = owned(project_id, owner, db)
    if version is not None and item.version != version:
        raise HTTPException(409, "This project changed. Refresh before deleting.")
    db.delete(item)
    db.commit()
    return Response(status_code=204)
