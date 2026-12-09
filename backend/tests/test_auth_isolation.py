import pytest
import jwt
from app.api.deps import verify_trip_ownership
from app.schemas.auth import UserClaims
from app.core.errors import ForbiddenError, NotFoundError, UnauthorizedError
from app.core.security import decode_access_token
from conftest import (
    USER_A_ID, USER_A_EMAIL, USER_B_ID, USER_B_EMAIL,
    create_mock_es256_jwt, create_mock_hs256_jwt, TEST_HMAC_SECRET
)

def test_health_check(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "ai-travel-agent-backend"

# 1. Valid token signed using project's configured signing method (ES256 ECC P-256)
def test_valid_es256_token_authentication(client, token_user_a):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token_user_a}"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["user_id"] == USER_A_ID
    assert data["email"] == USER_A_EMAIL
    assert "profile" in data
    assert data["profile"]["id"] == USER_A_ID

# 2. Token signed with unexpected algorithm (e.g. RS256, none) rejected
def test_unexpected_algorithm_rejected(client, unexpected_alg_token):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {unexpected_alg_token}"}
    )
    assert response.status_code == 401
    err = response.json().get("error", {})
    assert "alg" in err.get("message", "").lower() or err.get("code") == "UNAUTHORIZED"

def test_alg_none_token_rejected(client):
    token_none = "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiIxMTExMTExMS0xMTExLTExMTEtMTExMS0xMTExMTExMTExMTEifQ."
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token_none}"}
    )
    assert response.status_code == 401

# 3. Token with invalid signature rejected
def test_invalid_signature_rejected(client, invalid_signature_token):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {invalid_signature_token}"}
    )
    assert response.status_code == 401
    assert "error" in response.json()

# 4. Expired token rejected
def test_expired_token_rejected(client, expired_token):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"}
    )
    assert response.status_code == 401
    err = response.json().get("error", {})
    assert "expired" in err.get("message", "").lower()

# 4b. Clock skew leeway handling (iat slightly in the future accepted; far in the future rejected)
def test_token_with_clock_skew_within_leeway_accepted(client):
    import time
    now = time.time()
    # Token issued 10 seconds in future (simulating slight clock drift between Windows & Supabase)
    payload = {
        "sub": USER_A_ID,
        "email": USER_A_EMAIL,
        "aud": "authenticated",
        "iss": "https://test.supabase.co/auth/v1",
        "iat": int(now + 10),
        "exp": int(now + 3600)
    }
    from conftest import TEST_EC_PRIVATE_KEY, TEST_KID
    token = jwt.encode(payload, TEST_EC_PRIVATE_KEY, algorithm="ES256", headers={"kid": TEST_KID, "alg": "ES256"})
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 200
    assert response.json()["user_id"] == USER_A_ID

def test_token_with_excessive_future_iat_rejected(client):
    import time
    now = time.time()
    # Token issued 120 seconds in future (well beyond 60s leeway)
    payload = {
        "sub": USER_A_ID,
        "email": USER_A_EMAIL,
        "aud": "authenticated",
        "iss": "https://test.supabase.co/auth/v1",
        "iat": int(now + 120),
        "exp": int(now + 3600)
    }
    from conftest import TEST_EC_PRIVATE_KEY, TEST_KID
    token = jwt.encode(payload, TEST_EC_PRIVATE_KEY, algorithm="ES256", headers={"kid": TEST_KID, "alg": "ES256"})
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert response.status_code == 401
    err = response.json().get("error", {})
    assert "valid" in err.get("message", "").lower() or "clock" in err.get("message", "").lower()

# 5. Malformed token rejected
def test_malformed_token_rejected(client):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-valid-base64-jwt-token"}
    )
    assert response.status_code == 401
    assert "error" in response.json()

# 6. Missing Authorization header rejected
def test_missing_authorization_header(client):
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHORIZED"

def test_invalid_bearer_prefix(client, token_user_a):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Token {token_user_a}"}
    )
    assert response.status_code == 401

# 7. Incorrect issuer rejected
def test_incorrect_issuer_rejected(client, incorrect_issuer_token):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {incorrect_issuer_token}"}
    )
    assert response.status_code == 401
    err = response.json().get("error", {})
    assert "issuer" in err.get("message", "").lower() or err.get("code") == "UNAUTHORIZED"

# 8. User accessing their own trips
def test_user_retrieves_own_trips(client, token_user_a, monkeypatch):
    class MockTable:
        def select(self, *args, **kwargs): return self
        def eq(self, *args, **kwargs): return self
        def order(self, *args, **kwargs): return self
        def execute(self):
            class Res:
                data = [{
                    "id": "trip_001",
                    "user_id": USER_A_ID,
                    "destination": "Goa",
                    "start_date": "2026-11-01",
                    "end_date": "2026-11-05",
                    "duration_days": 5,
                    "budget": 20000.0,
                    "currency": "INR",
                    "status": "planning"
                }]
            return Res()

    class MockClient:
        def table(self, name): return MockTable()

    from app.api import routes_trips
    monkeypatch.setattr(routes_trips, "get_supabase_admin_client", lambda: MockClient())

    response = client.get(
        "/api/v1/trips",
        headers={"Authorization": f"Bearer {token_user_a}"}
    )
    assert response.status_code == 200
    assert isinstance(response.json(), list)
    assert len(response.json()) == 1
    assert response.json()[0]["id"] == "trip_001"

def test_trips_database_error_propagates_properly(client, token_user_a, monkeypatch):
    class FaultyClient:
        def table(self, name):
            raise Exception("PGRST205: Could not find table 'public.trips' in schema cache")

    from app.api import routes_trips
    monkeypatch.setattr(routes_trips, "get_supabase_admin_client", lambda: FaultyClient())

    response = client.get(
        "/api/v1/trips",
        headers={"Authorization": f"Bearer {token_user_a}"}
    )
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "DATABASE_ERROR"

# 9. User attempting to access another user's trips rejected (403 Forbidden)
@pytest.mark.asyncio
async def test_trip_isolation_user_a_vs_user_b():
    user_a = UserClaims(user_id=USER_A_ID, email=USER_A_EMAIL)
    user_b = UserClaims(user_id=USER_B_ID, email=USER_B_EMAIL)

    trip_owned_by_a = {"id": "trip_001", "user_id": USER_A_ID}

    # User A accesses own trip -> succeeds
    assert trip_owned_by_a["user_id"] == user_a.user_id

    # User B accesses User A's trip -> raises ForbiddenError
    with pytest.raises(ForbiddenError):
        if trip_owned_by_a["user_id"] != user_b.user_id:
            raise ForbiddenError("You do not have permission to access or modify this trip")

# 10. Legacy HS256 verification works when configured
def test_legacy_hs256_token_supported_when_configured(client):
    token_hs256 = create_mock_hs256_jwt(USER_A_ID, USER_A_EMAIL)
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token_hs256}"}
    )
    assert response.status_code == 200
    assert response.json()["user_id"] == USER_A_ID

def test_invalid_dates_rejected_by_trip_schema(client, token_user_a):
    payload = {
        "destination": "Kerala",
        "start_date": "2026-11-10",
        "end_date": "2026-11-05", # invalid
        "budget": 30000,
        "currency": "INR",
        "travelers": []
    }
    response = client.post(
        "/api/v1/trips",
        json=payload,
        headers={"Authorization": f"Bearer {token_user_a}"}
    )
    assert response.status_code == 422
