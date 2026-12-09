import time
import threading
import httpx
import jwt
from jwt import PyJWKSet, PyJWK
from typing import Optional, Dict, Any
from app.core.config import settings
from app.core.logging import logger
from app.core.errors import UnauthorizedError
from app.database.supabase_client import get_supabase_user_client

class JWKSManager:
    """
    Thread-safe manager for fetching, caching, and rotating Supabase JWKS public keys.
    Uses httpx to reliably fetch JWKS from the Supabase auth endpoint.
    """
    def __init__(self, cache_ttl: float = 3600.0, min_refresh_interval: float = 10.0):
        self.cache_ttl = cache_ttl
        self.min_refresh_interval = min_refresh_interval
        self._cached_jwk_set: Optional[PyJWKSet] = None
        self._last_fetch_time: float = 0.0
        self._lock = threading.Lock()
        self._custom_keys: Optional[PyJWKSet] = None

    def set_custom_jwk_set(self, jwk_set: Optional[PyJWKSet]) -> None:
        """Used for unit tests to inject controlled mock keys without network calls."""
        with self._lock:
            self._custom_keys = jwk_set

    def clear_cache(self) -> None:
        with self._lock:
            self._cached_jwk_set = None
            self._last_fetch_time = 0.0
            self._custom_keys = None

    def fetch_jwk_set(self) -> Optional[PyJWKSet]:
        jwks_url = settings.jwks_url
        if not jwks_url:
            logger.warning("Supabase URL or JWKS URL is not configured.")
            return None

        try:
            with httpx.Client(timeout=10.0) as client:
                resp = client.get(jwks_url)
                if resp.status_code != 200:
                    logger.error(f"JWKS fetch returned status {resp.status_code} from {jwks_url}")
                    return None
                data = resp.json()
                return PyJWKSet.from_dict(data)
        except Exception as e:
            logger.warning(f"Network error fetching Supabase JWKS from {jwks_url}: {str(e)}")
            return None

    def get_signing_key(self, kid: Optional[str]) -> Optional[PyJWK]:
        with self._lock:
            # 1. Custom mock keys take priority (for testing)
            if self._custom_keys is not None:
                if kid:
                    try:
                        return self._custom_keys[kid]
                    except KeyError:
                        return None
                elif len(self._custom_keys.keys) == 1:
                    return self._custom_keys.keys[0]
                return None

            now = time.time()
            # 2. Fetch if cache is empty or TTL has expired
            if self._cached_jwk_set is None or (now - self._last_fetch_time > self.cache_ttl):
                new_set = self.fetch_jwk_set()
                if new_set:
                    self._cached_jwk_set = new_set
                    self._last_fetch_time = now

            # 3. Lookup key by kid in cached JWKS
            if self._cached_jwk_set:
                if kid:
                    try:
                        return self._cached_jwk_set[kid]
                    except KeyError:
                        # Key rotation: if kid not in cache and minimum refresh interval has passed, fetch fresh keys
                        if now - self._last_fetch_time > self.min_refresh_interval:
                            logger.info(f"Key id '{kid}' not found in cache. Refreshing JWKS from Supabase...")
                            refreshed = self.fetch_jwk_set()
                            if refreshed:
                                self._cached_jwk_set = refreshed
                                self._last_fetch_time = now
                                try:
                                    return self._cached_jwk_set[kid]
                                except KeyError:
                                    logger.warning(f"Key id '{kid}' not found in refreshed Supabase JWKS.")
                                    return None
                elif len(self._cached_jwk_set.keys) == 1:
                    return self._cached_jwk_set.keys[0]

            return None

jwks_manager = JWKSManager()

def verify_with_supabase_auth_api(token: str) -> Optional[Dict[str, Any]]:
    """
    Officially supported Supabase Auth API verification fallback.
    Validates token directly against Supabase Auth API (/auth/v1/user) when JWKS endpoint is unreachable.
    """
    if not settings.SUPABASE_URL or not (settings.SUPABASE_ANON_KEY or settings.SUPABASE_SERVICE_ROLE_KEY):
        return None

    try:
        client = get_supabase_user_client(token)
        if not client:
            return None
        user_resp = client.auth.get_user(token)
        user = getattr(user_resp, "user", None)
        if user and getattr(user, "id", None):
            logger.info("Successfully verified user via Supabase Auth API")
            return {
                "sub": user.id,
                "email": getattr(user, "email", None),
                "role": getattr(user, "role", "authenticated"),
                "user_metadata": getattr(user, "user_metadata", {}),
                "app_metadata": getattr(user, "app_metadata", {})
            }
    except Exception as e:
        err_str = str(e).lower()
        if "jwt" in err_str or "expired" in err_str or "invalid" in err_str or "unauthorized" in err_str:
            raise UnauthorizedError("Invalid or expired authentication token")
        logger.warning(f"Supabase Auth API verification failed: {str(e)}")
        return None
    return None

