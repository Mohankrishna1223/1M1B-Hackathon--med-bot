import uuid
from typing import Any, Dict, List, Optional

# In-memory order store (can be replaced by PostgreSQL/MongoDB)
ORDERS_DB: Dict[str, Dict[str, Any]] = {}


def create_order(
    pharmacy_id: str,
    pharmacy_name: str,
    medicines: List[Dict[str, Any]],
    patient_name: str,
    delivery_address: str,
    human_approved: bool = False,
) -> Dict[str, Any]:
    """
    Order Management + Delivery Agent:
    Enforces Human-in-the-Loop approval before confirming an order with the
    medical store and dispatching a delivery partner.
    """
    order_id = f"ORD-{uuid.uuid4().hex[:8].upper()}"
    total_inr = sum(item.get("price_inr", 0) for item in medicines)

    if not human_approved:
        order = {
            "order_id": order_id,
            "status": "pending_human_approval",
            "requires_human_approval": True,
            "pharmacy_id": pharmacy_id,
            "pharmacy_name": pharmacy_name,
            "patient_name": patient_name,
            "delivery_address": delivery_address,
            "medicines": medicines,
            "total_inr": total_inr,
            "delivery": None,
            "message": "Order created. Awaiting patient/pharmacist confirmation before dispatching.",
        }
        ORDERS_DB[order_id] = order
        return order

    # Dispatch delivery partner once human-approved
    tracking_id = f"TRK-{uuid.uuid4().hex[:8].upper()}"
    order = {
        "order_id": order_id,
        "status": "confirmed_and_dispatched",
        "requires_human_approval": False,
        "pharmacy_id": pharmacy_id,
        "pharmacy_name": pharmacy_name,
        "patient_name": patient_name,
        "delivery_address": delivery_address,
        "medicines": medicines,
        "total_inr": total_inr,
        "delivery": {
            "tracking_id": tracking_id,
            "partner": "MedExpress India",
            "driver_name": "Ramesh Kumar",
            "driver_phone": "+91-98000-12345",
            "eta_minutes": 35,
            "delivery_status": "partner_assigned",
        },
        "message": "Order confirmed with pharmacy and delivery partner assigned.",
    }
    ORDERS_DB[order_id] = order
    return order


def get_order_status(order_id: str) -> Optional[Dict[str, Any]]:
    return ORDERS_DB.get(order_id)
