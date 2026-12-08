# Summarizer service (optional)

A small Flask service that returns an AI-generated summary for a block of
article text. The news API uses it at `POST /api/v1/summarize` when
`SUMMARIZER_URL` is set.

> **Accuracy note:** abstractive models can state things the source never
> said. AI responses are labelled `aiGenerated`, and the API falls back to an
> extractive summary if the service fails. This service is optional.

From `services/summarizer`:

```bash
pip install -r requirements.txt
python app.py
```

The service listens on port `5001`. `SUMMARIZER_MODEL` defaults to
`facebook/bart-large-cnn`; `PORT` changes the listener port. The endpoint
`POST /summarize` requires at least 200 characters of text.

Run tests without ML libraries:

```bash
pip install -r requirements-dev.txt
python -m unittest discover -s tests
```