def verify_asymmetric_es256(token: str, kid: Optional[str]) -> Dict[str, Any]:
    """
    Cryptographically verifies an ES256 (ECC P-256) signed Supabase JWT.
    Validates signature using public key from Supabase JWKS, expiration, and issuer.
    """
    signing_key = jwks_manager.get_signing_key(kid)
    if not signing_key:
        # Fallback to official Supabase user verification if JWKS fetch failed
        user_claims = verify_with_supabase_auth_api(token)
        if user_claims:
            return user_claims
        raise UnauthorizedError("Unable to verify token: public signing key not found")

    options: Dict[str, Any] = {
        "verify_signature": True,
        "verify_exp": True,
        "verify_aud": bool(settings.SUPABASE_JWT_AUDIENCE),
        "require": ["exp", "sub"]
    }

    kwargs: Dict[str, Any] = {
        "algorithms": ["ES256"],
        "options": options,
        "leeway": settings.JWT_LEEWAY_SECONDS
    }
    if settings.SUPABASE_JWT_AUDIENCE:
        kwargs["audience"] = settings.SUPABASE_JWT_AUDIENCE
    if settings.expected_issuer:
        kwargs["issuer"] = settings.expected_issuer

    try:
        payload = jwt.decode(token, signing_key.key, **kwargs)
        return payload
    except jwt.InvalidIssuerError:
        logger.warning("Token issuer mismatch")
        raise UnauthorizedError("Invalid token issuer")
    except jwt.InvalidAudienceError:
        logger.warning("Token audience mismatch")
        raise UnauthorizedError("Invalid token audience")

def verify_legacy_hs256(token: str) -> Dict[str, Any]:
    """
    Verifies a legacy HS256 HMAC-signed JWT strictly using the configured legacy secret.
    Enforces a completely isolated verification path.
    """
    if not settings.ALLOW_LEGACY_HS256:
        logger.warning("Rejected HS256 token because legacy HS256 is disabled")
        raise UnauthorizedError("HS256 token algorithm is not permitted for this project")

    if not settings.SUPABASE_JWT_SECRET:
        logger.warning("Rejected HS256 token because SUPABASE_JWT_SECRET is not configured")
        raise UnauthorizedError("HS256 verification is not configured on this server")

    options: Dict[str, Any] = {
        "verify_signature": True,
        "verify_exp": True,
        "verify_aud": False,
        "require": ["exp", "sub"]
    }

    kwargs: Dict[str, Any] = {
        "algorithms": ["HS256"],
        "options": options,
        "leeway": settings.JWT_LEEWAY_SECONDS
    }
    if settings.expected_issuer:
        kwargs["issuer"] = settings.expected_issuer

    try:
        payload = jwt.decode(token, settings.SUPABASE_JWT_SECRET, **kwargs)
        return payload
    except jwt.InvalidIssuerError:
        logger.warning("Token issuer mismatch")
        raise UnauthorizedError("Invalid token issuer")

def decode_access_token(token: str) -> Dict[str, Any]:
    """
    Decodes and validates a Supabase Auth JWT access token.
    Supports ECC P-256 (ES256) via JWKS as well as legacy HS256 when explicitly configured.
    Enforces strict signature verification, expiration, and user identity extraction.
    """
    if not token or not isinstance(token, str):
        raise UnauthorizedError("Missing authorization token")

    token = token.strip()
    if not token:
        raise UnauthorizedError("Missing authorization token")

    # 1. Safely inspect unverified header to determine signing algorithm
    try:
        header = jwt.get_unverified_header(token)
    except Exception as e:
        logger.warning(f"Malformed JWT header: {str(e)}")
        raise UnauthorizedError("Invalid or malformed authentication token")

    alg = header.get("alg")
    kid = header.get("kid")

    # 2. Restrict accepted algorithms strictly
    # Never accept 'none', RS256, or arbitrary unverified algorithms
    if alg == "ES256":
        try:
            payload = verify_asymmetric_es256(token, kid)
        except jwt.ExpiredSignatureError:
            logger.info("ES256 token has expired")
            raise UnauthorizedError("Session has expired. Please log in again.")
        except jwt.ImmatureSignatureError as e:
            logger.warning(f"Immature ES256 JWT (iat clock skew > {settings.JWT_LEEWAY_SECONDS}s): {str(e)}")
            raise UnauthorizedError("Authentication token is not yet valid. Please synchronize your system clock.")
        except jwt.InvalidTokenError as e:
            logger.warning(f"Invalid ES256 JWT: {str(e)}")
            raise UnauthorizedError("Invalid or malformed authentication token")
    elif alg == "HS256":
        try:
            payload = verify_legacy_hs256(token)
        except jwt.ExpiredSignatureError:
            logger.info("HS256 token has expired")
            raise UnauthorizedError("Session has expired. Please log in again.")
        except jwt.ImmatureSignatureError as e:
            logger.warning(f"Immature HS256 JWT (iat clock skew > {settings.JWT_LEEWAY_SECONDS}s): {str(e)}")
            raise UnauthorizedError("Authentication token is not yet valid. Please synchronize your system clock.")
        except jwt.InvalidTokenError as e:
            logger.warning(f"Invalid HS256 JWT: {str(e)}")
            raise UnauthorizedError("Invalid or malformed authentication token")
    else:
        logger.warning(f"Rejected token with unauthorized algorithm: {alg}")
        raise UnauthorizedError(f"The specified alg value '{alg}' is not allowed")

    # 3. Validate user identity
    user_id = payload.get("sub")
    if not user_id:
        raise UnauthorizedError("Token does not contain a valid user identity (sub)")

    return payload
