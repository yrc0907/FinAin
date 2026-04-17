import sqlite3

from fastapi import APIRouter
from pydantic import BaseModel, Field

try:
    from .image_provider_service import get_image_provider_settings, save_image_provider_settings
    from .runtime_config import build_runtime_config
except ImportError:
    from image_provider_service import get_image_provider_settings, save_image_provider_settings
    from runtime_config import build_runtime_config

RUNTIME_CONFIG = build_runtime_config()
DATABASE_PATH = RUNTIME_CONFIG.database_path

image_provider_router = APIRouter(prefix="/api/settings", tags=["image-provider"])


class ImageProviderSettingsRequest(BaseModel):
    endpoint: str = Field(default="", max_length=400)
    model: str = Field(default="", max_length=200)
    key: str = Field(default="", max_length=400)


def get_db_connection() -> sqlite3.Connection:
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


@image_provider_router.get("/image-provider")
async def get_image_provider_settings_route() -> dict[str, str]:
    connection = get_db_connection()

    try:
        return get_image_provider_settings(connection)
    finally:
        connection.close()


@image_provider_router.put("/image-provider")
async def put_image_provider_settings_route(
    payload: ImageProviderSettingsRequest,
) -> dict[str, str]:
    connection = get_db_connection()

    try:
        return save_image_provider_settings(connection, payload.model_dump())
    finally:
        connection.close()
