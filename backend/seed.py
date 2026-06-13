"""
Idempotent Admin account seed script.

Usage:
    python seed.py

Requires a running PostgreSQL instance and DATABASE_URL set in .env.
Run after: alembic upgrade head
"""
import asyncio

from sqlalchemy import select

from app.config import settings
from app.database import AsyncSessionLocal
from app.models.category import Category
from app.models.user import User
from app.utils.password import hash_password

DEFAULT_CATEGORIES = [
    ("Food & Dining", "Groceries, restaurants, and food delivery"),
    ("Transportation", "Fuel, public transport, taxi, and vehicle maintenance"),
    ("Housing", "Rent, mortgage, utilities, and home maintenance"),
    ("Healthcare", "Doctor visits, medicines, and health insurance"),
    ("Education", "School fees, books, and courses"),
    ("Entertainment", "Movies, games, subscriptions, and hobbies"),
    ("Shopping", "Clothing, electronics, and general purchases"),
    ("Travel", "Flights, hotels, and vacation expenses"),
    ("Personal Care", "Salon, gym, and personal hygiene"),
    ("Miscellaneous", "Other expenses not covered by other categories"),
]


async def seed():
    async with AsyncSessionLocal() as db:
        # --- Admin account ---
        result = await db.execute(select(User).where(User.email == settings.ADMIN_EMAIL.lower()))
        existing = result.scalar_one_or_none()

        if existing:
            print(f"Admin account already exists: {settings.ADMIN_EMAIL}")
        else:
            admin = User(
                name=settings.ADMIN_NAME,
                email=settings.ADMIN_EMAIL.lower(),
                password_hash=hash_password(settings.ADMIN_PASSWORD),
                role="ADMIN",
                is_active=True,
            )
            db.add(admin)
            await db.commit()
            print(f"Admin account created: {settings.ADMIN_EMAIL}")

        # --- Default categories ---
        for name, description in DEFAULT_CATEGORIES:
            exists = await db.execute(select(Category).where(Category.name == name))
            if exists.scalar_one_or_none():
                print(f"Category already exists: {name}")
                continue
            db.add(Category(name=name, description=description))
            print(f"Category created: {name}")

        await db.commit()


if __name__ == "__main__":
    asyncio.run(seed())
