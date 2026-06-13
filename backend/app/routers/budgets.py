from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import CurrentUser, get_current_user
from app.database import get_db
from app.schemas.budget import BudgetResponse, BudgetUpsert
from app.services.budget import BudgetService

router = APIRouter(prefix="/budgets", tags=["budgets"])


@router.put("", response_model=BudgetResponse, status_code=status.HTTP_200_OK)
async def upsert_budget(
    body: BudgetUpsert,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = BudgetService(db)
    return await service.upsert_budget(
        current_user=current_user,
        category_id=body.category_id,
        month=body.month,
        year=body.year,
        monthly_limit=body.monthly_limit,
    )


@router.get("", response_model=list[BudgetResponse])
async def list_budgets(
    month: int | None = Query(None, ge=1, le=12),
    year: int | None = Query(None, ge=2000, le=2100),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = BudgetService(db)
    return await service.list_budgets(current_user=current_user, month=month, year=year)
