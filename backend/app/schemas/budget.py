from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class BudgetUpsert(BaseModel):
    category_id: int = Field(gt=0)
    month: int = Field(ge=1, le=12)
    year: int = Field(ge=2000, le=2100)
    monthly_limit: Decimal = Field(gt=0, decimal_places=2)


class BudgetResponse(BaseModel):
    id: int
    user_id: int
    category_id: int
    category_name: str | None
    monthly_limit: float
    total_spent: float
    remaining: float
    utilization_pct: float
    budget_status: str
    month: int
    year: int
    created_at: datetime
    updated_at: datetime
