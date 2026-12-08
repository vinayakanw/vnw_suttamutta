"""Suttamutta summarizer: an OPTIONAL microservice that condenses a news article with an AI model.

Design notes
* The model is loaded lazily on first request, so the service starts instantly and tests need no ML libraries.
* Input is validated and bounded; the model name is configured by environment, never by the caller.
* Output is always labelled as AI-generated: abstractive models can make mistakes.
"""
from __future__ import annotations

import os
import threading
from typing import Callable, Optional

from flask import Flask, jsonify, request

MIN_CHARS = 200
MAX_CHARS = 8000
DEFAULT_MODEL = "facebook/bart-large-cnn"

Summarizer = Callable[[str], str]


def make_hf_summarizer(model_name: str) -> Summarizer:
    """Build a Hugging Face summarisation callable. Imported lazily: torch/transformers are heavy."""
    from transformers import pipeline  # type: ignore

    pipe = pipeline("summarization", model=model_name)

    def run(text: str) -> str:
        out = pipe(text, max_length=120, min_length=30, do_sample=False, truncation=True)
        return out[0]["summary_text"].strip()

    return run


def create_app(summarizer: Optional[Summarizer] = None, model_name: Optional[str] = None) -> Flask:
    app = Flask(__name__)
    model = model_name or os.environ.get("SUMMARIZER_MODEL", DEFAULT_MODEL)
    state = {"fn": summarizer}
    lock = threading.Lock()

    def get_fn() -> Summarizer:
        with lock:  # load once, even under concurrent first requests
            if state["fn"] is None:
                state["fn"] = make_hf_summarizer(model)
            return state["fn"]  # type: ignore[return-value]

    @app.get("/health")
    def health():
        return jsonify(status="ok", model=model, loaded=state["fn"] is not None)

    @app.post("/summarize")
    def summarize():
        data = request.get_json(silent=True)
        text = data.get("text") if isinstance(data, dict) else None
        if not isinstance(text, str):
            return jsonify(error="Body must be JSON with a string field 'text'."), 400
        text = " ".join(text.split())
        if len(text) < MIN_CHARS:
            return jsonify(error=f"Text is too short to summarise (minimum {MIN_CHARS} characters)."), 400
        if len(text) > MAX_CHARS:
            text = text[:MAX_CHARS]
        try:
            summary = get_fn()(text)
        except Exception:  # model missing, out of memory, etc: never leak internals
            app.logger.exception("summarisation failed")
            return jsonify(error="The summariser is unavailable right now."), 503
        return jsonify(summary=summary, model=model, aiGenerated=True)

    return app


if __name__ == "__main__":
    create_app().run(host="0.0.0.0", port=int(os.environ.get("PORT", "5001")))
