import json
import os
from typing import Any, Dict, List, Optional

from google import genai


def _get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "your_gemini_api_key_here":
        raise ValueError("GEMINI_API_KEY is not configured in .env")
    return genai.Client(api_key=api_key)


def validate_prescription(
    medicines: List[Dict[str, Any]],
    patient_age: Optional[int] = None,
    allergies: Optional[List[str]] = None,
    conditions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Prescription Validation Agent:
    Performs structured safety checks on extracted medicines (dosage, interactions,
    generic equivalents in India, and allergy/condition warnings) and enforces
    Human-in-the-Loop approval.
    """
    client = _get_gemini_client()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    payload = {
        "medicines": medicines,
        "patient_age": patient_age,
        "allergies": allergies or [],
        "conditions": conditions or [],
    }

    prompt = (
        "You are the Prescription Validation Agent for an Indian healthcare/Medicare assistant.\n"
        "Review the structured prescription and patient context below.\n"
        "Return ONLY valid JSON (no markdown fences) with this exact structure:\n"
        "{\n"
        '  "is_valid": boolean,\n'
        '  "validated_medicines": [\n'
        "    {\n"
        '      "name": string,\n'
        '      "generic_name": string or null,\n'
        '      "dosage_status": "ok" | "check_needed",\n'
        '      "notes": string or null\n'
        "    }\n"
        "  ],\n"
        '  "warnings": [string],\n'
        '  "interactions": [string],\n'
        '  "pharmacist_review_required": boolean\n'
        "}\n\n"
        f"Input:\n{json.dumps(payload, indent=2)}"
    )

    response = client.models.generate_content(model=model, contents=prompt)
    raw_output = (response.text or "").strip()

    if raw_output.startswith("```"):
        raw_output = raw_output.strip("`")
        if raw_output.startswith("json"):
            raw_output = raw_output[4:].strip()

    try:
        parsed = json.loads(raw_output)
    except json.JSONDecodeError:
        parsed = {
            "is_valid": False,
            "validated_medicines": [],
            "warnings": ["Could not parse structured validation output."],
            "interactions": [],
            "pharmacist_review_required": True,
            "raw_output": raw_output,
        }

    parsed["requires_human_approval"] = True
    return parsed
