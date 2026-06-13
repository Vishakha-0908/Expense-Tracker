class AppError(Exception):
    """Base class for all domain exceptions."""


class AuthenticationError(AppError):
    """Invalid credentials."""


class DeactivatedAccountError(AppError):
    """Account is deactivated."""


class NotFoundError(AppError):
    """Requested resource does not exist."""
    def __init__(self, resource: str = "Resource"):
        super().__init__(f"{resource} not found")
        self.resource = resource


class ForbiddenError(AppError):
    """Caller does not have permission to access this resource."""


class ConflictError(AppError):
    """Operation conflicts with current state (e.g. duplicate)."""

    def __init__(self, message: str = "Conflict"):
        super().__init__(message)


class ValidationError(AppError):
    """Business-level validation failure (distinct from Pydantic schema errors)."""
