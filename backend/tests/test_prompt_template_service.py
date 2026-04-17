import unittest

from backend.prompt_template_service import build_prompt_bundle


class PromptTemplateServiceTests(unittest.TestCase):
    def test_build_prompt_bundle_creates_four_view_prompts(self) -> None:
        bundle = build_prompt_bundle(
            {
                "name": "Nova Cross",
                "concept": "Urban fantasy striker",
                "style": "Cel anime",
                "templateType": "adult_female",
            }
        )

        self.assertIn("Nova Cross", bundle["basePrompt"])
        self.assertIn("front view", bundle["frontPrompt"].lower())
        self.assertIn("side view", bundle["sidePrompt"].lower())
        self.assertIn("three-quarter", bundle["threeQuarterPrompt"].lower())
        self.assertIn("neutral expression", bundle["expressionPrompt"].lower())


if __name__ == "__main__":
    unittest.main()
