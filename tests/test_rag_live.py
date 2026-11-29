import os
import unittest

from rag.pipeline import _embed
import app as phaegis


@unittest.skipUnless(os.getenv('PHAEGIS_RUN_LIVE_TESTS') == '1', 'set PHAEGIS_RUN_LIVE_TESTS=1 for Ollama integration tests')
class LiveOllamaTests(unittest.TestCase):
    def test_real_embedding_and_source_grounded_qwen_answer(self):
        vector = _embed(['Arabic leaflet intravenous infusions'])
        self.assertEqual(len(vector[0]), 384)
        question = 'List all product categories for which the EDA guideline says an Arabic leaflet is not required.'
        response = phaegis.app.test_client().post('/api/medical-chat', json={'question': question})
        self.assertEqual(response.status_code, 200)
        result = response.json
        self.assertTrue(result['sources'])
        self.assertIn('Egyptian Drug Authority', result['sources'][0]['authority'])
        self.assertTrue(result['sources'][0]['page'])
        self.assertIn('edaegypt.gov.eg', result['sources'][0]['url'])
        self.assertTrue(result['answer'])
        generated = result['answer'].casefold()
        self.assertIn('intravenous infusions', generated)
        self.assertIn('contrast media', generated)
        self.assertNotIn('grace period', generated)


if __name__ == '__main__':
    unittest.main()
