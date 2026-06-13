from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.jwt import create_access_token
from app.repositories.user import UserRepository
from app.utils.exceptions import AuthenticationError, ConflictError, DeactivatedAccountError
from app.utils.logging import get_logger
from app.utils.password import hash_password, verify_password

logger = get_logger(__name__)


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = UserRepository(db)

    async def register(self, name: str, email: str, password: str) -> dict:
        existing = await self.repo.get_by_email(email)
        if existing:
            raise ConflictError("An account with this email already exists")

        password_hash = hash_password(password)
        user = await self.repo.create(name=name, email=email, password_hash=password_hash)
        await self.db.commit()

        logger.info("user_registered", extra={"user_id": user.id, "email": user.email})
        return {"user_id": user.id, "email": user.email, "name": user.name, "role": user.role}

    async def login(self, email: str, password: str, request_id: str = "") -> dict:
        user = await self.repo.get_by_email(email)

        # Use identical error messages to prevent user enumeration
        if user is None or not verify_password(password, user.password_hash):
            logger.warning(
                "login_failed",
                extra={"email": email, "request_id": request_id, "reason": "invalid_credentials"},
            )
            raise AuthenticationError("Invalid credentials")

        if not user.is_active:
            logger.warning(
                "login_failed",
                extra={"user_id": user.id, "request_id": request_id, "reason": "deactivated"},
            )
            raise DeactivatedAccountError("Account is deactivated")

        token = create_access_token(user_id=user.id, role=user.role, name=user.name, email=user.email)
        logger.info("login_success", extra={"user_id": user.id, "request_id": request_id})
        return {"access_token": token, "token_type": "bearer"}
