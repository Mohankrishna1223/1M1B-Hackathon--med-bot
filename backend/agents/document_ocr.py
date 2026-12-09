import json
import os
from typing import Any, Dict

from google import genai
from google.genai import types


def _get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "your_gemini_api_key_here":
        raise ValueError("GEMINI_API_KEY is not configured in .env")
    return genai.Client(api_key=api_key)


def extract_prescription(file_bytes: bytes, mime_type: str) -> Dict[str, Any]:
    """
    Document OCR Agent:
    Extracts structured prescription details (medicines, dosages, doctor, patient)
    from an uploaded prescription image or PDF using Gemini Vision.
    """
    client = _get_gemini_client()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    prompt = (
        "You are the Document OCR Agent for a healthcare/Medicare assistant.\n"
        "Extract all readable details from this prescription or medical document.\n"
        "Return ONLY valid JSON with this exact structure (no markdown fences):\n"
        "{\n"
        '  "patient_name": string or null,\n'
        '  "doctor_name": string or null,\n'
        '  "date": string or null,\n'
        '  "medicines": [\n'
        "    {\n"
        '      "name": string,\n'
        '      "dosage": string or null,\n'
        '      "frequency": string or null,\n'
        '      "duration": string or null\n'
        "    }\n"
        "  ],\n"
        '  "notes": string or null,\n'
        '  "raw_text": string\n'
        "}"
    )

    response = client.models.generate_content(
        model=model,
        contents=[
            types.Part.from_bytes(data=file_bytes, mime_type=mime_type),
            prompt,
        ],
    )

    raw_output = (response.text or "").strip()
    # Strip markdown code fences if the model included them
    if raw_output.startswith("```"):
        raw_output = raw_output.strip("`")
        if raw_output.startswith("json"):
            raw_output = raw_output[4:].strip()

    try:
        parsed = json.loads(raw_output)
    except json.JSONDecodeError:
        parsed = {
            "patient_name": None,
            "doctor_name": None,
            "date": None,
            "medicines": [],
            "notes": "Could not parse structured JSON; see raw_text.",
            "raw_text": raw_output,
        }

    parsed["requires_human_approval"] = True
    return parsed
