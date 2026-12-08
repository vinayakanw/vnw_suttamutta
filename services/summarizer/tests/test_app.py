import unittest

from app import MAX_CHARS, MIN_CHARS, create_app

LONG = "The district administration announced a new drinking water scheme. " * 8


class SummarizerApiTests(unittest.TestCase):
    def client(self, fn=None):
        return create_app(summarizer=fn, model_name="test-model").test_client()

    def test_health_does_not_load_the_model(self):
        r = self.client().get("/health")
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.get_json()["loaded"])

    def test_summarises_and_labels_output_as_ai(self):
        r = self.client(lambda t: "Short summary.").post("/summarize", json={"text": LONG})
        body = r.get_json()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(body["summary"], "Short summary.")
        self.assertTrue(body["aiGenerated"])

    def test_rejects_bad_input(self):
        c = self.client(lambda t: "x")
        self.assertEqual(c.post("/summarize", data="nope").status_code, 400)
        self.assertEqual(c.post("/summarize", json={"text": 5}).status_code, 400)
        self.assertEqual(c.post("/summarize", json={"text": "a" * (MIN_CHARS - 1)}).status_code, 400)

    def test_input_is_truncated_not_rejected_when_huge(self):
        seen = {}
        def fn(t):
            seen["len"] = len(t)
            return "ok"
        self.assertEqual(self.client(fn).post("/summarize", json={"text": "word " * 5000}).status_code, 200)
        self.assertLessEqual(seen["len"], MAX_CHARS)

    def test_model_failure_is_a_clean_503(self):
        def boom(t):
            raise RuntimeError("secret internal path /models/x")
        r = self.client(boom).post("/summarize", json={"text": LONG})
        self.assertEqual(r.status_code, 503)
        self.assertNotIn("secret", r.get_data(as_text=True))


if __name__ == "__main__":
    unittest.main()
