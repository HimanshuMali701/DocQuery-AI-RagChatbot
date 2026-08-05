import unittest
import uuid
import io
from datetime import datetime
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from app.main import app
from app.database.postgres_db import database
from app.api.deps import get_document_service

class TestDocumentsAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

        # Create a test user
        cls.user_email = f"doc_tester_{uuid.uuid4().hex[:6]}@example.com"
        signup_resp = cls.client.post(
            "/api/auth/signup",
            json={"name": "Doc Tester", "email": cls.user_email, "password": "password123"}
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
        cls.other_email = f"other_doc_{uuid.uuid4().hex[:6]}@example.com"
        signup_resp_other = cls.client.post(
            "/api/auth/signup",
            json={"name": "Other Doc User", "email": cls.other_email, "password": "password123"}
        )
        assert signup_resp_other.status_code == 201
        login_resp_other = cls.client.post(
            "/api/auth/login",
            json={"email": cls.other_email, "password": "password123"}
        )
        assert login_resp_other.status_code == 200
        cls.other_user_id = login_resp_other.json()["user_id"]

    def tearDown(self):
        # Clear FastAPI dependency overrides
        app.dependency_overrides.clear()

    def test_1_upload_pdf(self):
        mock_service = MagicMock()
        mock_service.upload_and_process_documents.return_value = [
            {"id": 1, "original_filename": "test.pdf"}
        ]
        app.dependency_overrides[get_document_service] = lambda: mock_service

        pdf_file = ("test.pdf", io.BytesIO(b"%PDF-1.4 mock pdf content"), "application/pdf")
        response = self.client.post(
            "/api/documents/upload",
            data={"conversation_id": self.conversation_id},
            files={"files": pdf_file},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["uploaded_files"], ["test.pdf"])
        self.assertEqual(data["knowledge_base_status"], "Ready")
        self.assertEqual(data["document_count"], 1)

    def test_2_multiple_pdf_upload(self):
        mock_service = MagicMock()
        mock_service.upload_and_process_documents.return_value = [
            {"id": 2, "original_filename": "doc1.pdf"},
            {"id": 3, "original_filename": "doc2.pdf"}
        ]
        app.dependency_overrides[get_document_service] = lambda: mock_service

        file1 = ("doc1.pdf", io.BytesIO(b"%PDF-1.4 first pdf"), "application/pdf")
        file2 = ("doc2.pdf", io.BytesIO(b"%PDF-1.4 second pdf"), "application/pdf")
        response = self.client.post(
            "/api/documents/upload",
            data={"conversation_id": self.conversation_id},
            files=[("files", file1), ("files", file2)],
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["uploaded_files"], ["doc1.pdf", "doc2.pdf"])
        self.assertEqual(data["document_count"], 2)

    def test_3_unauthorized_upload(self):
        file_obj = ("unauth.pdf", io.BytesIO(b"%PDF-1.4 content"), "application/pdf")
        response = self.client.post(
            "/api/documents/upload",
            data={"conversation_id": self.conversation_id},
            files={"files": file_obj},
            headers={"X-User-Id": str(self.other_user_id)}
        )
        self.assertEqual(response.status_code, 403)
        self.assertIn("does not own conversation", response.json()["detail"])

    def test_4_invalid_file(self):
        text_file = ("invalid.txt", io.BytesIO(b"simple text content"), "text/plain")
        response = self.client.post(
            "/api/documents/upload",
            data={"conversation_id": self.conversation_id},
            files={"files": text_file},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Invalid file type", response.json()["detail"])

    def test_5_missing_conversation(self):
        file_obj = ("test.pdf", io.BytesIO(b"%PDF-1.4 content"), "application/pdf")
        response = self.client.post(
            "/api/documents/upload",
            data={"conversation_id": 999999},
            files={"files": file_obj},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 404)
        self.assertIn("Conversation not found", response.json()["detail"])

    def test_6_list_documents(self):
        mock_service = MagicMock()
        mock_service.get_documents.return_value = [
            {
                "id": 10,
                "original_filename": "sample.pdf",
                "created_at": datetime(2026, 7, 30, 10, 0, 0),
                "file_path": "non_existent_file.pdf"
            }
        ]
        app.dependency_overrides[get_document_service] = lambda: mock_service

        response = self.client.get(
            f"/api/documents/{self.conversation_id}",
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["filename"], "sample.pdf")
        self.assertEqual(data[0]["size"], 0)
        self.assertEqual(data[0]["status"], "Ready")

    @patch("app.api.endpoints.documents.os.path.exists")
    @patch("app.api.endpoints.documents.os.remove")
    @patch("app.rag.backend.load_documents")
    @patch("app.rag.backend.chunk_documents")
    @patch("app.rag.backend.build_vector_store")
    @patch("app.rag.backend.save_vector_store")
    def test_7_delete_document(self, mock_save, mock_build, mock_chunk, mock_load, mock_remove, mock_exists):
        mock_exists.return_value = True
        mock_doc = {
            "id": 100,
            "conversation_id": self.conversation_id,
            "file_path": "dummy.pdf"
        }

        # Mock database calls
        with patch.object(database, "get_documents_by_user", return_value=[mock_doc]), \
             patch.object(database, "delete_document", return_value=None), \
             patch.object(database, "get_documents_by_conversation", return_value=[mock_doc]):
            
            # Delete request
            response = self.client.delete(
                "/api/documents/100",
                headers={"X-User-Id": str(self.user_id)}
            )
            self.assertEqual(response.status_code, 200)
            self.assertIn("deleted and knowledge base updated", response.json()["message"])

    @patch("app.rag.backend.load_documents")
    @patch("app.rag.backend.chunk_documents")
    @patch("app.rag.backend.build_vector_store")
    @patch("app.rag.backend.save_vector_store")
    @patch("app.services.chat_service.get_embedding_model")
    def test_8_reindex_knowledge_base(self, mock_emb, mock_save, mock_build, mock_chunk, mock_load):
        mock_doc = {
            "id": 10,
            "conversation_id": self.conversation_id,
            "file_path": "dummy.pdf"
        }
        mock_chunk.return_value = ["chunk1", "chunk2"]

        with patch.object(database, "get_documents_by_conversation", return_value=[mock_doc]):
            response = self.client.post(
                f"/api/documents/reindex/{self.conversation_id}",
                headers={"X-User-Id": str(self.user_id)}
            )
            self.assertEqual(response.status_code, 200)
            data = response.json()
            self.assertEqual(data["chunk_count"], 2)
            self.assertEqual(data["embedding_model"], "BAAI/bge-base-en-v1.5")
            self.assertGreaterEqual(data["processing_time"], 0.0)

if __name__ == "__main__":
    unittest.main()
