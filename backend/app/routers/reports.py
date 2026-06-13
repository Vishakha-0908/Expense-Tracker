from datetime import date

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import CurrentUser, get_current_user
from app.database import get_db
from app.services.export import ExportService

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/export-csv")
async def export_csv(
    category_id: int | None = Query(None),
    start_date: date | None = Query(None),
    end_date: date | None = Query(None),
    month: int | None = Query(None, ge=1, le=12),
    year: int | None = Query(None, ge=2000, le=2100),
    filter_user_id: int | None = Query(None, description="Admin only: filter by member"),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExportService(db)
    content, filename = await service.export_csv(
        current_user=current_user,
        category_id=category_id,
        start_date=start_date,
        end_date=end_date,
        month=month,
        year=year,
        filter_user_id=filter_user_id if current_user.is_admin else None,
    )
    return Response(
        content=content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export-pdf")
async def export_pdf(
    category_id: int | None = Query(None),
    start_date: date | None = Query(None),
    end_date: date | None = Query(None),
    month: int | None = Query(None, ge=1, le=12),
    year: int | None = Query(None, ge=2000, le=2100),
    filter_user_id: int | None = Query(None, description="Admin only: filter by member"),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = ExportService(db)
    content, filename = await service.export_pdf(
        current_user=current_user,
        category_id=category_id,
        start_date=start_date,
        end_date=end_date,
        month=month,
        year=year,
        filter_user_id=filter_user_id if current_user.is_admin else None,
    )
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
