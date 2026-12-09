from typing import Any, Dict, List, Optional

# Sample Indian pharmacy inventory store (can be replaced by live Pharmacy APIs)
SAMPLE_PHARMACIES = [
    {
        "pharmacy_id": "PH-001",
        "name": "Apollo Pharmacy",
        "address": "MG Road, Bengaluru",
        "pincode": "560001",
        "phone": "+91-80-4000-1111",
        "distance_km": 1.2,
        "is_open": True,
        "delivery_available": True,
        "inventory": {
            "paracetamol": {"in_stock": True, "price_inr": 28},
            "dolo 650": {"in_stock": True, "price_inr": 30},
            "amoxicillin": {"in_stock": True, "price_inr": 85},
            "metformin": {"in_stock": True, "price_inr": 45},
            "atorvastatin": {"in_stock": True, "price_inr": 95},
            "azithromycin": {"in_stock": True, "price_inr": 118},
        },
    },
    {
        "pharmacy_id": "PH-002",
        "name": "Jan Aushadhi Kendra",
        "address": "Indiranagar 100ft Road, Bengaluru",
        "pincode": "560038",
        "phone": "+91-80-4000-2222",
        "distance_km": 2.4,
        "is_open": True,
        "delivery_available": True,
        "inventory": {
            "paracetamol": {"in_stock": True, "price_inr": 10},
            "metformin": {"in_stock": True, "price_inr": 18},
            "atorvastatin": {"in_stock": True, "price_inr": 32},
            "amoxicillin": {"in_stock": False, "price_inr": 40},
        },
    },
    {
        "pharmacy_id": "PH-003",
        "name": "MedPlus Pharmacy",
        "address": "Koramangala 4th Block, Bengaluru",
        "pincode": "560034",
        "phone": "+91-80-4000-3333",
        "distance_km": 3.1,
        "is_open": True,
        "delivery_available": True,
        "inventory": {
            "dolo 650": {"in_stock": True, "price_inr": 29},
            "azithromycin": {"in_stock": True, "price_inr": 115},
            "omeprazole": {"in_stock": True, "price_inr": 52},
            "cetirizine": {"in_stock": True, "price_inr": 22},
        },
    },
]


def discover_pharmacies(
    medicines: List[str],
    pincode: Optional[str] = None,
    max_distance_km: float = 10.0,
) -> Dict[str, Any]:
    """
    Pharmacy Discovery Agent:
    Finds nearby medical stores and checks inventory availability for requested medicines.
    """
    normalized_meds = [m.strip().lower() for m in medicines if m.strip()]
    results = []

    for store in SAMPLE_PHARMACIES:
        if store["distance_km"] > max_distance_km:
            continue

        matched = []
        missing = []
        total_inr = 0

        for med in normalized_meds:
            # Match exact or substring in inventory keys
            inv_match = next(
                (info for key, info in store["inventory"].items() if med in key or key in med),
                None,
            )
            if inv_match and inv_match["in_stock"]:
                matched.append({"name": med, "price_inr": inv_match["price_inr"]})
                total_inr += inv_match["price_inr"]
            else:
                missing.append(med)

        results.append({
            "pharmacy_id": store["pharmacy_id"],
            "name": store["name"],
            "address": store["address"],
            "pincode": store["pincode"],
            "phone": store["phone"],
            "distance_km": store["distance_km"],
            "is_open": store["is_open"],
            "delivery_available": store["delivery_available"],
            "available_medicines": matched,
            "unavailable_medicines": missing,
            "estimated_total_inr": total_inr,
            "match_count": len(matched),
        })

    # Sort by most medicines in stock, then closest distance
    results.sort(key=lambda x: (-x["match_count"], x["distance_km"]))

    return {
        "requested_medicines": normalized_meds,
        "pincode": pincode,
        "pharmacies": results,
    }
