"""
QR medicine lookup helpers for ph.Aegis.

Developed by Ahmed Waleed Gad | Horus University
"""

import json
import os
from typing import Any, Dict, List, Optional
from urllib.parse import parse_qs, urlparse


def load_medicine_catalog(path: str) -> List[Dict[str, Any]]:
    """Load the QR medicine catalog from disk."""
    if not os.path.exists(path):
        return []

    try:
        with open(path, "r", encoding="utf-8") as file_handle:
            data = json.load(file_handle)
    except (OSError, json.JSONDecodeError):
        return []

    if isinstance(data, list):
        return [item for item in data if isinstance(item, dict)]

    return []


def lookup_medicine_by_qr(
    catalog: List[Dict[str, Any]],
    raw_qr_value: str,
) -> Optional[Dict[str, Any]]:
    """Match a scanned QR value to a medicine entry."""
    normalized_candidates = _build_qr_candidates(raw_qr_value)

    for medicine in catalog:
        medicine_candidates = {
            str(medicine.get("id", "")).strip().lower(),
            str(medicine.get("name", "")).strip().lower(),
            str(medicine.get("url", "")).strip().lower(),
        }
        medicine_candidates.update(
            str(sample).strip().lower()
            for sample in medicine.get("qr_samples", [])
            if str(sample).strip()
        )

        if normalized_candidates & medicine_candidates:
            return _serialize_medicine(medicine)

    return None


def _build_qr_candidates(raw_qr_value: str) -> set[str]:
    """Extract useful matching candidates from a scanned QR payload."""
    raw_value = str(raw_qr_value or "").strip()
    candidates = {raw_value.lower()} if raw_value else set()
    if not raw_value:
        return candidates

    parsed = urlparse(raw_value)
    if parsed.scheme and parsed.netloc:
        query = parse_qs(parsed.query)

        for key in ("id", "medicine", "name"):
            for value in query.get(key, []):
                cleaned = value.strip().lower()
                if cleaned:
                    candidates.add(cleaned)

        path_parts = [part.strip().lower() for part in parsed.path.split("/") if part.strip()]
        candidates.update(path_parts)

    return candidates


def _serialize_medicine(medicine: Dict[str, Any]) -> Dict[str, Any]:
    """Return only the fields needed by the frontend."""
    return {
        "id": medicine.get("id", ""),
        "name": medicine.get("name", ""),
        "active_ingredient": medicine.get("active_ingredient", ""),
        "strength": medicine.get("strength", ""),
        "dosage_form": medicine.get("dosage_form", ""),
        "manufacturer": medicine.get("manufacturer", ""),
        "usage": medicine.get("usage", ""),
        "warning": medicine.get("warning", ""),
        "drug_key": medicine.get("drug_key", ""),
        "url": medicine.get("url", ""),
    }
