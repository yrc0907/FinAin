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
    "backend.character_asset_service",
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
    "character_asset_service",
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


class CharacterAssetApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_data_dir = os.environ.get("FINAIN_DATA_DIR")
        self.original_app_slug = os.environ.get("FINAIN_APP_SLUG")

        os.environ["FINAIN_DATA_DIR"] = self.temp_dir.name
        os.environ["FINAIN_APP_SLUG"] = "finain-character-asset-test"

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

    def test_save_character_asset_persists_current_outputs(self) -> None:
        with patch("backend.workflow_service.generate_images", return_value=self._fake_images()):
            with TestClient(self.app_module.app) as client:
                self._seed_image_provider(client)
                self._advance_to_generated_images(client)
                response = client.post("/api/projects/project-1/workflow/save-character-asset")

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(len(payload["characterAssets"]), 1)
        asset = payload["characterAssets"][0]
        self.assertEqual(asset["name"], "Astra Vale")
        self.assertEqual(asset["templateType"], "adult_female")
        self.assertIn("/workflow-media/character-assets/", asset["coverImageUrl"])

    def test_apply_character_asset_restores_saved_workflow_state(self) -> None:
        with patch("backend.workflow_service.generate_images", return_value=self._fake_images()):
            with TestClient(self.app_module.app) as client:
                self._seed_image_provider(client)
                self._advance_to_generated_images(client)
                standardization_response = client.post(
                    "/api/projects/project-1/workflow/run-selected-node",
                    json={"nodeId": "node-standardization"},
                )
                self.assertEqual(standardization_response.status_code, 200)
                self.assertIsNotNone(standardization_response.json()["standardizationResult"])
                save_response = client.post("/api/projects/project-1/workflow/save-character-asset")
                asset_id = save_response.json()["characterAssets"][0]["id"]

                client.patch(
                    "/api/projects/project-1/workflow/draft",
                    json={"name": "Nova Cross", "concept": "Urban fantasy striker"},
                )
                response = client.post(
                    "/api/projects/project-1/workflow/apply-character-asset",
                    json={"assetId": asset_id},
                )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(payload["draft"]["name"], "Astra Vale")
        self.assertIsNotNone(payload["promptBundle"])
        self.assertEqual(len(payload["generatedImages"]), 4)
        self.assertEqual(payload["nodes"][0]["status"], "success")
        self.assertEqual(payload["nodes"][1]["status"], "success")
        self.assertEqual(payload["nodes"][2]["status"], "success")
        self.assertEqual(payload["nodes"][3]["status"], "running")
        self.assertEqual(payload["activeNodeId"], "node-standardization")
        self.assertIsNone(payload["standardizationResult"])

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

    def _advance_to_generated_images(self, client: TestClient) -> None:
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
