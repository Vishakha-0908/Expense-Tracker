from decimal import Decimal
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import CurrentUser
from app.repositories.budget import BudgetRepository
from app.repositories.category import CategoryRepository
from app.repositories.expense import ExpenseRepository
from app.utils.exceptions import ForbiddenError, NotFoundError


def _budget_status(utilization: float) -> str:
    if utilization >= 100:
        return "EXCEEDED"
    if utilization >= 80:
        return "WARNING"
    return "OK"


class BudgetService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = BudgetRepository(db)
        self.cat_repo = CategoryRepository(db)
        self.exp_repo = ExpenseRepository(db)

    async def upsert_budget(
        self,
        current_user: CurrentUser,
        category_id: int,
        month: int,
        year: int,
        monthly_limit: Decimal,
    ) -> dict[str, Any]:
        category = await self.cat_repo.get_by_id(category_id)
        if category is None:
            raise NotFoundError("Category")

        budget = await self.repo.upsert(
            user_id=current_user.user_id,
            category_id=category_id,
            month=month,
            year=year,
            monthly_limit=monthly_limit,
        )
        await self.db.commit()

        total_spent = await self.exp_repo.sum_for_budget(
            current_user.user_id, category_id, month, year
        )
        return _enrich(budget, total_spent, category)

    async def list_budgets(
        self,
        current_user: CurrentUser,
        month: int | None = None,
        year: int | None = None,
        target_user_id: int | None = None,
    ) -> list[dict[str, Any]]:
        user_id = current_user.user_id if not current_user.is_admin else (target_user_id or current_user.user_id)
        budgets = await self.repo.list_by_user(user_id=user_id, month=month, year=year)

        categories = {c.id: c for c in await self.cat_repo.list_all()}
        result = []
        for b in budgets:
            total_spent = await self.exp_repo.sum_for_budget(b.user_id, b.category_id, b.month, b.year)
            result.append(_enrich(b, total_spent, categories.get(b.category_id)))
        return result


def _enrich(budget, total_spent: Decimal, category) -> dict:
    limit = Decimal(str(budget.monthly_limit))
    spent = Decimal(str(total_spent))
    remaining = limit - spent
    utilization = float((spent / limit * 100) if limit else 0)
    return {
        "id": budget.id,
        "user_id": budget.user_id,
        "category_id": budget.category_id,
        "category_name": category.name if category else None,
        "monthly_limit": float(limit),
        "total_spent": float(spent),
        "remaining": float(remaining),
        "utilization_pct": round(utilization, 2),
        "budget_status": _budget_status(utilization),
        "month": budget.month,
        "year": budget.year,
        "created_at": budget.created_at,
        "updated_at": budget.updated_at,
    }
