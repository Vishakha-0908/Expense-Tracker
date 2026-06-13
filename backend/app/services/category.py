from sqlalchemy.ext.asyncio import AsyncSession

from app.models.category import Category
from app.repositories.category import CategoryRepository
from app.utils.exceptions import ConflictError, NotFoundError
from app.utils.logging import get_logger

logger = get_logger(__name__)


class CategoryService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = CategoryRepository(db)

    async def list_categories(self) -> list[Category]:
        return await self.repo.list_all()

    async def create_category(self, name: str, description: str | None) -> Category:
        existing = await self.repo.get_by_name(name)
        if existing:
            raise ConflictError(f"Category '{name}' already exists")

        category = await self.repo.create(name=name, description=description)
        await self.db.commit()

        logger.info("category_created", extra={"category_id": category.id, "name": name})
        return category

    async def update_category(
        self, category_id: int, name: str, description: str | None
    ) -> Category:
        category = await self.repo.get_by_id(category_id)
        if category is None:
            raise NotFoundError("Category")

        # Check name uniqueness (excluding self)
        existing = await self.repo.get_by_name(name)
        if existing and existing.id != category_id:
            raise ConflictError(f"Category '{name}' already exists")

        updated = await self.repo.update(category, name=name, description=description)
        await self.db.commit()

        return updated

    async def delete_category(self, category_id: int) -> None:
        category = await self.repo.get_by_id(category_id)
        if category is None:
            raise NotFoundError("Category")

        if await self.repo.has_expenses(category_id):
            raise ConflictError("Cannot delete a category that has associated expenses")

        await self.repo.delete(category)
        await self.db.commit()

        logger.info("category_deleted", extra={"category_id": category_id})
