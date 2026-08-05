import unittest
import uuid
from fastapi.testclient import TestClient
from app.main import app

class TestAuthAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Initialize FastAPI TestClient
        cls.client = TestClient(app)

    def test_1_signup_success(self):
        # Test successful signup
        email = f"test_user_{uuid.uuid4().hex[:6]}@example.com"
        response = self.client.post(
            "/api/auth/signup",
            json={
                "name": "FastAPI Tester",
                "email": email,
                "password": "strongpassword123"
            }
        )
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json()["success"])
        self.assertIn("successful", response.json()["message"])

    def test_2_signup_duplicate_email(self):
        # Test duplicate email signup conflict (409)
        email = f"test_dup_{uuid.uuid4().hex[:6]}@example.com"
        payload = {
            "name": "Original User",
            "email": email,
            "password": "securepassword1"
        }
        # First signup
        response1 = self.client.post("/api/auth/signup", json=payload)
        self.assertEqual(response1.status_code, 201)

        # Second signup with same email
        response2 = self.client.post("/api/auth/signup", json=payload)
        self.assertEqual(response2.status_code, 409)
        self.assertIn("already registered", response2.json()["detail"])

    def test_3_signup_password_too_short(self):
        # Test password length constraint (min 8 characters) -> 400 Bad Request
        email = f"test_short_{uuid.uuid4().hex[:6]}@example.com"
        response = self.client.post(
            "/api/auth/signup",
            json={
                "name": "Short Pwd User",
                "email": email,
                "password": "123"
            }
        )
        self.assertEqual(response.status_code, 400)

    def test_4_signup_invalid_email(self):
        # Test invalid email validation -> 400 Bad Request
        response = self.client.post(
            "/api/auth/signup",
            json={
                "name": "Invalid Email",
                "email": "not-an-email",
                "password": "password123"
            }
        )
        self.assertEqual(response.status_code, 400)

    def test_5_login_success(self):
        # Test successful login
        email = f"test_login_{uuid.uuid4().hex[:6]}@example.com"
        password = "secret_password"
        # Signup first
        signup_resp = self.client.post(
            "/api/auth/signup",
            json={
                "name": "Login User",
                "email": email,
                "password": password
            }
        )
        self.assertEqual(signup_resp.status_code, 201)

        # Login
        login_resp = self.client.post(
            "/api/auth/login",
            json={
                "email": email,
                "password": password
            }
        )
        self.assertEqual(login_resp.status_code, 200)
        data = login_resp.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["email"], email)
        self.assertEqual(data["name"], "Login User")
        self.assertIsInstance(data["user_id"], int)

    def test_6_login_wrong_password(self):
        # Test login with wrong password (401 Unauthorized)
        email = f"test_wrong_pwd_{uuid.uuid4().hex[:6]}@example.com"
        password = "secret_password"
        # Signup first
        signup_resp = self.client.post(
            "/api/auth/signup",
            json={
                "name": "Login User",
                "email": email,
                "password": password
            }
        )
        self.assertEqual(signup_resp.status_code, 201)

        # Login with incorrect password
        login_resp = self.client.post(
            "/api/auth/login",
            json={
                "email": email,
                "password": "incorrect_password"
            }
        )
        self.assertEqual(login_resp.status_code, 401)
        self.assertIn("Incorrect password", login_resp.json()["detail"])

    def test_7_login_unknown_user(self):
        # Test login with unknown user (401 Unauthorized)
        email = "unknown_user_123456@example.com"
        login_resp = self.client.post(
            "/api/auth/login",
            json={
                "email": email,
                "password": "some_password"
            }
        )
        self.assertEqual(login_resp.status_code, 401)
        self.assertIn("User not found", login_resp.json()["detail"])

if __name__ == "__main__":
    unittest.main()
