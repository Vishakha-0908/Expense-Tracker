from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.repositories.user import UserRepository
from app.utils.exceptions import ForbiddenError, NotFoundError
from app.utils.logging import get_logger

logger = get_logger(__name__)


class UserService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = UserRepository(db)

    async def list_users(self, page: int, page_size: int) -> tuple[list[User], int]:
        return await self.repo.list_all(page=page, page_size=page_size)

    async def set_active(self, target_user_id: int, is_active: bool) -> User:
        user = await self.repo.get_by_id(target_user_id)
        if user is None:
            raise NotFoundError("User")
        if user.role == "ADMIN":
            raise ForbiddenError("Cannot deactivate the Admin account")

        updated = await self.repo.set_active(user, is_active)
        await self.db.commit()

        action = "activated" if is_active else "deactivated"
        logger.info(f"user_{action}", extra={"user_id": target_user_id})
        return updated
