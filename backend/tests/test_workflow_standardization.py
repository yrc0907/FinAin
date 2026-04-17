import importlib
import os
import sqlite3
import sys
import tempfile
import unittest
import zlib
from pathlib import Path

MODULES_TO_CLEAR = [
    "backend.runtime_config",
    "backend.workflow_output_service",
    "backend.standardization_service",
    "runtime_config",
    "workflow_output_service",
    "standardization_service",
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


class WorkflowStandardizationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.original_data_dir = os.environ.get("FINAIN_DATA_DIR")
        self.original_app_slug = os.environ.get("FINAIN_APP_SLUG")

        os.environ["FINAIN_DATA_DIR"] = self.temp_dir.name
        os.environ["FINAIN_APP_SLUG"] = "finain-standardization-test"

        for module_name in MODULES_TO_CLEAR:
            sys.modules.pop(module_name, None)

        self.output_module = importlib.import_module("backend.workflow_output_service")
        self.service_module = importlib.import_module("backend.standardization_service")

        self.connection = sqlite3.connect(":memory:")
        self.connection.row_factory = sqlite3.Row
        self.output_module.init_workflow_output_tables(self.connection)
        self.workflow_run_id = "workflow-run-1"
        self.updated_at = 123456789
        self.draft = {
            "name": "Astra Vale",
            "concept": "Lead swordswoman for urban fantasy action scenes.",
            "style": "Anime cinematic",
            "templateType": "adult_female",
        }

    def tearDown(self) -> None:
        self.connection.close()

        if self.original_data_dir is None:
            os.environ.pop("FINAIN_DATA_DIR", None)
        else:
            os.environ["FINAIN_DATA_DIR"] = self.original_data_dir

        if self.original_app_slug is None:
            os.environ.pop("FINAIN_APP_SLUG", None)
        else:
            os.environ["FINAIN_APP_SLUG"] = self.original_app_slug

        self.temp_dir.cleanup()

    def test_standardization_writes_structured_result_and_files(self) -> None:
        self._save_generated_images(
            [
                ("front", build_png_bytes(800, 800)),
                ("side", build_png_bytes(800, 800)),
                ("three-quarter", build_png_bytes(800, 800)),
                ("expression", build_png_bytes(800, 800)),
            ]
        )

        result = self.service_module.standardize_generated_images(
            self.connection,
            self.workflow_run_id,
            self.draft,
            self.updated_at,
        )

        self.assertEqual(result["status"], "ready")
        self.assertEqual(result["readiness"], "ready_for_assetization")
        self.assertEqual(result["rigProfile"], "adult_female_v1")
        self.assertEqual(result["coverViewType"], "front")
        self.assertEqual(result["issueCount"], 0)
        self.assertEqual(len(result["standardizedImages"]), 4)
        self.assertEqual(
            {item["viewType"] for item in result["standardizedImages"]},
            {"front", "side", "three-quarter", "expression"},
        )

        saved_result = self.output_module.get_standardization_result(
            self.connection,
            self.workflow_run_id,
        )
        self.assertIsNotNone(saved_result)
        self.assertEqual(saved_result["status"], "ready")

        standardization_dir = (
            Path(self.temp_dir.name)
            / "workflow-media"
            / self.workflow_run_id
            / "standardization"
        )
        self.assertTrue((standardization_dir / "front.png").exists())
        self.assertTrue((standardization_dir / "side.png").exists())
        self.assertTrue((standardization_dir / "three-quarter.png").exists())
        self.assertTrue((standardization_dir / "expression.png").exists())

    def test_standardization_rejects_missing_required_view(self) -> None:
        self._save_generated_images(
            [
                ("front", build_png_bytes(800, 800)),
                ("side", build_png_bytes(800, 800)),
                ("expression", build_png_bytes(800, 800)),
            ]
        )

        with self.assertRaises(self.service_module.StandardizationValidationError):
            self.service_module.standardize_generated_images(
                self.connection,
                self.workflow_run_id,
                self.draft,
                self.updated_at,
            )

    def test_standardization_rejects_duplicate_view_types(self) -> None:
        self._save_generated_images(
            [
                ("front", build_png_bytes(800, 800)),
                ("front", build_png_bytes(800, 800)),
                ("side", build_png_bytes(800, 800)),
                ("three-quarter", build_png_bytes(800, 800)),
                ("expression", build_png_bytes(800, 800)),
            ]
        )

        with self.assertRaises(self.service_module.StandardizationValidationError):
            self.service_module.standardize_generated_images(
                self.connection,
                self.workflow_run_id,
                self.draft,
                self.updated_at,
            )

    def test_standardization_rejects_unreadable_image_files(self) -> None:
        self._save_generated_images(
            [
                ("front", build_png_bytes(800, 800)),
                ("side", build_png_bytes(800, 800)),
                ("three-quarter", b"not-a-valid-image"),
                ("expression", build_png_bytes(800, 800)),
            ]
        )

        with self.assertRaises(self.service_module.StandardizationExecutionError):
            self.service_module.standardize_generated_images(
                self.connection,
                self.workflow_run_id,
                self.draft,
                self.updated_at,
            )

    def test_standardization_marks_low_resolution_and_aspect_ratio_warnings(self) -> None:
        self._save_generated_images(
            [
                ("front", build_png_bytes(512, 1024)),
                ("side", build_png_bytes(800, 800)),
                ("three-quarter", build_png_bytes(800, 800)),
                ("expression", build_png_bytes(800, 800)),
            ]
        )

        result = self.service_module.standardize_generated_images(
            self.connection,
            self.workflow_run_id,
            self.draft,
            self.updated_at,
        )

        self.assertEqual(result["status"], "review_required")
        self.assertEqual(result["readiness"], "needs_review")
        self.assertEqual(result["issueCount"], 2)
        self.assertEqual(
            {issue["code"] for issue in result["issues"]},
            {"low_resolution", "unexpected_aspect_ratio"},
        )

        front_image = next(
            item for item in result["standardizedImages"] if item["viewType"] == "front"
        )
        self.assertEqual(front_image["status"], "review")
        self.assertEqual(front_image["width"], 512)
        self.assertEqual(front_image["height"], 1024)

    def _save_generated_images(self, images: list[tuple[str, bytes]]) -> None:
        self.output_module.save_generated_images(
            self.connection,
            self.workflow_run_id,
            [
                {
                    "viewType": view_type,
                    "prompt": f"{view_type} prompt",
                    "bytes": image_bytes,
                    "extension": ".png",
                }
                for view_type, image_bytes in images
            ],
            self.updated_at,
        )


if __name__ == "__main__":
    unittest.main()
