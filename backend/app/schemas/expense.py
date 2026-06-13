from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class ExpenseCreate(BaseModel):
    amount: Decimal = Field(gt=0, decimal_places=2)
    category_id: int = Field(gt=0)
    expense_date: date
    description: str = Field(min_length=1, max_length=255)


class ExpenseUpdate(BaseModel):
    amount: Decimal = Field(gt=0, decimal_places=2)
    category_id: int = Field(gt=0)
    expense_date: date
    description: str = Field(min_length=1, max_length=255)


class ExpenseResponse(BaseModel):
    id: int
    user_id: int
    category_id: int
    amount: Decimal
    description: str
    expense_date: date
    is_deleted: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
