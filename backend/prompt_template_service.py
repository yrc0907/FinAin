from typing import TypedDict


class PromptBundle(TypedDict):
    basePrompt: str
    frontPrompt: str
    sidePrompt: str
    threeQuarterPrompt: str
    expressionPrompt: str


TEMPLATE_DESCRIPTORS = {
    "adult_female": "adult female hero proportions",
    "adult_male": "adult male hero proportions",
    "youth": "youth character proportions",
}


def _sanitize_text(value: str, fallback: str) -> str:
    normalized = " ".join(value.strip().split())
    return normalized or fallback


def _build_base_prompt(
    name: str,
    concept: str,
    style: str,
    template_type: str,
) -> str:
    template_descriptor = TEMPLATE_DESCRIPTORS.get(template_type, "character sheet proportions")
    return (
        f"{name}, {concept}, {style}, {template_descriptor}, "
        "full body character sheet, centered subject, clean silhouette, "
        "consistent costume details, binding-friendly design, plain background, high detail"
    )


def build_prompt_bundle(draft: dict[str, str]) -> PromptBundle:
    name = _sanitize_text(draft.get("name", ""), "Unnamed Character")
    concept = _sanitize_text(draft.get("concept", ""), "stylized action protagonist")
    style = _sanitize_text(draft.get("style", ""), "anime concept art")
    template_type = draft.get("templateType", "").strip()
    base_prompt = _build_base_prompt(name, concept, style, template_type)

    return {
        "basePrompt": base_prompt,
        "frontPrompt": f"{base_prompt}, front view, straight standing pose, arms relaxed",
        "sidePrompt": f"{base_prompt}, side view, profile silhouette, neutral stance",
        "threeQuarterPrompt": (
            f"{base_prompt}, three-quarter view, readable depth, balanced action-ready stance"
        ),
        "expressionPrompt": (
            f"{base_prompt}, neutral expression, front-facing portrait reference, calm eyes"
        ),
    }
