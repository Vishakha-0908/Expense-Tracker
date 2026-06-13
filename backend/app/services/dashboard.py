from calendar import monthrange
from datetime import date
from decimal import Decimal
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import CurrentUser
from app.repositories.category import CategoryRepository
from app.repositories.expense import ExpenseRepository
from app.repositories.user import UserRepository


def _zero_fill_months(rows: list, anchor_year: int, anchor_month: int) -> list[dict]:
    """Ensure all 12 trailing months are present, filling missing ones with 0."""
    lookup = {(int(r.yr), int(r.mo)): float(r.total) for r in rows}
    result = []
    for i in range(11, -1, -1):
        # walk backward from anchor
        m = anchor_month - i
        y = anchor_year
        while m <= 0:
            m += 12
            y -= 1
        result.append({"year": y, "month": m, "total": lookup.get((y, m), 0.0)})
    return result


class DashboardService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.exp_repo = ExpenseRepository(db)
        self.cat_repo = CategoryRepository(db)
        self.user_repo = UserRepository(db)

    async def member_dashboard(
        self, current_user: CurrentUser, month: int, year: int
    ) -> dict[str, Any]:
        total = await self.exp_repo.monthly_total_by_user(current_user.user_id, month, year)
        cat_rows = await self.exp_repo.category_breakdown_by_user(current_user.user_id, month, year)
        daily_rows = await self.exp_repo.daily_totals_by_user(current_user.user_id, month, year)
        trend_rows = await self.exp_repo.monthly_trend_by_user(current_user.user_id)

        categories = {c.id: c.name for c in await self.cat_repo.list_all()}
        total_dec = Decimal(str(total))

        by_category = [
            {
                "category_id": row.category_id,
                "category_name": categories.get(row.category_id, "Unknown"),
                "total": float(row.total),
                "percentage": round(float(row.total / total_dec * 100), 2) if total_dec else 0.0,
            }
            for row in cat_rows
        ]

        # Build daily totals dict then fill all days of the month
        daily_lookup = {row.expense_date: float(row.total) for row in daily_rows}
        days_in_month = monthrange(year, month)[1]
        daily_totals = [
            {
                "date": str(date(year, month, d)),
                "total": daily_lookup.get(date(year, month, d), 0.0),
            }
            for d in range(1, days_in_month + 1)
        ]

        today = date.today()
        monthly_trend = _zero_fill_months(trend_rows, today.year, today.month)

        return {
            "month": month,
            "year": year,
            "total_spend": float(total_dec),
            "by_category": by_category,
            "daily_totals": daily_totals,
            "monthly_trend": monthly_trend,
        }

    async def admin_dashboard(self, month: int, year: int) -> dict[str, Any]:
        total = await self.exp_repo.household_monthly_total(month, year)
        cat_rows = await self.exp_repo.household_category_breakdown(month, year)
        member_rows = await self.exp_repo.household_member_breakdown(month, year)
        trend_rows = await self.exp_repo.household_monthly_trend()

        categories = {c.id: c.name for c in await self.cat_repo.list_all()}
        total_dec = Decimal(str(total))

        by_category = [
            {
                "category_id": row.category_id,
                "category_name": categories.get(row.category_id, "Unknown"),
                "total": float(row.total),
                "percentage": round(float(row.total / total_dec * 100), 2) if total_dec else 0.0,
            }
            for row in cat_rows
        ]

        by_member = []
        for row in member_rows:
            user = await self.user_repo.get_by_id(row.user_id)
            by_member.append(
                {
                    "user_id": row.user_id,
                    "user_name": user.name if user else "Unknown",
                    "total": float(row.total),
                }
            )

        today = date.today()
        monthly_trend = _zero_fill_months(trend_rows, today.year, today.month)

        return {
            "month": month,
            "year": year,
            "total_household_spend": float(total_dec),
            "by_category": by_category,
            "by_member": by_member,
            "monthly_trend": monthly_trend,
        }
