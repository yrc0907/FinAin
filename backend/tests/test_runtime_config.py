import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.runtime_config import build_runtime_config


class RuntimeConfigTests(unittest.TestCase):
    def test_uses_finain_defaults_when_no_environment_is_set(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            config = build_runtime_config()

        self.assertEqual(config.app_slug, "finain")
        self.assertTrue(str(config.database_path).endswith("finain.sqlite3"))

    def test_prefers_explicit_data_directory_override(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            with patch.dict(
                os.environ,
                {
                    "FINAIN_APP_SLUG": "custom-app",
                    "FINAIN_DATA_DIR": temp_dir,
                },
                clear=True,
            ):
                config = build_runtime_config()

        self.assertEqual(config.data_dir, Path(temp_dir))
        self.assertEqual(config.database_path, Path(temp_dir) / "custom-app.sqlite3")
