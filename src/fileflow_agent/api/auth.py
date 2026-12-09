"""
HMAC-signed bearer tokens backed by the users table — no extra dependencies.

Token format:  base64(username:token_version:issued_at) . hex_hmac_sha256_signature

Every request re-reads the user, so revoking access, changing a role or resetting
a password applies on that user's very next request.

Roles (see services/user_service.py):
  super_admin — full access, manages admins and viewers
  admin       — edits jobs, manages viewers
  viewer      — read-only

Signing key: AUTH_SECRET_KEY if set, else a random key generated once and kept
in .auth_secret next to the SQLite database (so sessions survive restarts).
"""
import base64
import hashlib
import hmac
import os
import secrets
import threading
import time
from pathlib import Path
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from fileflow_agent.config.settings import load_settings
from fileflow_agent.logging.logger import get_logger
from fileflow_agent.services.user_service import ADMIN, SUPER_ADMIN, users

logger = get_logger("fileflow_agent.api.auth")

TOKEN_TTL = load_settings().auth_token_ttl_hours * 3600  # seconds; AUTH_TOKEN_TTL_HOURS in env or .env
_PLACEHOLDER_KEY_PREFIX = "change-me"   # .env.example ships a placeholder; never sign with a published key

_secret_lock = threading.Lock()
_secret_key: Optional[bytes] = None


def _secret() -> bytes:
    global _secret_key
    if _secret_key is not None:
        return _secret_key
    with _secret_lock:
        if _secret_key is not None:
            return _secret_key
        settings = load_settings()
        env_key = settings.auth_secret_key.strip()
        if env_key.lower().startswith(_PLACEHOLDER_KEY_PREFIX):
            logger.warning("AUTH_SECRET_KEY is still the .env.example placeholder: ignoring it and using a generated key")
            env_key = ""
        if env_key:
            _secret_key = env_key.encode()
            return _secret_key
        path = Path(settings.sqlite_db_path).parent / ".auth_secret"
        try:
            if path.exists():
                _secret_key = path.read_text().strip().encode() or None
            if not _secret_key:
                path.parent.mkdir(parents=True, exist_ok=True)
                key = secrets.token_hex(32)
                fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
                with os.fdopen(fd, "w") as f:
                    f.write(key)
                _secret_key = key.encode()
                logger.info(f"Generated a token signing key at {path} (set AUTH_SECRET_KEY to use your own)")
        except OSError as e:
            # Still secure, but sessions end when the agent restarts
            _secret_key = secrets.token_hex(32).encode()
            logger.warning(f"Could not persist the token signing key at {path}: {e}")
        return _secret_key


# ── Token creation & verification ─────────────────────────────────────────────

def _sign(payload_b64: str) -> str:
    return hmac.new(_secret(), payload_b64.encode(), hashlib.sha256).hexdigest()


def create_token(user: dict) -> str:
    """user needs 'username' and 'token_version' (as users.authenticate returns it)."""
    payload = f"{user['username']}:{int(user['token_version'])}:{int(time.time())}"
    payload_b64 = base64.urlsafe_b64encode(payload.encode()).decode()
    return f"{payload_b64}.{_sign(payload_b64)}"


def verify_token(token: str) -> Optional[dict]:
    """The current user for a valid, unexpired token of an active account, else None."""
    try:
        payload_b64, sig = token.rsplit(".", 1)
        if not hmac.compare_digest(sig, _sign(payload_b64)):
            return None
        payload = base64.urlsafe_b64decode(payload_b64.encode()).decode()
        username, token_version, issued_at = payload.rsplit(":", 2)
        if int(time.time()) - int(issued_at) > TOKEN_TTL:
            return None
        return users.session_user(username, int(token_version))
    except Exception:
        return None


# ── FastAPI dependencies ───────────────────────────────────────────────────────

_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> dict:
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = verify_token(credentials.credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or access revoked",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_admin(user: dict = Depends(get_current_user)) -> dict:
    """Admins and the super admin."""
    if user.get("role") not in (ADMIN, SUPER_ADMIN):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return user


def require_super_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != SUPER_ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Super admin access required")
    return user
