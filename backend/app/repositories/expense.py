from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import Integer, String, asc, cast, desc, extract, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.expense import Expense


class ExpenseRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    # ------------------------------------------------------------------
    # Base query: always excludes soft-deleted rows
    # ------------------------------------------------------------------
    def _active(self):
        return select(Expense).where(Expense.is_deleted == False)  # noqa: E712

    # ------------------------------------------------------------------
    # Single-record operations
    # ------------------------------------------------------------------
    async def get_by_id(self, expense_id: int) -> Expense | None:
        result = await self.db.execute(
            self._active().where(Expense.id == expense_id)
        )
        return result.scalar_one_or_none()

    async def create(
        self,
        user_id: int,
        category_id: int,
        amount: Decimal,
        description: str,
        expense_date: date,
    ) -> Expense:
        expense = Expense(
            user_id=user_id,
            category_id=category_id,
            amount=amount,
            description=description,
            expense_date=expense_date,
        )
        self.db.add(expense)
        await self.db.flush()
        await self.db.refresh(expense)
        return expense

    async def update(
        self,
        expense: Expense,
        category_id: int,
        amount: Decimal,
        description: str,
        expense_date: date,
    ) -> Expense:
        expense.category_id = category_id
        expense.amount = amount
        expense.description = description
        expense.expense_date = expense_date
        expense.updated_at = datetime.now(timezone.utc)
        await self.db.flush()
        await self.db.refresh(expense)
        return expense

    async def soft_delete(self, expense: Expense) -> None:
        now = datetime.now(timezone.utc)
        expense.is_deleted = True
        expense.deleted_at = now
        expense.updated_at = now
        await self.db.flush()

    # ------------------------------------------------------------------
    # Paginated, filtered list
    # ------------------------------------------------------------------
    async def list_filtered(
        self,
        *,
        user_id: int | None = None,
        category_id: int | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        month: int | None = None,
        year: int | None = None,
        search: str | None = None,
        sort_by: str = "date",
        sort_order: str = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Expense], int]:
        base = select(Expense).where(Expense.is_deleted == False)  # noqa: E712

        if user_id is not None:
            base = base.where(Expense.user_id == user_id)
        if category_id is not None:
            base = base.where(Expense.category_id == category_id)
        if start_date is not None:
            base = base.where(Expense.expense_date >= start_date)
        if end_date is not None:
            base = base.where(Expense.expense_date <= end_date)
        if month is not None:
            base = base.where(extract("month", Expense.expense_date) == month)
        if year is not None:
            base = base.where(extract("year", Expense.expense_date) == year)
        if search:
            base = base.where(
                cast(Expense.description, String).ilike(f"%{search}%")
            )

        count_result = await self.db.execute(
            select(func.count()).select_from(base.subquery())
        )
        total = count_result.scalar_one()

        sort_col = Expense.expense_date if sort_by == "date" else Expense.amount
        order_fn = desc if sort_order == "desc" else asc
        offset = (page - 1) * page_size

        result = await self.db.execute(
            base.order_by(order_fn(sort_col)).offset(offset).limit(page_size)
        )
        return list(result.scalars().all()), total

    # ------------------------------------------------------------------
    # Dashboard aggregations — all apply is_deleted = FALSE
    # ------------------------------------------------------------------
    async def monthly_total_by_user(self, user_id: int, month: int, year: int) -> Decimal:
        result = await self.db.execute(
            select(func.coalesce(func.sum(Expense.amount), 0)).where(
                Expense.is_deleted == False,  # noqa: E712
                Expense.user_id == user_id,
                extract("month", Expense.expense_date) == month,
                extract("year", Expense.expense_date) == year,
            )
        )
        return result.scalar_one()

    async def category_breakdown_by_user(
        self, user_id: int, month: int, year: int
    ) -> list[tuple[int, Decimal]]:
        result = await self.db.execute(
            select(Expense.category_id, func.sum(Expense.amount).label("total")).where(
                Expense.is_deleted == False,  # noqa: E712
                Expense.user_id == user_id,
                extract("month", Expense.expense_date) == month,
                extract("year", Expense.expense_date) == year,
            ).group_by(Expense.category_id)
        )
        return result.all()

    async def daily_totals_by_user(
        self, user_id: int, month: int, year: int
    ) -> list[tuple[date, Decimal]]:
        result = await self.db.execute(
            select(Expense.expense_date, func.sum(Expense.amount).label("total")).where(
                Expense.is_deleted == False,  # noqa: E712
                Expense.user_id == user_id,
                extract("month", Expense.expense_date) == month,
                extract("year", Expense.expense_date) == year,
            ).group_by(Expense.expense_date).order_by(Expense.expense_date)
        )
        return result.all()

    async def monthly_trend_by_user(self, user_id: int) -> list[tuple[int, int, Decimal]]:
        """Returns (year, month, total) for the trailing 12 months."""
        from sqlalchemy import text
        result = await self.db.execute(
            select(
                extract("year", Expense.expense_date).label("yr"),
                extract("month", Expense.expense_date).label("mo"),
                func.sum(Expense.amount).label("total"),
            ).where(
                Expense.is_deleted == False,  # noqa: E712
                Expense.user_id == user_id,
                Expense.expense_date >= func.date_trunc("month", func.now() - text("interval '11 months'")),
            ).group_by("yr", "mo").order_by("yr", "mo")
        )
        return result.all()

    # ------------------------------------------------------------------
    # Admin-level aggregations
    # ------------------------------------------------------------------
    async def household_monthly_total(self, month: int, year: int) -> Decimal:
        result = await self.db.execute(
            select(func.coalesce(func.sum(Expense.amount), 0)).where(
                Expense.is_deleted == False,  # noqa: E712
                extract("month", Expense.expense_date) == month,
                extract("year", Expense.expense_date) == year,
            )
        )
        return result.scalar_one()

    async def household_category_breakdown(
        self, month: int, year: int
    ) -> list[tuple[int, Decimal]]:
        result = await self.db.execute(
            select(Expense.category_id, func.sum(Expense.amount).label("total")).where(
                Expense.is_deleted == False,  # noqa: E712
                extract("month", Expense.expense_date) == month,
                extract("year", Expense.expense_date) == year,
            ).group_by(Expense.category_id)
        )
        return result.all()

    async def household_member_breakdown(
        self, month: int, year: int
    ) -> list[tuple[int, Decimal]]:
        result = await self.db.execute(
            select(Expense.user_id, func.sum(Expense.amount).label("total")).where(
                Expense.is_deleted == False,  # noqa: E712
                extract("month", Expense.expense_date) == month,
                extract("year", Expense.expense_date) == year,
            ).group_by(Expense.user_id)
        )
        return result.all()

    async def household_monthly_trend(self) -> list[tuple[int, int, Decimal]]:
        from sqlalchemy import text
        result = await self.db.execute(
            select(
                extract("year", Expense.expense_date).label("yr"),
                extract("month", Expense.expense_date).label("mo"),
                func.sum(Expense.amount).label("total"),
            ).where(
                Expense.is_deleted == False,  # noqa: E712
                Expense.expense_date >= func.date_trunc("month", func.now() - text("interval '11 months'")),
            ).group_by("yr", "mo").order_by("yr", "mo")
        )
        return result.all()

    async def sum_for_budget(
        self, user_id: int, category_id: int, month: int, year: int
    ) -> Decimal:
        result = await self.db.execute(
            select(func.coalesce(func.sum(Expense.amount), 0)).where(
                Expense.is_deleted == False,  # noqa: E712
                Expense.user_id == user_id,
                Expense.category_id == category_id,
                extract("month", Expense.expense_date) == month,
                extract("year", Expense.expense_date) == year,
            )
        )
        return result.scalar_one()

    async def list_for_export(
        self,
        *,
        user_id: int | None = None,
        category_id: int | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        month: int | None = None,
        year: int | None = None,
    ) -> list[Expense]:
        """Returns all matching active expenses (no pagination) for export."""
        rows, _ = await self.list_filtered(
            user_id=user_id,
            category_id=category_id,
            start_date=start_date,
            end_date=end_date,
            month=month,
            year=year,
            page=1,
            page_size=10_000,
        )
        return rows
