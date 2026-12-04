"""
Clinician-note generation.

Order of preference:
  1. Local Ollama (OLLAMA_URL, default http://localhost:11434) - same as the original project.
  2. Any OpenAI-compatible chat API (LLM_API_URL + LLM_API_KEY + LLM_MODEL), e.g. Groq's free tier.
  3. A deterministic template note, so the pipeline never fails when no LLM is reachable
     (free hosting cannot run Mistral locally).
"""
import json
import os

import requests

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/") + "/api/generate"
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "mistral")
USE_OLLAMA = os.getenv("USE_OLLAMA", "true").lower() == "true"

LLM_API_URL = os.getenv("LLM_API_URL", "").strip()          # e.g. https://api.groq.com/openai/v1/chat/completions
LLM_API_KEY = os.getenv("LLM_API_KEY", "").strip()
LLM_MODEL = os.getenv("LLM_MODEL", "llama-3.1-8b-instant")


def _note_prompt(probabilities, priority, confidence_level):
    return f"""
You are an expert radiologist.

AI Probabilities:
{json.dumps(probabilities, indent=2)}

Triage Priority: {priority}
AI Confidence Level: {confidence_level}

Write a structured clinician note including:
- Impression
- Interpretation
- Risk discussion
- Recommendation
- Do not add patient name in note and other unnecessary things like title.

Be professional and concise.
"""


def _ask_ollama(prompt):
    response = requests.post(
        OLLAMA_URL,
        json={"model": OLLAMA_MODEL, "prompt": prompt, "stream": False},
        timeout=120,
    )
    response.raise_for_status()
    return response.json()["response"]


def _ask_openai_compatible(prompt):
    response = requests.post(
        LLM_API_URL,
        headers={"Authorization": f"Bearer {LLM_API_KEY}"},
        json={
            "model": LLM_MODEL,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.3,
        },
        timeout=60,
    )
    response.raise_for_status()
    return response.json()["choices"][0]["message"]["content"]


def _ask_llm(prompt):
    """Try each configured LLM in turn; return None if none answered."""
    if USE_OLLAMA:
        try:
            return _ask_ollama(prompt)
        except Exception as e:  # noqa: BLE001
            print(f"[clinician_llm] Ollama unavailable: {e}")
    if LLM_API_URL and LLM_API_KEY:
        try:
            return _ask_openai_compatible(prompt)
        except Exception as e:  # noqa: BLE001
            print(f"[clinician_llm] LLM API failed: {e}")
    return None


def _template_note(probabilities, priority, confidence_level):
    ranked = sorted(probabilities.items(), key=lambda kv: kv[1], reverse=True)
    top_label, top_prob = ranked[0]
    others = ", ".join(f"{k} ({v * 100:.1f}%)" for k, v in ranked[1:])

    if top_label == "No Finding":
        impression = (f"No acute cardiopulmonary abnormality is favoured by the model "
                      f"(No Finding {top_prob * 100:.1f}%).")
    else:
        impression = (f"Findings are most suggestive of {top_label} "
                      f"(probability {top_prob * 100:.1f}%).")

    risk = {
        "HIGH": "High triage priority: prompt clinical correlation is advised.",
        "MEDIUM": "Intermediate triage priority: review within the routine urgent window.",
    }.get(priority, "Low triage priority: no urgent action is suggested by the model.")

    if priority == "HIGH":
        rec = "Expedited radiologist review and correlation with clinical signs, labs and vitals."
    elif priority == "MEDIUM":
        rec = "Radiologist review; consider follow-up imaging if symptoms persist or worsen."
    else:
        rec = "Routine review. Follow-up imaging in 4-6 weeks if clinically indicated."

    return (
        f"Impression:\n{impression}\n\n"
        f"Interpretation:\nSecondary possibilities: {others}. "
        f"Model confidence level is {confidence_level}.\n\n"
        f"Risk discussion:\n{risk}\n\n"
        f"Recommendation:\n{rec}\n\n"
        "This interpretation is derived from model probabilities alone and must be confirmed "
        "by a licensed clinician with physical examination and appropriate diagnostic tests."
    )


def generate_clinician_note(probabilities, priority, confidence_level):
    answer = _ask_llm(_note_prompt(probabilities, priority, confidence_level))
    return answer if answer else _template_note(probabilities, priority, confidence_level)


def answer_medical_question(question):
    prompt = f"""
You are a clinical AI assistant.
Answer the following medical question clearly and safely:

{question}
"""
    answer = _ask_llm(prompt)
    return answer or "The language model is not available right now. Please ask your doctor."
