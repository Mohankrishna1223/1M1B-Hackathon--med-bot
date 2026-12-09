import os
from typing import List, Literal, Optional, TypedDict

from google import genai
from langgraph.graph import END, StateGraph

IntentType = Literal[
    "medical_rag",
    "document_ocr",
    "prescription_validation",
    "pharmacy_discovery",
    "order_management",
    "delivery",
    "preventive_care",
]


class AgentState(TypedDict):
    query: str
    sector: str
    intent: Optional[str]
    next_agent: Optional[str]
    requires_human_approval: bool
    response: Optional[str]
    sources: List[str]


def _get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "your_gemini_api_key_here":
        raise ValueError("GEMINI_API_KEY is not configured in .env")
    return genai.Client(api_key=api_key)


def classify_intent_node(state: AgentState) -> AgentState:
    """Supervisor node: classifies user intent and determines routing."""
    client = _get_gemini_client()
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    prompt = (
        f"You are the Supervisor/Orchestrator for a {state['sector']} multi-agent assistant.\n"
        "Classify the user's request into EXACTLY ONE of these agent keys:\n"
        "- medical_rag: general medical/Medicare questions, symptoms, coverage, guidelines\n"
        "- document_ocr: uploading or extracting text from a prescription or medical report\n"
        "- prescription_validation: checking or validating prescribed medicines and dosages\n"
        "- pharmacy_discovery: finding nearby medical stores, pharmacies, or medicine stock\n"
        "- order_management: placing, paying for, or managing a medicine order\n"
        "- delivery: tracking delivery or delivery partner status\n"
        "- preventive_care: screenings, checkups, or follow-up reminders\n\n"
        f"User request: {state['query']}\n"
        "Reply with ONLY the agent key."
    )

    result = client.models.generate_content(model=model, contents=prompt)
    raw_intent = (result.text or "medical_rag").strip().lower()

    valid_intents = {
        "medical_rag",
        "document_ocr",
        "prescription_validation",
        "pharmacy_discovery",
        "order_management",
        "delivery",
        "preventive_care",
    }
    intent = raw_intent if raw_intent in valid_intents else "medical_rag"
    needs_hitl = intent in {"prescription_validation", "order_management"}

    return {
        **state,
        "intent": intent,
        "next_agent": intent,
        "requires_human_approval": needs_hitl,
    }


def route_to_agent(state: AgentState) -> str:
    return state.get("next_agent") or "medical_rag"


def _placeholder_agent_node(agent_name: str):
    def node(state: AgentState) -> AgentState:
        hitl_note = (
            " (Human-in-the-Loop approval required before finalizing.)"
            if state.get("requires_human_approval")
            else ""
        )
        return {
            **state,
            "response": f"[Supervisor routed to `{agent_name}`]{hitl_note} Agent module is ready to be connected.",
        }
    return node


def build_supervisor_graph():
    graph = StateGraph(AgentState)

    graph.add_node("supervisor", classify_intent_node)
    graph.add_node("medical_rag", _placeholder_agent_node("medical_rag"))
    graph.add_node("document_ocr", _placeholder_agent_node("document_ocr"))
    graph.add_node("prescription_validation", _placeholder_agent_node("prescription_validation"))
    graph.add_node("pharmacy_discovery", _placeholder_agent_node("pharmacy_discovery"))
    graph.add_node("order_management", _placeholder_agent_node("order_management"))
    graph.add_node("delivery", _placeholder_agent_node("delivery"))
    graph.add_node("preventive_care", _placeholder_agent_node("preventive_care"))

    graph.set_entry_point("supervisor")

    graph.add_conditional_edges(
        "supervisor",
        route_to_agent,
        {
            "medical_rag": "medical_rag",
            "document_ocr": "document_ocr",
            "prescription_validation": "prescription_validation",
            "pharmacy_discovery": "pharmacy_discovery",
            "order_management": "order_management",
            "delivery": "delivery",
            "preventive_care": "preventive_care",
        },
    )

    for node_name in [
        "medical_rag",
        "document_ocr",
        "prescription_validation",
        "pharmacy_discovery",
        "order_management",
        "delivery",
        "preventive_care",
    ]:
        graph.add_edge(node_name, END)

    return graph.compile()


supervisor_app = build_supervisor_graph()


def run_supervisor(query: str, sector: str = "healthcare") -> AgentState:
    initial_state: AgentState = {
        "query": query,
        "sector": sector,
        "intent": None,
        "next_agent": None,
        "requires_human_approval": False,
        "response": None,
        "sources": [],
    }
    return supervisor_app.invoke(initial_state)
