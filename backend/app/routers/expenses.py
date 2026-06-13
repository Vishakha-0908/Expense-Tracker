from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import CurrentUser, get_current_user, require_admin
from app.database import get_db
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.expense import ExpenseCreate, ExpenseResponse, ExpenseUpdate
from app.services.expense import ExpenseService

router = APIRouter(prefix="/expenses", tags=["expenses"])


def _paginate(expenses, total, page, page_size):
    return PaginatedResponse(
        items=[ExpenseResponse.model_validate(e) for e in expenses],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.post("", response_model=ExpenseResponse, status_code=status.HTTP_201_CREATED)
async def create_expense(
    body: ExpenseCreate,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db)
    expense = await service.create_expense(
        current_user=current_user,
        category_id=body.category_id,
        amount=body.amount,
        description=body.description,
        expense_date=body.expense_date,
    )
    return ExpenseResponse.model_validate(expense)


@router.get("", response_model=PaginatedResponse[ExpenseResponse])
async def list_expenses(
    category_id: int | None = Query(None),
    start_date: date | None = Query(None),
    end_date: date | None = Query(None),
    month: int | None = Query(None, ge=1, le=12),
    year: int | None = Query(None, ge=2000, le=2100),
    search: str | None = Query(None, max_length=255),
    sort_by: Literal["date", "amount"] = Query("date"),
    sort_order: Literal["asc", "desc"] = Query("desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db)
    expenses, total = await service.list_expenses(
        current_user=current_user,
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
    return _paginate(expenses, total, page, page_size)


@router.get("/admin", response_model=PaginatedResponse[ExpenseResponse])
async def list_all_expenses_admin(
    category_id: int | None = Query(None),
    start_date: date | None = Query(None),
    end_date: date | None = Query(None),
    month: int | None = Query(None, ge=1, le=12),
    year: int | None = Query(None, ge=2000, le=2100),
    search: str | None = Query(None, max_length=255),
    sort_by: Literal["date", "amount"] = Query("date"),
    sort_order: Literal["asc", "desc"] = Query("desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    filter_user_id: int | None = Query(None),
    current_user: CurrentUser = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db)
    expenses, total = await service.list_expenses(
        current_user=current_user,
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
        filter_user_id=filter_user_id,
    )
    return _paginate(expenses, total, page, page_size)


@router.get("/{expense_id}", response_model=ExpenseResponse)
async def get_expense(
    expense_id: int,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db)
    expense = await service.get_expense(expense_id, current_user)
    return ExpenseResponse.model_validate(expense)


@router.put("/{expense_id}", response_model=ExpenseResponse)
async def update_expense(
    expense_id: int,
    body: ExpenseUpdate,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db)
    expense = await service.update_expense(
        expense_id=expense_id,
        current_user=current_user,
        category_id=body.category_id,
        amount=body.amount,
        description=body.description,
        expense_date=body.expense_date,
    )
    return ExpenseResponse.model_validate(expense)


@router.delete("/{expense_id}", response_model=MessageResponse)
async def delete_expense(
    expense_id: int,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExpenseService(db)
    await service.delete_expense(expense_id, current_user)
    return MessageResponse(message="Expense deleted")
