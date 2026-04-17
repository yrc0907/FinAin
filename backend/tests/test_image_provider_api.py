import importlib
import os
import sys
import tempfile
import unittest

from fastapi.testclient import TestClient

MODULES_TO_CLEAR = [
    "backend.app",
    "backend.image_provider_api",
    "backend.image_provider_service",
    "backend.runtime_config",
    "app",
    "image_provider_api",
    "image_provider_service",
    "runtime_config",
]


class ImageProviderApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_data_dir = os.environ.get("FINAIN_DATA_DIR")
        self.original_app_slug = os.environ.get("FINAIN_APP_SLUG")

        os.environ["FINAIN_DATA_DIR"] = self.temp_dir.name
        os.environ["FINAIN_APP_SLUG"] = "finain-image-provider-test"

        for module_name in MODULES_TO_CLEAR:
            sys.modules.pop(module_name, None)

        self.app_module = importlib.import_module("backend.app")

    def tearDown(self) -> None:
        if self.original_data_dir is None:
            os.environ.pop("FINAIN_DATA_DIR", None)
        else:
            os.environ["FINAIN_DATA_DIR"] = self.original_data_dir

        if self.original_app_slug is None:
            os.environ.pop("FINAIN_APP_SLUG", None)
        else:
            os.environ["FINAIN_APP_SLUG"] = self.original_app_slug

        self.temp_dir.cleanup()

    def test_get_image_provider_settings_returns_empty_defaults(self) -> None:
        with TestClient(self.app_module.app) as client:
            response = client.get("/api/settings/image-provider")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["endpoint"], "")
        self.assertEqual(payload["model"], "")
        self.assertEqual(payload["key"], "")

    def test_put_image_provider_settings_persists_values(self) -> None:
        with TestClient(self.app_module.app) as client:
            response = client.put(
                "/api/settings/image-provider",
                json={
                    "endpoint": "https://api.example.com/v1/images/generations",
                    "model": "gpt-image-1",
                    "key": "sk-test",
                },
            )
            follow_up = client.get("/api/settings/image-provider")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["endpoint"], "https://api.example.com/v1/images/generations")
        self.assertEqual(payload["model"], "gpt-image-1")
        self.assertEqual(payload["key"], "sk-test")
        self.assertEqual(follow_up.status_code, 200)
        self.assertEqual(follow_up.json(), payload)


if __name__ == "__main__":
    unittest.main()
