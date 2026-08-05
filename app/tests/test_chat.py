import unittest
import uuid
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from app.main import app
from app.database.postgres_db import database

class TestChatAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

        # Create a test user
        cls.user_email = f"chat_tester_{uuid.uuid4().hex[:6]}@example.com"
        signup_resp = cls.client.post(
            "/api/auth/signup",
            json={"name": "Chat Tester", "email": cls.user_email, "password": "password123"}
        )
        assert signup_resp.status_code == 201

        # Login
        login_resp = cls.client.post(
            "/api/auth/login",
            json={"email": cls.user_email, "password": "password123"}
        )
        assert login_resp.status_code == 200
        cls.user_id = login_resp.json()["user_id"]

        # Create a conversation
        conv_resp = cls.client.post(
            "/api/conversations",
            json={"user_id": cls.user_id, "title": "New Chat"},
            headers={"X-User-Id": str(cls.user_id)}
        )
        assert conv_resp.status_code == 201
        cls.conversation_id = conv_resp.json()["conversation_id"]

        # Create another test user for unauthorized checks
        cls.other_email = f"other_chat_{uuid.uuid4().hex[:6]}@example.com"
        signup_resp_other = cls.client.post(
            "/api/auth/signup",
            json={"name": "Other Chat User", "email": cls.other_email, "password": "password123"}
        )
        assert signup_resp_other.status_code == 201
        login_resp_other = cls.client.post(
            "/api/auth/login",
            json={"email": cls.other_email, "password": "password123"}
        )
        assert login_resp_other.status_code == 200
        cls.other_user_id = login_resp_other.json()["user_id"]

    def test_1_chat_missing_kb(self):
        # Querying conversation with no documents -> expect 400 Bad Request
        response = self.client.post(
            "/api/chat",
            json={"conversation_id": self.conversation_id, "question": "What is RAG?"},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Knowledge Base missing", response.json()["detail"])

    def test_2_chat_unauthorized(self):
        # Querying someone else's conversation -> expect 403 Forbidden
        response = self.client.post(
            "/api/chat",
            json={"conversation_id": self.conversation_id, "question": "What is RAG?"},
            headers={"X-User-Id": str(self.other_user_id)}
        )
        self.assertEqual(response.status_code, 403)
        self.assertIn("does not own conversation", response.json()["detail"])

    @patch("app.api.endpoints.chat_query.load_vector_store")
    @patch("app.api.endpoints.chat_query.create_retriever")
    @patch("app.api.endpoints.chat_query.RAGPipeline")
    @patch("app.api.endpoints.chat_query.generate_chat_title")
    def test_3_chat_success(self, mock_generate_chat_title, mock_pipeline_class, mock_create_retriever, mock_load_vector_store):
        # Mock document list in DB (simulate loaded KB)
        mock_doc = {"id": 1, "original_filename": "sample.pdf", "user_id": self.user_id}
        mock_generate_chat_title.return_value = "New Chat"
        with patch.object(database, "get_documents_by_conversation", return_value=[mock_doc]):
            # Stub pipeline ask results
            mock_pipeline_inst = MagicMock()
            mock_pipeline_class.return_value = mock_pipeline_inst
            
            mock_doc_obj = MagicMock()
            mock_doc_obj.metadata = {"source": "sample.pdf", "page": 6}
            mock_pipeline_inst.ask.return_value = {
                "answer": "RAG stands for Retrieval-Augmented Generation.",
                "sources": "sample.pdf (Page: 7)",
                "retrieved_documents": [mock_doc_obj]
            }

            # POST query
            response = self.client.post(
                "/api/chat",
                json={"conversation_id": self.conversation_id, "question": "What is RAG?"},
                headers={"X-User-Id": str(self.user_id)}
            )
            self.assertEqual(response.status_code, 200)
            data = response.json()
            self.assertEqual(data["answer"], "RAG stands for Retrieval-Augmented Generation.")
            self.assertEqual(data["conversation_title"], "New Chat")
            self.assertEqual(len(data["sources"]), 1)
            self.assertEqual(data["sources"][0]["document"], "sample.pdf")
            self.assertEqual(data["sources"][0]["page"], 7)  # page + 1
            self.assertGreaterEqual(data["response_time"], 0.0)

    @patch("app.api.endpoints.chat_query.load_vector_store")
    @patch("app.api.endpoints.chat_query.create_retriever")
    @patch("app.api.endpoints.chat_query.get_llm")
    def test_4_chat_stream_success(self, mock_get_llm, mock_create_retriever, mock_load_vector_store):
        # Mock document list in DB
        mock_doc = {"id": 1, "original_filename": "sample.pdf", "user_id": self.user_id}
        with patch.object(database, "get_documents_by_conversation", return_value=[mock_doc]):
            # Stub streaming generator of LLM
            mock_llm = MagicMock()
            mock_get_llm.return_value = mock_llm
            
            chunk1 = MagicMock(content="Hello ")
            chunk2 = MagicMock(content="World!")
            mock_llm.stream.return_value = [chunk1, chunk2]

            # POST streaming request
            response = self.client.post(
                "/api/chat/stream",
                json={"conversation_id": self.conversation_id, "question": "Stream this please?"},
                headers={"X-User-Id": str(self.user_id)}
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.headers["content-type"], "text/event-stream; charset=utf-8")
            self.assertEqual(response.text, "Hello World!")

    def test_5_message_history(self):
        # Create a fresh conversation for message history testing to isolate it
        conv_resp = self.client.post(
            "/api/conversations",
            json={"user_id": self.user_id, "title": "History Chat"},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(conv_resp.status_code, 201)
        conv_id = conv_resp.json()["conversation_id"]

        # Seed mock messages in DB
        database.save_message(conv_id, "user", "Mock User Message")
        database.save_message(conv_id, "assistant", "Mock Assistant Response")

        # GET history
        response = self.client.get(
            f"/api/messages/{conv_id}",
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIsInstance(data, list)
        self.assertEqual(len(data), 2)
        self.assertEqual(data[0]["role"], "user")
        self.assertEqual(data[0]["content"], "Mock User Message")
        self.assertEqual(data[1]["role"], "assistant")
        self.assertEqual(data[1]["content"], "Mock Assistant Response")

    def test_6_clear_message_history(self):
        # Create a fresh conversation for clearing history
        conv_resp = self.client.post(
            "/api/conversations",
            json={"user_id": self.user_id, "title": "Clear History Chat"},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(conv_resp.status_code, 201)
        conv_id = conv_resp.json()["conversation_id"]

        # Seed mock messages in DB
        database.save_message(conv_id, "user", "Mock User Message")
        database.save_message(conv_id, "assistant", "Mock Assistant Response")

        # DELETE history
        response = self.client.delete(
            f"/api/messages/{conv_id}",
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("cleared successfully", response.json()["message"])

        # GET history again (should be empty list)
        history_resp = self.client.get(
            f"/api/messages/{conv_id}",
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(history_resp.status_code, 200)
        self.assertEqual(len(history_resp.json()), 0)

if __name__ == "__main__":
    unittest.main()
