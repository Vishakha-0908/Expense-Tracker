from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.budget import Budget


class BudgetRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get(
        self, user_id: int, category_id: int, month: int, year: int
    ) -> Budget | None:
        result = await self.db.execute(
            select(Budget).where(
                Budget.user_id == user_id,
                Budget.category_id == category_id,
                Budget.month == month,
                Budget.year == year,
            )
        )
        return result.scalar_one_or_none()

    async def list_by_user(
        self, user_id: int, month: int | None = None, year: int | None = None
    ) -> list[Budget]:
        q = select(Budget).where(Budget.user_id == user_id)
        if month is not None:
            q = q.where(Budget.month == month)
        if year is not None:
            q = q.where(Budget.year == year)
        result = await self.db.execute(q.order_by(Budget.year.desc(), Budget.month.desc()))
        return list(result.scalars().all())

    async def upsert(
        self,
        user_id: int,
        category_id: int,
        month: int,
        year: int,
        monthly_limit: Decimal,
    ) -> Budget:
        now = datetime.now(timezone.utc)
        stmt = (
            pg_insert(Budget)
            .values(
                user_id=user_id,
                category_id=category_id,
                month=month,
                year=year,
                monthly_limit=monthly_limit,
                created_at=now,
                updated_at=now,
            )
            .on_conflict_do_update(
                constraint="uq_budgets_user_category_period",
                set_={"monthly_limit": monthly_limit, "updated_at": now},
            )
            .returning(Budget)
        )
        result = await self.db.execute(stmt)
        row = result.scalar_one()
        return row
