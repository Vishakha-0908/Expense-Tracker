from datetime import date
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import CurrentUser
from app.models.expense import Expense
from app.repositories.category import CategoryRepository
from app.repositories.expense import ExpenseRepository
from app.utils.exceptions import ForbiddenError, NotFoundError
from app.utils.logging import get_logger

logger = get_logger(__name__)


class ExpenseService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = ExpenseRepository(db)
        self.cat_repo = CategoryRepository(db)

    def _assert_owner(self, expense: Expense, current_user: CurrentUser) -> None:
        if expense.user_id != current_user.user_id and not current_user.is_admin:
            raise ForbiddenError("Access denied")

    async def create_expense(
        self,
        current_user: CurrentUser,
        category_id: int,
        amount: Decimal,
        description: str,
        expense_date: date,
    ) -> Expense:
        category = await self.cat_repo.get_by_id(category_id)
        if category is None:
            raise NotFoundError("Category")

        expense = await self.repo.create(
            user_id=current_user.user_id,
            category_id=category_id,
            amount=amount,
            description=description,
            expense_date=expense_date,
        )
        await self.db.commit()

        logger.info(
            "expense_created",
            extra={"user_id": current_user.user_id, "expense_id": expense.id},
        )
        return expense

    async def get_expense(self, expense_id: int, current_user: CurrentUser) -> Expense:
        expense = await self.repo.get_by_id(expense_id)
        if expense is None:
            raise NotFoundError("Expense")
        self._assert_owner(expense, current_user)
        return expense

    async def list_expenses(
        self,
        current_user: CurrentUser,
        *,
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
        # admin-only: filter by specific user
        filter_user_id: int | None = None,
    ) -> tuple[list[Expense], int]:
        user_id = current_user.user_id if not current_user.is_admin else filter_user_id
        return await self.repo.list_filtered(
            user_id=user_id,
            category_id=category_id,
            start_date=start_date,
            end_date=end_date,
            month=month,
            year=year,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            page_size=page_size,
        )

    async def update_expense(
        self,
        expense_id: int,
        current_user: CurrentUser,
        category_id: int,
        amount: Decimal,
        description: str,
        expense_date: date,
    ) -> Expense:
        expense = await self.repo.get_by_id(expense_id)
        if expense is None:
            raise NotFoundError("Expense")
        self._assert_owner(expense, current_user)

        category = await self.cat_repo.get_by_id(category_id)
        if category is None:
            raise NotFoundError("Category")

        updated = await self.repo.update(
            expense,
            category_id=category_id,
            amount=amount,
            description=description,
            expense_date=expense_date,
        )
        await self.db.commit()

        logger.info(
            "expense_updated",
            extra={"user_id": current_user.user_id, "expense_id": expense_id},
        )
        return updated

    async def delete_expense(self, expense_id: int, current_user: CurrentUser) -> None:
        expense = await self.repo.get_by_id(expense_id)
        if expense is None:
            raise NotFoundError("Expense")
        self._assert_owner(expense, current_user)

        await self.repo.soft_delete(expense)
        await self.db.commit()

        logger.info(
            "expense_deleted",
            extra={"user_id": current_user.user_id, "expense_id": expense_id},
        )
