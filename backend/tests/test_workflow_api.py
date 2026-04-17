import importlib
import os
import sys
import tempfile
import unittest
from unittest.mock import patch
import zlib

from fastapi.testclient import TestClient

MODULES_TO_CLEAR = [
    "backend.app",
    "backend.image_provider_api",
    "backend.image_provider_service",
    "backend.prompt_template_service",
    "backend.runtime_config",
    "backend.standardization_service",
    "backend.workflow_api",
    "backend.workflow_definitions",
    "backend.workflow_output_service",
    "backend.workflow_service",
    "app",
    "image_provider_api",
    "image_provider_service",
    "prompt_template_service",
    "runtime_config",
    "standardization_service",
    "workflow_api",
    "workflow_definitions",
    "workflow_output_service",
    "workflow_service",
]


def build_png_bytes(width: int, height: int) -> bytes:
    signature = b"\x89PNG\r\n\x1a\n"
    row = b"\x00" + (b"\x66\x99\xcc\xff" * width)
    image_data = zlib.compress(row * height)

    def chunk(chunk_type: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
        return len(data).to_bytes(4, "big") + chunk_type + data + crc.to_bytes(4, "big")

    ihdr = (
        width.to_bytes(4, "big")
        + height.to_bytes(4, "big")
        + b"\x08\x06\x00\x00\x00"
    )
    return signature + chunk(b"IHDR", ihdr) + chunk(b"IDAT", image_data) + chunk(b"IEND", b"")


class WorkflowApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_data_dir = os.environ.get("FINAIN_DATA_DIR")
        self.original_app_slug = os.environ.get("FINAIN_APP_SLUG")

        os.environ["FINAIN_DATA_DIR"] = self.temp_dir.name
        os.environ["FINAIN_APP_SLUG"] = "finain-workflow-test"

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

    def test_fetch_workflow_creates_default_pipeline(self) -> None:
        with TestClient(self.app_module.app) as client:
            response = client.get("/api/projects/project-1/workflow")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["draft"]["name"], "Astra Vale")
        self.assertEqual(payload["nodes"][0]["status"], "ready")
        self.assertEqual(payload["nodes"][1]["status"], "idle")
        self.assertIsNone(payload["standardizationResult"])

    def test_updating_draft_resets_pipeline(self) -> None:
        with TestClient(self.app_module.app) as client:
            client.post(
                "/api/projects/project-1/workflow/run-selected-node",
                json={"nodeId": "node-character-description"},
            )
            response = client.patch(
                "/api/projects/project-1/workflow/draft",
                json={"name": "Nova Cross"},
            )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["draft"]["name"], "Nova Cross")
        self.assertEqual(payload["activityLabel"], "Draft updated")
        self.assertEqual(payload["nodes"][0]["status"], "ready")
        self.assertEqual(payload["nodes"][1]["status"], "idle")

    def test_running_active_node_advances_pipeline(self) -> None:
        with TestClient(self.app_module.app) as client:
            response = client.post(
                "/api/projects/project-1/workflow/run-selected-node",
                json={"nodeId": "node-character-description"},
            )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["nodes"][0]["status"], "success")
        self.assertEqual(payload["nodes"][1]["status"], "running")
        self.assertEqual(payload["activeNodeId"], "node-prompt-build")

    def test_running_non_active_node_is_rejected(self) -> None:
        with TestClient(self.app_module.app) as client:
            response = client.post(
                "/api/projects/project-1/workflow/run-selected-node",
                json={"nodeId": "node-motion-preview"},
            )

        self.assertEqual(response.status_code, 409)

    def test_running_standardization_returns_structured_result(self) -> None:
        with patch("backend.workflow_service.generate_images", return_value=self._fake_images()):
            with TestClient(self.app_module.app) as client:
                self._seed_image_provider(client)
                self._advance_to_standardization(client)
                response = client.post(
                    "/api/projects/project-1/workflow/run-selected-node",
                    json={"nodeId": "node-standardization"},
                )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["nodes"][3]["status"], "success")
        self.assertEqual(payload["nodes"][4]["status"], "running")
        self.assertEqual(payload["activeNodeId"], "node-character-assetization")
        self.assertIsNotNone(payload["standardizationResult"])
        self.assertEqual(payload["standardizationResult"]["status"], "ready")
        self.assertEqual(len(payload["standardizationResult"]["standardizedImages"]), 4)

    def _seed_image_provider(self, client: TestClient) -> None:
        response = client.put(
            "/api/settings/image-provider",
            json={
                "endpoint": "https://api.example.com/v1",
                "model": "gpt-image-1",
                "key": "sk-test",
            },
        )
        self.assertEqual(response.status_code, 200)

    def _advance_to_standardization(self, client: TestClient) -> None:
        character_response = client.post(
            "/api/projects/project-1/workflow/run-selected-node",
            json={"nodeId": "node-character-description"},
        )
        prompt_response = client.post(
            "/api/projects/project-1/workflow/run-selected-node",
            json={"nodeId": "node-prompt-build"},
        )
        image_response = client.post(
            "/api/projects/project-1/workflow/run-selected-node",
            json={"nodeId": "node-image-generation"},
        )

        self.assertEqual(character_response.status_code, 200)
        self.assertEqual(prompt_response.status_code, 200)
        self.assertEqual(image_response.status_code, 200)

    def _fake_images(self) -> list[dict[str, object]]:
        return [
            {"viewType": "front", "prompt": "front prompt", "bytes": build_png_bytes(800, 800), "extension": ".png"},
            {"viewType": "side", "prompt": "side prompt", "bytes": build_png_bytes(800, 800), "extension": ".png"},
            {
                "viewType": "three-quarter",
                "prompt": "three quarter prompt",
                "bytes": build_png_bytes(800, 800),
                "extension": ".png",
            },
            {
                "viewType": "expression",
                "prompt": "expression prompt",
                "bytes": build_png_bytes(800, 800),
                "extension": ".png",
            },
        ]


if __name__ == "__main__":
    unittest.main()
