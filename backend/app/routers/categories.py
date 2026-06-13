from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import get_current_user, require_admin
from app.database import get_db
from app.schemas.category import CategoryCreate, CategoryResponse, CategoryUpdate
from app.schemas.common import MessageResponse
from app.services.category import CategoryService

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryResponse])
async def list_categories(
    _=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = CategoryService(db)
    return await service.list_categories()


@router.post("", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_category(
    body: CategoryCreate,
    _=Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    service = CategoryService(db)
    return await service.create_category(name=body.name, description=body.description)


@router.put("/{category_id}", response_model=CategoryResponse)
async def update_category(
    category_id: int,
    body: CategoryUpdate,
    _=Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    service = CategoryService(db)
    return await service.update_category(
        category_id=category_id, name=body.name, description=body.description
    )


@router.delete("/{category_id}", response_model=MessageResponse)
async def delete_category(
    category_id: int,
    _=Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    service = CategoryService(db)
    await service.delete_category(category_id)
    return MessageResponse(message="Category deleted")
