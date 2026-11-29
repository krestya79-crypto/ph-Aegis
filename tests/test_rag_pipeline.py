import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from pypdf import PdfReader

from rag import pipeline


class FakeEmbedder:
    """Deterministic 64D test double; live Ollama embeddings are checked separately."""
    def __call__(self, texts):
        vectors = []
        for text in texts:
            tokens = set(text.lower().split())
            vector = [0.0] * 64
            for token in tokens:
                vector[hash(token) % 64] += 1.0
            vectors.append(vector)
        return vectors


class RagPipelineTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.db = Path(self.temp.name) / "rag.sqlite3"
        self.db_patch = patch.object(pipeline, "DB_PATH", self.db)
        self.db_patch.start()
        self.embedder = FakeEmbedder()
        self.source = Path(self.temp.name) / "test.txt"
        self.source.write_text("A synthetic test note states: aspirin can irritate the stomach. This is test content, not medical advice.", encoding="utf-8")

    def tearDown(self):
        self.db_patch.stop()
        self.temp.cleanup()

    def test_real_pdf_extraction_and_page_numbers(self):
        pdfs = list((Path(__file__).parents[1] / "medical_documents").glob("*.pdf"))
        self.assertTrue(pdfs)
        pages = pipeline.extract_pages(pdfs[0])
        self.assertTrue(pages)
        reader = PdfReader(str(pdfs[0]))
        self.assertEqual(pages[0][0], "1")
        self.assertEqual(len(pages), len(reader.pages))
        self.assertTrue(any(text.strip() for _, text in pages))

    def test_empty_or_corrupt_pdf_is_reported_cleanly(self):
        empty = Path(self.temp.name) / "empty.pdf"
        corrupt = Path(self.temp.name) / "corrupt.pdf"
        empty.write_bytes(b"")
        corrupt.write_bytes(b"not a pdf")
        with self.assertRaisesRegex(ValueError, "empty"):
            pipeline.extract_pages(empty)
        with self.assertRaisesRegex(ValueError, "Could not read PDF"):
            pipeline.extract_pages(corrupt)

    def test_txt_extract_chunk_metadata_storage_retrieval_and_restart(self):
        with patch.object(pipeline, "_embed", self.embedder):
            count = pipeline.ingest_file(self.source, title="Synthetic test note", authority="Synthetic fixture", source_url="https://example.invalid/test", published="Not applicable", retrieval_date="2026-11-27")
            self.assertGreater(count, 0)
            self.assertEqual(pipeline.ingest_file(self.source, title="Synthetic test note", authority="Synthetic fixture", source_url="https://example.invalid/test"), 0)
            result = pipeline.retrieve("aspirin stomach", embedder=self.embedder, threshold=0.01)
        self.assertTrue(result)
        self.assertIn("aspirin", result[0]["text"].lower())
        self.assertEqual(result[0]["metadata"]["issuing_authority"], "Synthetic fixture")
        self.assertEqual(result[0]["metadata"]["page_number"], "1")
        self.assertEqual(result[0]["metadata"]["retrieval_date"], "2026-11-27")
        pipeline.DB_PATH = self.db
        self.assertEqual(pipeline.status()["chunks"], count)

    def test_generation_receives_context_and_citations(self):
        with patch.object(pipeline, "_embed", self.embedder):
            pipeline.ingest_file(self.source, title="Synthetic test note", authority="Synthetic fixture", source_url="https://example.invalid/test")
        prompts = []
        result = pipeline.answer("aspirin stomach", lambda prompt, system=None: prompts.append((prompt, system)) or "The test note says aspirin can irritate the stomach [1].", retriever=lambda q: pipeline.retrieve(q, embedder=self.embedder, threshold=0.01))
        self.assertIn("You are the Medical RAG Assistant", prompts[0][1])
        self.assertIn("aspirin can irritate", prompts[0][0])
        self.assertIn("Synthetic test note", result["sources"][0]["title"])
        self.assertEqual(result["sources"][0]["page"], "1")
        self.assertIn("[1]", result["answer"])

    def test_unrelated_question_refuses_without_calling_llm(self):
        with patch.object(pipeline, "_embed", self.embedder):
            pipeline.ingest_file(self.source, title="Synthetic test note", authority="Synthetic fixture", source_url="https://example.invalid/test")
        result = pipeline.answer("quantum galaxies telescope", lambda *args, **kwargs: self.fail("LLM must not be called"), retriever=lambda q: [])
        self.assertEqual(result["sources"], [])
        self.assertIn("does not contain enough", result["answer"])

    def test_low_confidence_lexical_match_refuses_without_calling_llm(self):
        weak_match = {"score": 0.273, "document_id": "doc", "text": "Capitalized guidance.", "metadata": {"page_number": "10"}}
        result = pipeline.answer("What is the capital of Mars?", lambda *args, **kwargs: self.fail("LLM must not be called"), retriever=lambda _q: [weak_match])
        self.assertIn("does not contain enough", result["answer"])
        self.assertEqual(result["sources"], [])

    def test_emergency_question_is_directed_to_immediate_help(self):
        result = pipeline.answer("I have severe chest pain and difficulty breathing", lambda *_args, **_kwargs: self.fail("LLM must not be called"), retriever=lambda q: self.fail("retrieval must not delay emergency guidance"))
        self.assertIn("immediate professional medical assistance", result["answer"])
        self.assertFalse(result["sources"])

    def test_focus_keeps_exception_list_but_drops_neighboring_guidance(self):
        excerpt = "Arabic leaflet is not required for the following products:\no Intravenous Infusions\no Contrast media\nIt is recommended to submit before deadlines."
        focused = pipeline._focused_excerpt(excerpt)
        self.assertIn("Contrast media", focused)
        self.assertNotIn("recommended", focused)

    def test_incomplete_generated_list_is_completed_from_retrieved_excerpt(self):
        text = "Arabic leaflet is not required for the following products:\no Intravenous Infusions\no Contrast media"
        match = {"document_id": "doc", "text": text, "metadata": {"document_title": "Official guideline", "issuing_authority": "EDA", "page_number": "5", "source_url": "https://eda.example/", "publication_date": "2023"}, "score": 1}
        result = pipeline.answer("List all product categories", lambda *args, **kwargs: "Intravenous Infusions", retriever=lambda _q: [match])
        self.assertIn("Contrast media", result["answer"])
        self.assertIn("[1]", result["answer"])


if __name__ == "__main__":
    unittest.main()
