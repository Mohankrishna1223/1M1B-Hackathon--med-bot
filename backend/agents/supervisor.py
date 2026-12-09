import os
from typing import List, Literal, Optional, TypedDict

from google import genai
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, StateGraph
from pinecone import Pinecone
import voyageai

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
    attempts: int
    fallback_used: bool
    last_error: Optional[str]


def _with_retry_and_fallback(fn, agent_name: str, max_retries: int = 3):
    """Runs an agent node up to `max_retries` times; falls back gracefully on failure."""
    def wrapper(state: AgentState) -> AgentState:
        last_err = None
        for attempt in range(1, max_retries + 1):
            try:
                result = fn(state)
                return {
                    **result,
                    "attempts": attempt,
                    "fallback_used": False,
                    "last_error": None,
                }
            except Exception as exc:
                last_err = str(exc)

        # Fallback response after 3 failed attempts
        fallback_msg = (
            f"[{agent_name}] failed after {max_retries} attempts ({last_err}). "
            "Falling back to safe response."
        )
        if agent_name == "medical_rag":
            try:
                client = _get_gemini_client()
                res = client.models.generate_content(
                    model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
                    contents=f"Answer this {state['sector']} question concisely: {state['query']}",
                )
                fallback_msg = res.text or fallback_msg
            except Exception:
                pass

        return {
            **state,
            "attempts": max_retries,
            "fallback_used": True,
            "last_error": last_err,
            "response": fallback_msg,
        }

    return wrapper


def _get_gemini_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key == "your_gemini_api_key_here":
        raise ValueError("GEMINI_API_KEY is not configured in .env")
    return genai.Client(api_key=api_key)


def classify_intent_node(state: AgentState) -> AgentState:
    """Supervisor node: classifies user intent and determines routing."""
    client = _get_gemini_client()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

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


def _medical_rag_node(state: AgentState) -> AgentState:
    pinecone_key = os.getenv("PINECONE_API_KEY")
    voyage_key = os.getenv("voyage_apikey") or os.getenv("VOYAGE_API_KEY")
    if not pinecone_key or pinecone_key == "your_pinecone_api_key_here" or not voyage_key:
        return {
            **state,
            "response": "Medical RAG Agent is ready, but PINECONE_API_KEY or voyage_apikey is not configured in .env.",
        }

    voyage_client = voyageai.Client(api_key=voyage_key)
    pc = Pinecone(api_key=pinecone_key)
    index = pc.Index(os.getenv("PINECONE_INDEX_NAME", "medicare-rag-index"))

    embed_result = voyage_client.embed(
        [state["query"]],
        model=os.getenv("VOYAGE_EMBEDDING_MODEL", "voyage-3"),
        input_type="query",
    )
    search_results = index.query(
        vector=embed_result.embeddings[0],
        top_k=5,
        include_metadata=True,
    )

    contexts, sources = [], []
    for match in search_results.get("matches", []):
        meta = match.get("metadata", {})
        if meta.get("text"):
            contexts.append(meta["text"])
        if meta.get("source") and meta["source"] not in sources:
            sources.append(meta["source"])

    context_block = "\n\n---\n\n".join(contexts) if contexts else "No relevant documents found."
    client = _get_gemini_client()
    prompt = (
        f"You are Juno, a helpful {state['sector']} assistant. "
        "Answer using ONLY the provided context.\n\n"
        f"Context:\n{context_block}\n\nQuestion: {state['query']}\n\nAnswer:"
    )
    res = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        contents=prompt,
    )
    return {**state, "response": res.text, "sources": sources}


def build_supervisor_graph():
    graph = StateGraph(AgentState)

    graph.add_node("supervisor", _with_retry_and_fallback(classify_intent_node, "supervisor"))
    graph.add_node("medical_rag", _with_retry_and_fallback(_medical_rag_node, "medical_rag"))
    graph.add_node("document_ocr", _with_retry_and_fallback(_placeholder_agent_node("document_ocr"), "document_ocr"))
    graph.add_node(
        "prescription_validation",
        _with_retry_and_fallback(_placeholder_agent_node("prescription_validation"), "prescription_validation"),
    )
    graph.add_node(
        "pharmacy_discovery",
        _with_retry_and_fallback(_placeholder_agent_node("pharmacy_discovery"), "pharmacy_discovery"),
    )
    graph.add_node(
        "order_management",
        _with_retry_and_fallback(_placeholder_agent_node("order_management"), "order_management"),
    )
    graph.add_node("delivery", _with_retry_and_fallback(_placeholder_agent_node("delivery"), "delivery"))
    graph.add_node(
        "preventive_care",
        _with_retry_and_fallback(_placeholder_agent_node("preventive_care"), "preventive_care"),
    )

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

    return graph.compile(checkpointer=MemorySaver())


supervisor_app = build_supervisor_graph()


def run_supervisor(query: str, sector: str = "healthcare", thread_id: str = "default") -> AgentState:
    initial_state: AgentState = {
        "query": query,
        "sector": sector,
        "intent": None,
        "next_agent": None,
        "requires_human_approval": False,
        "response": None,
        "sources": [],
        "attempts": 0,
        "fallback_used": False,
        "last_error": None,
    }
    config = {"configurable": {"thread_id": thread_id}}
    return supervisor_app.invoke(initial_state, config=config)


def get_thread_state(thread_id: str = "default") -> Optional[dict]:
    config = {"configurable": {"thread_id": thread_id}}
    snapshot = supervisor_app.get_state(config)
    return snapshot.values if snapshot else None
