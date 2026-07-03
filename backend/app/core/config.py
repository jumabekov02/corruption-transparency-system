from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All configuration comes from environment variables (set in docker-compose / .env)."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # --- PostgreSQL connection ---
    postgres_user: str = "procurement"
    postgres_password: str = "procurement"
    postgres_db: str = "procurement"
    postgres_host: str = "db"
    postgres_port: int = 5432

    # --- Frontend origin allowed to call this API (CORS) ---
    backend_cors_origins: str = "http://localhost:5173"

    # --- JWT authentication ---
    # The default is a sentinel: startup REFUSES to run with it (see below),
    # so a missing JWT_SECRET_KEY env var can never silently ship a known secret.
    jwt_secret_key: str = "dev-only-change-me-in-production"
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 60

    @property
    def database_url(self) -> str:
        """The connection string SQLAlchemy will use to reach Postgres."""
        return (
            f"postgresql+psycopg2://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.backend_cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    """Read settings once and cache them, so we don't re-parse env on every call."""
    s = Settings()
    # Fail fast: tokens signed with a publicly-known secret would be forgeable.
    if s.jwt_secret_key == "dev-only-change-me-in-production":
        raise RuntimeError(
            "JWT_SECRET_KEY is not configured — refusing to start with the known "
            "default. Generate one with: python -c \"import secrets;print(secrets.token_hex(32))\" "
            "and set it in .env"
        )
    return s


settings = get_settings()
