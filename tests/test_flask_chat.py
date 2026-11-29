import unittest
from unittest.mock import patch

import app as phaegis


class MedicalChatFlaskTests(unittest.TestCase):
    def setUp(self):
        self.client = phaegis.app.test_client()

    def test_dashboard_and_status(self):
        self.assertEqual(self.client.get('/').status_code, 200)
        response = self.client.get('/api/medical-chat/status')
        self.assertEqual(response.status_code, 200)
        self.assertIn('chunks', response.json)

    def test_question_validation_and_empty_evidence_response(self):
        self.assertEqual(self.client.post('/api/medical-chat', json={'question': ''}).status_code, 400)
        expected = {'answer': 'insufficient', 'sources': [], 'disclaimer': 'medical disclaimer'}
        with patch.object(phaegis.medical_rag, 'answer', return_value=expected):
            response = self.client.post('/api/medical-chat', json={'question': 'Question?'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, expected)

    def test_unavailable_service_is_reported(self):
        with patch.object(phaegis.medical_rag, 'answer', side_effect=RuntimeError('Ollama unavailable')):
            response = self.client.post('/api/medical-chat', json={'question': 'Question?'})
        self.assertEqual(response.status_code, 503)
        self.assertIn('Ollama unavailable', response.json['error'])


if __name__ == '__main__':
    unittest.main()
