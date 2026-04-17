from dataclasses import dataclass
from typing import Any


DEFAULT_DRAFT = {
    "name": "Astra Vale",
    "concept": "Lead swordswoman for urban fantasy action scenes.",
    "style": "Anime cinematic",
    "templateType": "adult_female",
}


@dataclass(frozen=True)
class NodeDefinition:
    node_id: str
    node_type: str
    title: str
    accent: str
    idle_summary: str
    idle_output: str
    idle_fields: list[dict[str, str]]
    running_output: str | None = None
    running_fields: list[dict[str, str]] | None = None
    success_output: str | None = None


NODE_DEFINITIONS = [
    NodeDefinition(
        node_id="node-character-description",
        node_type="character_description",
        title="Character Description",
        accent="from-[#F6D365]/25 via-[#FDA085]/18 to-transparent",
        idle_summary="Describe the hero, style, and template for the reusable character asset.",
        idle_output="Draft ready",
        idle_fields=[],
        success_output="Draft locked",
    ),
    NodeDefinition(
        node_id="node-prompt-build",
        node_type="prompt_build",
        title="Prompt Build",
        accent="from-[#8EC5FC]/20 via-[#E0C3FC]/16 to-transparent",
        idle_summary="Convert the character draft into a binding-first generation prompt.",
        idle_output="Awaiting draft",
        idle_fields=[
            {"label": "Bias", "value": "Binding Friendly"},
            {"label": "Views", "value": "4 Required"},
            {"label": "Provider", "value": "Single API"},
        ],
        running_output="Building prompt",
        running_fields=[
            {"label": "Bias", "value": "Binding Friendly"},
            {"label": "Views", "value": "4 Required"},
            {"label": "Provider", "value": "Calling API"},
        ],
        success_output="Prompt built",
    ),
    NodeDefinition(
        node_id="node-image-generation",
        node_type="image_generation",
        title="Image Generation",
        accent="from-[#43E97B]/20 via-[#38F9D7]/16 to-transparent",
        idle_summary="Generate front, side, three-quarter, and base expression views.",
        idle_output="Awaiting prompt",
        idle_fields=[
            {"label": "Front", "value": "Pending"},
            {"label": "Side", "value": "Pending"},
            {"label": "3/4", "value": "Pending"},
        ],
        running_output="Generating views",
        running_fields=[
            {"label": "Front", "value": "Rendering"},
            {"label": "Side", "value": "Queued"},
            {"label": "3/4", "value": "Queued"},
        ],
        success_output="Views generated",
    ),
    NodeDefinition(
        node_id="node-standardization",
        node_type="standardization",
        title="Standardization",
        accent="from-[#5EFCE8]/18 via-[#736EFE]/16 to-transparent",
        idle_summary="Check full-body framing, isolate the subject, and normalize view groups.",
        idle_output="Awaiting images",
        idle_fields=[
            {"label": "Body Fit", "value": "Pending"},
            {"label": "Background", "value": "Pending"},
            {"label": "Pose", "value": "Pending"},
        ],
        running_output="Normalizing views",
        running_fields=[
            {"label": "Body Fit", "value": "Matching"},
            {"label": "Background", "value": "Cleaning"},
            {"label": "Pose", "value": "Checking"},
        ],
        success_output="Views normalized",
    ),
    NodeDefinition(
        node_id="node-character-assetization",
        node_type="character_assetization",
        title="Character Assetization",
        accent="from-[#F093FB]/18 via-[#F5576C]/16 to-transparent",
        idle_summary="Build layered outputs, assign the shared rig profile, and save the manifest.",
        idle_output="Awaiting normalized views",
        idle_fields=[
            {"label": "Rig", "value": "Pending"},
            {"label": "Layers", "value": "Pending"},
            {"label": "Manifest", "value": "Pending"},
        ],
        running_output="Building asset",
        running_fields=[
            {"label": "Rig", "value": "adult_female_v1"},
            {"label": "Layers", "value": "Building"},
            {"label": "Manifest", "value": "Writing"},
        ],
        success_output="Asset package ready",
    ),
    NodeDefinition(
        node_id="node-motion-preview",
        node_type="motion_preview",
        title="Motion Preview",
        accent="from-[#FCCB90]/18 via-[#D57EEB]/16 to-transparent",
        idle_summary="Preview the mapped character against a template action before saving.",
        idle_output="Awaiting asset",
        idle_fields=[
            {"label": "Action", "value": "attack_start"},
            {"label": "Preview", "value": "2.5D layered"},
            {"label": "Loop", "value": "Pending"},
        ],
        running_output="Rendering preview",
        running_fields=[
            {"label": "Action", "value": "attack_start"},
            {"label": "Preview", "value": "Rendering"},
            {"label": "Loop", "value": "3.2s"},
        ],
        success_output="Preview complete",
    ),
]

RUNNING_ACTIVITY_BY_NODE_ID = {
    "node-prompt-build": "Prompt Build running",
    "node-image-generation": "Image Generation running",
    "node-standardization": "Standardization running",
    "node-character-assetization": "Character Assetization running",
    "node-motion-preview": "Motion Preview running",
}

NODE_DEFINITION_BY_ID = {definition.node_id: definition for definition in NODE_DEFINITIONS}


def _format_template_label(template_type: str) -> str:
    return template_type.replace("_", " ").title()


def build_nodes(draft: dict[str, str]) -> list[dict[str, Any]]:
    nodes: list[dict[str, Any]] = []

    for index, definition in enumerate(NODE_DEFINITIONS):
        if definition.node_type == "character_description":
            nodes.append(
                {
                    "id": definition.node_id,
                    "type": definition.node_type,
                    "title": definition.title,
                    "summary": draft["concept"],
                    "status": "ready",
                    "output": definition.idle_output,
                    "accent": definition.accent,
                    "fields": [
                        {"label": "Name", "value": draft["name"]},
                        {"label": "Style", "value": draft["style"]},
                        {
                            "label": "Template",
                            "value": _format_template_label(draft["templateType"]),
                        },
                    ],
                }
            )
            continue

        nodes.append(
            {
                "id": definition.node_id,
                "type": definition.node_type,
                "title": definition.title,
                "summary": definition.idle_summary,
                "status": "idle" if index > 0 else "ready",
                "output": definition.idle_output,
                "accent": definition.accent,
                "fields": definition.idle_fields,
            }
        )

    return nodes


def definition_by_node_id(node_id: str) -> NodeDefinition:
    return NODE_DEFINITION_BY_ID[node_id]
