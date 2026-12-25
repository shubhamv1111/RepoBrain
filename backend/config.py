"""Application settings, read from environment variables or backend/.env."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # MongoDB
    mongodb_uri: str = "mongodb://localhost:27017/repobrain"
    mongodb_tls_insecure: bool = False  # last resort for broken local certificate stores

    # Search. Semantic search runs a small local model (~300 MB RAM).
    # Turn it off on tiny servers: keyword search keeps working on its own.
    semantic_search: bool = True
    chroma_persist_dir: str = "./chroma_store"

    # Built-in LLM: used when a visitor has not chosen their own API key.
    # The key stays on the server and is never returned by any endpoint.
    freemodel_api_key: str = ""
    default_llm_base_url: str = "https://freemodel.in/v1"
    default_model: str = "gpt-6-luna"
    default_model_fallbacks: str = "deepseek-v4.1-flash-1017,claude-haiku-5.5"
    default_daily_limit: int = 50  # built-in AI requests per visitor per day

    # GitHub token for higher API rate limits on public repositories (optional)
    github_token: str = ""

    # Fernet key that encrypts users' saved API keys
    encryption_key: str = ""
    # Shared with the frontend; proves which signed-in user is calling
    backend_jwt_secret: str = ""

    # CORS
    frontend_url: str = "http://localhost:3000"
    allowed_origins: str = ""

    @property
    def cors_origins(self) -> list[str]:
        raw = f"{self.frontend_url},{self.allowed_origins}".split(",")
        return sorted({o.strip().rstrip("/") for o in raw if o.strip()})

    @property
    def default_models(self) -> list[str]:
        models = [self.default_model, *self.default_model_fallbacks.split(",")]
        return list(dict.fromkeys(m.strip() for m in models if m.strip()))


@lru_cache
def get_settings() -> Settings:
    return Settings()
