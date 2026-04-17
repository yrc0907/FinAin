import os

import uvicorn

try:
    from .app import app
    from .runtime_config import build_runtime_config
except ImportError:
    from app import app
    from runtime_config import build_runtime_config

RUNTIME_CONFIG = build_runtime_config()


if __name__ == "__main__":
    uvicorn.run(
        app,
        host=RUNTIME_CONFIG.host,
        port=RUNTIME_CONFIG.port,
        reload=False,
    )
