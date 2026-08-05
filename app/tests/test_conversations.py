import unittest
import uuid
from fastapi.testclient import TestClient
from app.main import app

class TestConversationsAPI(unittest.TestCase):
    @classmethod 
    def setUpClass(cls):
        cls.client = TestClient(app)

        # Create a test user for the tests
        cls.user_email = f"conv_user_{uuid.uuid4().hex[:6]}@example.com"
        cls.user_password = "password123"
        signup_resp = cls.client.post(
            "/api/auth/signup",
            json={
                "name": "Conversation Tester",
                "email": cls.user_email,
                "password": cls.user_password
            }
        )
        assert signup_resp.status_code == 201

        # Login to get user id
        login_resp = cls.client.post(
            "/api/auth/login",
            json={
                "email": cls.user_email,
                "password": cls.user_password
            }
        )
        assert login_resp.status_code == 200
        cls.user_id = login_resp.json()["user_id"]

        # Create another test user for unauthorized checks
        cls.other_email = f"other_{uuid.uuid4().hex[:6]}@example.com"
        signup_resp_other = cls.client.post(
            "/api/auth/signup",
            json={
                "name": "Other User",
                "email": cls.other_email,
                "password": "password123"
            }
        )
        assert signup_resp_other.status_code == 201
        login_resp_other = cls.client.post(
            "/api/auth/login",
            json={
                "email": cls.other_email,
                "password": "password123"
            }
        )
        assert login_resp_other.status_code == 200
        cls.other_user_id = login_resp_other.json()["user_id"]

    def test_1_create_conversation_default_title(self):
        # Create conversation with omitted/empty title -> expect "New Chat"
        response = self.client.post(
            "/api/conversations",
            json={"user_id": self.user_id},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["title"], "New Chat")
        self.assertIn("conversation_id", data)
        self.assertIn("created_at", data)

    def test_2_create_conversation_custom_title(self):
        # Create conversation with custom title
        response = self.client.post(
            "/api/conversations",
            json={"user_id": self.user_id, "title": "My Custom Chat"},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["title"], "My Custom Chat")

    def test_3_load_conversations(self):
        # Load user's conversations
        response = self.client.get(
            f"/api/conversations/{self.user_id}",
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIsInstance(data, list)
        self.assertGreaterEqual(len(data), 2)
        # Check keys
        self.assertIn("conversation_id", data[0])
        self.assertIn("title", data[0])
        self.assertIn("created_at", data[0])

    def test_4_rename_conversation(self):
        # Create a conversation
        create_resp = self.client.post(
            "/api/conversations",
            json={"user_id": self.user_id, "title": "Before Rename"},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(create_resp.status_code, 201)
        conv_id = create_resp.json()["conversation_id"]

        # Rename
        rename_resp = self.client.put(
            f"/api/conversations/{conv_id}",
            json={"title": "After Rename"},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(rename_resp.status_code, 200)
        data = rename_resp.json()
        self.assertEqual(data["title"], "After Rename")
        self.assertEqual(data["conversation_id"], conv_id)

    def test_5_delete_conversation(self):
        # Create a conversation
        create_resp = self.client.post(
            "/api/conversations",
            json={"user_id": self.user_id, "title": "To Be Deleted"},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(create_resp.status_code, 201)
        conv_id = create_resp.json()["conversation_id"]

        # Delete
        delete_resp = self.client.delete(
            f"/api/conversations/{conv_id}",
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(delete_resp.status_code, 200)
        self.assertIn("deleted successfully", delete_resp.json()["message"])

        # Try to access deleted conversation (should yield 404)
        history_resp = self.client.get(
            f"/api/conversations/{conv_id}/history",
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(history_resp.status_code, 404)

    def test_6_unauthorized_access(self):
        # Create conversation as primary user
        create_resp = self.client.post(
            "/api/conversations",
            json={"user_id": self.user_id, "title": "Private Chat"},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(create_resp.status_code, 201)
        conv_id = create_resp.json()["conversation_id"]

        # Other user tries to load conversations of primary user (expect 403)
        load_resp = self.client.get(
            f"/api/conversations/{self.user_id}",
            headers={"X-User-Id": str(self.other_user_id)}
        )
        self.assertEqual(load_resp.status_code, 403)

        # Other user tries to rename private conversation (expect 403)
        rename_resp = self.client.put(
            f"/api/conversations/{conv_id}",
            json={"title": "Hacked Title"},
            headers={"X-User-Id": str(self.other_user_id)}
        )
        self.assertEqual(rename_resp.status_code, 403)

        # Other user tries to delete private conversation (expect 403)
        delete_resp = self.client.delete(
            f"/api/conversations/{conv_id}",
            headers={"X-User-Id": str(self.other_user_id)}
        )
        self.assertEqual(delete_resp.status_code, 403)

    def test_7_not_found(self):
        # Rename non-existent conversation (expect 404)
        rename_resp = self.client.put(
            "/api/conversations/999999",
            json={"title": "New Title"},
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(rename_resp.status_code, 404)

        # Delete non-existent conversation (expect 404)
        delete_resp = self.client.delete(
            "/api/conversations/999999",
            headers={"X-User-Id": str(self.user_id)}
        )
        self.assertEqual(delete_resp.status_code, 404)

if __name__ == "__main__":
    unittest.main()
