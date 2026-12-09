import pytest
import jwt
import base64
from datetime import datetime, timedelta, timezone
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from cryptography.hazmat.backends import default_backend
from jwt import PyJWKSet
from fastapi.testclient import TestClient

from app.main import app
from app.core.config import settings
from app.core.security import jwks_manager

USER_A_ID = "11111111-1111-1111-1111-111111111111"
USER_A_EMAIL = "usera@example.com"

USER_B_ID = "22222222-2222-2222-2222-222222222222"
USER_B_EMAIL = "userb@example.com"

TEST_KID = "test-ecc-p256-kid"
TEST_ISSUER = "https://test.supabase.co/auth/v1"
TEST_HMAC_SECRET = "super_secure_test_secret_for_mocking_32_chars_long!"

# Generate static EC P-256 test key pair
TEST_EC_PRIVATE_KEY = ec.generate_private_key(ec.SECP256R1(), default_backend())
_pn = TEST_EC_PRIVATE_KEY.public_key().public_numbers()

def _int_to_b64(val: int) -> str:
    b = val.to_bytes((val.bit_length() + 7) // 8, byteorder="big")
    return base64.urlsafe_b64encode(b).decode("utf-8").rstrip("=")

TEST_JWK = {
    "kty": "EC",
    "crv": "P-256",
    "x": _int_to_b64(_pn.x),
    "y": _int_to_b64(_pn.y),
    "kid": TEST_KID,
    "alg": "ES256",
    "use": "sig"
}

TEST_JWK_SET = PyJWKSet.from_dict({"keys": [TEST_JWK]})

def create_mock_es256_jwt(
    user_id: str,
    email: str,
    expired: bool = False,
    issuer: str = TEST_ISSUER,
    audience: str = "authenticated",
    kid: str = TEST_KID,
    signing_key = TEST_EC_PRIVATE_KEY
) -> str:
    now = datetime.now(timezone.utc)
    exp = now - timedelta(hours=1) if expired else now + timedelta(hours=24)
    payload = {
        "sub": user_id,
        "email": email,
        "role": "authenticated",
        "aud": audience,
        "iss": issuer,
        "exp": int(exp.timestamp())
    }
    headers = {"kid": kid, "alg": "ES256"}
    return jwt.encode(payload, signing_key, algorithm="ES256", headers=headers)

def create_mock_hs256_jwt(
    user_id: str,
    email: str,
    secret: str = TEST_HMAC_SECRET,
    expired: bool = False,
    issuer: str = TEST_ISSUER,
    audience: str = "authenticated"
) -> str:
    now = datetime.now(timezone.utc)
    exp = now - timedelta(hours=1) if expired else now + timedelta(hours=24)
    payload = {
        "sub": user_id,
        "email": email,
        "role": "authenticated",
        "aud": audience,
        "iss": issuer,
        "exp": int(exp.timestamp())
    }
    return jwt.encode(payload, secret, algorithm="HS256")

@pytest.fixture(autouse=True)
def setup_test_jwks():
    """Configures JWKS manager with test keys and test issuer for the test session."""
    orig_jwks_url = settings.SUPABASE_JWKS_URL
    orig_issuer = settings.SUPABASE_JWT_ISSUER
    orig_secret = settings.SUPABASE_JWT_SECRET
    
    settings.SUPABASE_JWT_ISSUER = TEST_ISSUER
    settings.SUPABASE_JWT_SECRET = TEST_HMAC_SECRET
    jwks_manager.set_custom_jwk_set(TEST_JWK_SET)
    
    yield
    
    settings.SUPABASE_JWKS_URL = orig_jwks_url
    settings.SUPABASE_JWT_ISSUER = orig_issuer
    settings.SUPABASE_JWT_SECRET = orig_secret
    jwks_manager.clear_cache()

@pytest.fixture
def client():
    return TestClient(app)

@pytest.fixture
def token_user_a():
    return create_mock_es256_jwt(USER_A_ID, USER_A_EMAIL)

@pytest.fixture
def token_user_b():
    return create_mock_es256_jwt(USER_B_ID, USER_B_EMAIL)

@pytest.fixture
def expired_token():
    return create_mock_es256_jwt(USER_A_ID, USER_A_EMAIL, expired=True)

@pytest.fixture
def invalid_signature_token():
    # Signed with an unmapped different EC key
    other_key = ec.generate_private_key(ec.SECP256R1(), default_backend())
    return create_mock_es256_jwt(USER_A_ID, USER_A_EMAIL, signing_key=other_key)

@pytest.fixture
def unexpected_alg_token():
    # Signed with RS256 (RSA), which should be rejected
    rsa_key = rsa.generate_private_key(public_exponent=65537, key_size=2048, backend=default_backend())
    now = datetime.now(timezone.utc)
    payload = {
        "sub": USER_A_ID,
        "email": USER_A_EMAIL,
        "aud": "authenticated",
        "iss": TEST_ISSUER,
        "exp": int((now + timedelta(hours=1)).timestamp())
    }
    return jwt.encode(payload, rsa_key, algorithm="RS256", headers={"kid": "rsa-key"})

@pytest.fixture
def incorrect_issuer_token():
    return create_mock_es256_jwt(USER_A_ID, USER_A_EMAIL, issuer="https://untrusted-issuer.com/auth/v1")
