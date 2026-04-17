import importlib
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

MODULES_TO_CLEAR = [
    "backend.app",
    "backend.image_provider_api",
    "backend.image_provider_service",
    "backend.prompt_template_service",
    "backend.runtime_config",
    "backend.workflow_api",
    "backend.workflow_definitions",
    "backend.workflow_output_service",
    "backend.workflow_service",
    "app",
    "image_provider_api",
    "image_provider_service",
    "prompt_template_service",
    "runtime_config",
    "workflow_api",
    "workflow_definitions",
    "workflow_output_service",
    "workflow_service",
]

MINI_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\rIDATx\x9cc\xf8\xff"
    b"\xff?\x00\x05\xfe\x02\xfeA\xdd\x8d\xb1\x00\x00\x00\x00IEND\xaeB`\x82"
)


class WorkflowImageGenerationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_data_dir = os.environ.get("FINAIN_DATA_DIR")
        self.original_app_slug = os.environ.get("FINAIN_APP_SLUG")

        os.environ["FINAIN_DATA_DIR"] = self.temp_dir.name
        os.environ["FINAIN_APP_SLUG"] = "finain-workflow-image-test"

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

    def test_image_generation_node_saves_four_images(self) -> None:
        fake_images = [
            {"viewType": "front", "prompt": "front prompt", "bytes": MINI_PNG_BYTES, "extension": ".png"},
            {"viewType": "side", "prompt": "side prompt", "bytes": MINI_PNG_BYTES, "extension": ".png"},
            {
                "viewType": "three-quarter",
                "prompt": "three quarter prompt",
                "bytes": MINI_PNG_BYTES,
                "extension": ".png",
            },
            {
                "viewType": "expression",
                "prompt": "expression prompt",
                "bytes": MINI_PNG_BYTES,
                "extension": ".png",
            },
        ]

        with patch("backend.workflow_service.generate_images", return_value=fake_images):
            with TestClient(self.app_module.app) as client:
                client.put(
                    "/api/settings/image-provider",
                    json={
                        "endpoint": "https://api.example.com/v1",
                        "model": "gpt-image-1",
                        "key": "sk-test",
                    },
                )
                self._advance_to_image_generation(client)
                response = client.post(
                    "/api/projects/project-1/workflow/run-selected-node",
                    json={"nodeId": "node-image-generation"},
                )

        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertEqual(len(payload["generatedImages"]), 4)
        self.assertEqual(payload["nodes"][2]["status"], "success")
        self.assertEqual(payload["nodes"][3]["status"], "running")
        self.assertEqual({item["viewType"] for item in payload["generatedImages"]}, {"front", "side", "three-quarter", "expression"})

        workflow_media_dir = Path(self.temp_dir.name) / "workflow-media" / payload["workflowRunId"] / "image_generation"
        self.assertTrue((workflow_media_dir / "front.png").exists())
        self.assertTrue((workflow_media_dir / "side.png").exists())
        self.assertTrue((workflow_media_dir / "three-quarter.png").exists())
        self.assertTrue((workflow_media_dir / "expression.png").exists())

    def test_image_generation_fails_when_img_config_is_missing(self) -> None:
        with patch("backend.workflow_service.generate_images") as mock_generate:
            with TestClient(self.app_module.app) as client:
                self._advance_to_image_generation(client)
                response = client.post(
                    "/api/projects/project-1/workflow/run-selected-node",
                    json={"nodeId": "node-image-generation"},
                )

        self.assertEqual(response.status_code, 409)
        mock_generate.assert_not_called()

    def _advance_to_image_generation(self, client: TestClient) -> None:
        first = client.post(
            "/api/projects/project-1/workflow/run-selected-node",
            json={"nodeId": "node-character-description"},
        )
        second = client.post(
            "/api/projects/project-1/workflow/run-selected-node",
            json={"nodeId": "node-prompt-build"},
        )

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)


if __name__ == "__main__":
    unittest.main()
