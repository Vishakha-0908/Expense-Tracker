import csv
import io
from datetime import date
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import CurrentUser
from app.repositories.category import CategoryRepository
from app.repositories.expense import ExpenseRepository
from app.repositories.user import UserRepository


class ExportService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.exp_repo = ExpenseRepository(db)
        self.cat_repo = CategoryRepository(db)
        self.user_repo = UserRepository(db)

    def _export_filename(
        self,
        fmt: str,
        current_user: CurrentUser,
        month: int | None,
        year: int | None,
        filter_user_id: int | None,
    ) -> str:
        uid = filter_user_id or current_user.user_id
        parts = [f"expenses_{'admin' if current_user.is_admin else 'member'}_{uid}"]
        if year:
            parts.append(str(year))
        if month:
            parts.append(f"{month:02d}")
        return "_".join(parts) + f".{fmt}"

    async def _fetch_expenses(
        self,
        current_user: CurrentUser,
        category_id: int | None,
        start_date: date | None,
        end_date: date | None,
        month: int | None,
        year: int | None,
        filter_user_id: int | None,
    ):
        user_id = current_user.user_id if not current_user.is_admin else filter_user_id
        return await self.exp_repo.list_for_export(
            user_id=user_id,
            category_id=category_id,
            start_date=start_date,
            end_date=end_date,
            month=month,
            year=year,
        )

    async def export_csv(
        self,
        current_user: CurrentUser,
        category_id: int | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        month: int | None = None,
        year: int | None = None,
        filter_user_id: int | None = None,
    ) -> tuple[bytes, str]:
        expenses = await self._fetch_expenses(
            current_user, category_id, start_date, end_date, month, year, filter_user_id
        )
        categories = {c.id: c.name for c in await self.cat_repo.list_all()}
        users = {}
        if current_user.is_admin:
            for e in expenses:
                if e.user_id not in users:
                    u = await self.user_repo.get_by_id(e.user_id)
                    users[e.user_id] = u.name if u else str(e.user_id)

        buf = io.StringIO()
        writer = csv.writer(buf)
        headers = ["ID", "Date", "Amount", "Category", "Description", "Created At"]
        if current_user.is_admin:
            headers.insert(1, "Member")
        writer.writerow(headers)

        for e in expenses:
            row = [
                e.id,
                str(e.expense_date),
                str(e.amount),
                categories.get(e.category_id, ""),
                e.description,
                e.created_at.isoformat(),
            ]
            if current_user.is_admin:
                row.insert(1, users.get(e.user_id, str(e.user_id)))
            writer.writerow(row)

        filename = self._export_filename("csv", current_user, month, year, filter_user_id)
        return buf.getvalue().encode("utf-8"), filename

    async def export_pdf(
        self,
        current_user: CurrentUser,
        category_id: int | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        month: int | None = None,
        year: int | None = None,
        filter_user_id: int | None = None,
    ) -> tuple[bytes, str]:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib.units import cm
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

        expenses = await self._fetch_expenses(
            current_user, category_id, start_date, end_date, month, year, filter_user_id
        )
        categories = {c.id: c.name for c in await self.cat_repo.list_all()}

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm)
        styles = getSampleStyleSheet()
        story = []

        # Summary section
        total = sum(float(e.amount) for e in expenses)
        filter_desc = " | ".join(
            filter(None, [
                f"Month: {month}/{year}" if month and year else None,
                f"Category: {categories.get(category_id, '')}" if category_id else None,
                f"From: {start_date}" if start_date else None,
                f"To: {end_date}" if end_date else None,
            ])
        )
        story.append(Paragraph("Expense Report", styles["Title"]))
        story.append(Spacer(1, 0.3 * cm))
        story.append(Paragraph(f"Total: {total:.2f} | Records: {len(expenses)}", styles["Normal"]))
        if filter_desc:
            story.append(Paragraph(f"Filters: {filter_desc}", styles["Normal"]))
        story.append(Spacer(1, 0.5 * cm))

        # Table
        header = ["#", "Date", "Amount", "Category", "Description"]
        rows = [header] + [
            [
                str(i + 1),
                str(e.expense_date),
                f"{float(e.amount):.2f}",
                categories.get(e.category_id, ""),
                e.description[:50],
            ]
            for i, e in enumerate(expenses)
        ]
        t = Table(rows, colWidths=[1 * cm, 3 * cm, 3 * cm, 4 * cm, None])
        t.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4F81BD")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#EEF2F7")]),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.grey),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ])
        )
        story.append(t)
        doc.build(story)

        filename = self._export_filename("pdf", current_user, month, year, filter_user_id)
        return buf.getvalue(), filename
