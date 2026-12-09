"""
Dashboard user accounts: create, change access, revoke, restore, reset password.

Roles, highest first:
  super_admin  Exactly one. Full access: manages admins and viewers, deletes users.
               Can never be revoked, demoted or deleted.
  admin        Edits job configuration; adds, revokes and restores viewers.
  viewer       Read-only.

A user manages only accounts ranked below their own role, and never their own
account (except changing their own password). Revoking a user or resetting their
password bumps token_version, so every token they hold stops working at once.

The first super admin is seeded from ADMIN_USERNAME / ADMIN_PASSWORD on startup
(environment variables, else .env — see config/settings.py). Set ADMIN_RESET_PASSWORD=true
to reset the super admin's password to ADMIN_PASSWORD (recovery when it is lost);
unset it again afterwards.
"""
import base64
import hashlib
import hmac
import re
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Iterator, Optional

from fileflow_agent.config.settings import load_settings
from fileflow_agent.logging.logger import get_logger
from fileflow_agent.tracking.database import get_db_connection

logger = get_logger("fileflow_agent.services.user_service")

SUPER_ADMIN = "super_admin"
ADMIN = "admin"
VIEWER = "viewer"
ROLES = (SUPER_ADMIN, ADMIN, VIEWER)
_RANK = {VIEWER: 1, ADMIN: 2, SUPER_ADMIN: 3}
ROLE_LABELS = {SUPER_ADMIN: "super admin", ADMIN: "admin", VIEWER: "viewer"}

USERNAME_RE = re.compile(r"^[A-Za-z0-9._-]{3,32}$")
MIN_PASSWORD_LENGTH = 8
MAX_DISPLAY_NAME_LENGTH = 64
DEFAULT_ADMIN_PASSWORD = "admin123"

_PBKDF2_ITERATIONS = 310_000

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'viewer')),
    is_active INTEGER NOT NULL DEFAULT 1,
    token_version INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL,
    created_by TEXT,
    updated_at TIMESTAMP,
    last_login_at TIMESTAMP,
    revoked_at TIMESTAMP,
    revoked_by TEXT
);

-- At most one super admin, enforced by the database itself
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_one_super_admin
    ON users(role) WHERE role = 'super_admin';
"""


class UserError(Exception):
    """A request the caller can correct. `status` is the HTTP status to answer with."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


# ── Passwords ─────────────────────────────────────────────────────────────────

def _b64(raw: bytes) -> str:
    return base64.b64encode(raw).decode()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, _PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${_PBKDF2_ITERATIONS}${_b64(salt)}${_b64(digest)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, iterations, salt_b64, digest_b64 = stored.split("$")
        if algorithm != "pbkdf2_sha256":
            return False
        expected = base64.b64decode(digest_b64)
        actual = hashlib.pbkdf2_hmac(
            "sha256", password.encode(), base64.b64decode(salt_b64), int(iterations)
        )
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


# Checked when the username is unknown, so a miss takes as long as a hit
_DUMMY_HASH = hash_password(secrets.token_hex(16))


# ── Rules ─────────────────────────────────────────────────────────────────────

def can_manage(actor_role: str, target_role: str) -> bool:
    """True if actor_role ranks strictly above target_role."""
    return _RANK.get(actor_role, 0) > _RANK.get(target_role, 0)


def assignable_roles(actor_role: str) -> list[str]:
    """Roles the actor may give to another user. super_admin is never assignable."""
    return [role for role in (ADMIN, VIEWER) if can_manage(actor_role, role)]


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def _check_username(username: str) -> str:
    username = (username or "").strip()
    if not USERNAME_RE.match(username):
        raise UserError(
            "Username must be 3–32 characters: letters, numbers, dot, dash or underscore."
        )
    return username


def _check_password(password: str) -> str:
    password = password or ""
    if len(password) < MIN_PASSWORD_LENGTH:
        raise UserError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
    if len(password) > 256:
        raise UserError("Password must be at most 256 characters.")
    return password


def _check_display_name(display_name: Optional[str]) -> Optional[str]:
    name = (display_name or "").strip()
    if len(name) > MAX_DISPLAY_NAME_LENGTH:
        raise UserError(f"Display name must be at most {MAX_DISPLAY_NAME_LENGTH} characters.")
    return name or None


def public_user(row: sqlite3.Row) -> dict:
    """A user as the API returns it: never the password hash or token version."""
    return {
        "username": row["username"],
        "display_name": row["display_name"],
        "role": row["role"],
        "is_active": bool(row["is_active"]),
        "created_at": row["created_at"],
        "created_by": row["created_by"],
        "updated_at": row["updated_at"],
        "last_login_at": row["last_login_at"],
        "revoked_at": row["revoked_at"],
        "revoked_by": row["revoked_by"],
    }


# ── Service ───────────────────────────────────────────────────────────────────

class UserService:
    @contextmanager
    def _db(self) -> Iterator[sqlite3.Connection]:
        conn = get_db_connection()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    @staticmethod
    def _get(conn: sqlite3.Connection, username: str) -> Optional[sqlite3.Row]:
        return conn.execute(
            "SELECT * FROM users WHERE username = ?", ((username or "").strip(),)
        ).fetchone()

    def _require(self, conn: sqlite3.Connection, username: str) -> sqlite3.Row:
        row = self._get(conn, username)
        if row is None:
            raise UserError(f"User '{username}' not found.", 404)
        return row

    @staticmethod
    def _require_manageable(actor: dict, target: sqlite3.Row, action: str) -> None:
        """action reads as a verb phrase: 'change', 'revoke', 'reset the password of', ..."""
        if target["username"].lower() == actor["username"].lower():
            raise UserError(f"You can't {action} your own account here.", 403)
        if target["role"] == SUPER_ADMIN:
            raise UserError("The super admin account is protected.", 403)
        if not can_manage(actor["role"], target["role"]):
            raise UserError(
                f"Only the super admin can {action} {ROLE_LABELS[target['role']]} accounts.", 403
            )

    # ── Startup ──────────────────────────────────────────────────────────────

    def bootstrap(self) -> None:
        """Create the users table and make sure exactly one super admin exists."""
        with self._db() as conn:
            conn.executescript(SCHEMA)
            had_users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0
            super_admin = conn.execute(
                "SELECT * FROM users WHERE role = ?", (SUPER_ADMIN,)
            ).fetchone()

            settings = load_settings()   # environment variables, else .env
            username = settings.admin_username.strip() or "admin"
            password = settings.admin_password if settings.admin_password else DEFAULT_ADMIN_PASSWORD

            if super_admin is None:
                existing = self._get(conn, username)
                if existing is not None:
                    conn.execute(
                        "UPDATE users SET role = ?, is_active = 1, revoked_at = NULL, revoked_by = NULL, "
                        "updated_at = ? WHERE id = ?",
                        (SUPER_ADMIN, _now(), existing["id"]),
                    )
                    logger.warning(f"No super admin found; promoted existing user '{existing['username']}'")
                else:
                    conn.execute(
                        "INSERT INTO users (username, display_name, password_hash, role, created_at, created_by) "
                        "VALUES (?, ?, ?, ?, ?, ?)",
                        (username, "Super admin", hash_password(password), SUPER_ADMIN, _now(), "system"),
                    )
                    logger.info(f"Created super admin '{username}' from ADMIN_USERNAME / ADMIN_PASSWORD")
                    if password == DEFAULT_ADMIN_PASSWORD:
                        logger.warning(
                            "Super admin is using the default password: sign in and change it "
                            "(key icon, top right of the dashboard), or set ADMIN_PASSWORD before first start"
                        )
            elif settings.admin_reset_password.strip().lower() in ("1", "true", "yes"):
                conn.execute(
                    "UPDATE users SET password_hash = ?, is_active = 1, token_version = token_version + 1, "
                    "updated_at = ? WHERE id = ?",
                    (hash_password(password), _now(), super_admin["id"]),
                )
                logger.warning(
                    f"ADMIN_RESET_PASSWORD is set: reset the password of super admin "
                    f"'{super_admin['username']}' to ADMIN_PASSWORD. Unset it now."
                )

            if super_admin is not None and super_admin["username"].lower() != username.lower():
                logger.info(
                    f"Super admin is '{super_admin['username']}'; ADMIN_USERNAME='{username}' only applies "
                    f"when no super admin exists yet"
                )

            # Optional viewer account, seeded only on a fresh install and only when a password is given
            viewer_password = settings.viewer_password
            if not had_users and viewer_password:
                viewer = settings.viewer_username.strip() or "viewer"
                if self._get(conn, viewer) is None:
                    conn.execute(
                        "INSERT INTO users (username, display_name, password_hash, role, created_at, created_by) "
                        "VALUES (?, ?, ?, ?, ?, ?)",
                        (viewer, None, hash_password(viewer_password), VIEWER, _now(), "system"),
                    )
                    logger.info(f"Created viewer '{viewer}' from VIEWER_USERNAME / VIEWER_PASSWORD")

    # ── Sessions ─────────────────────────────────────────────────────────────

    def authenticate(self, username: str, password: str) -> Optional[dict]:
        """The user (with token_version) for valid credentials, else None.
        Raises UserError(403) for a revoked account, once the password has been proven."""
        with self._db() as conn:
            row = self._get(conn, username)
            if row is None:
                verify_password(password or "", _DUMMY_HASH)
                return None
            if not verify_password(password or "", row["password_hash"]):
                return None
            if not row["is_active"]:
                raise UserError(
                    "Your access has been revoked. Ask an administrator to restore it.", 403
                )
            conn.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (_now(), row["id"]))
            return {**public_user(row), "token_version": row["token_version"]}

    def session_user(self, username: str, token_version: int) -> Optional[dict]:
        """The user a token belongs to, if the account is active and the token is current."""
        with self._db() as conn:
            row = self._get(conn, username)
        if row is None or not row["is_active"] or row["token_version"] != token_version:
            return None
        return {**public_user(row), "token_version": row["token_version"]}

    # ── Management ───────────────────────────────────────────────────────────

    def list_users(self, actor: dict) -> list[dict]:
        with self._db() as conn:
            rows = conn.execute(
                "SELECT * FROM users ORDER BY "
                "CASE role WHEN 'super_admin' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, "
                "username COLLATE NOCASE"
            ).fetchall()
        me = actor["username"].lower()
        return [
            {
                **public_user(r),
                "is_self": r["username"].lower() == me,
                "can_manage": r["username"].lower() != me and can_manage(actor["role"], r["role"]),
            }
            for r in rows
        ]

    def create_user(self, actor: dict, username: str, password: str, role: str,
                    display_name: Optional[str] = None) -> dict:
        username = _check_username(username)
        password = _check_password(password)
        display_name = _check_display_name(display_name)
        if role == SUPER_ADMIN:
            raise UserError("There can be only one super admin.", 403)
        if role not in ROLES:
            raise UserError("Role must be admin or viewer.")
        if role not in assignable_roles(actor["role"]):
            raise UserError(f"Only the super admin can add {ROLE_LABELS[role]} accounts.", 403)

        with self._db() as conn:
            if self._get(conn, username) is not None:
                raise UserError(f"Username '{username}' is already taken.", 409)
            conn.execute(
                "INSERT INTO users (username, display_name, password_hash, role, created_at, created_by) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (username, display_name, hash_password(password), role, _now(), actor["username"]),
            )
            row = self._require(conn, username)
        logger.info(f"User '{username}' created by '{actor['username']}' with {ROLE_LABELS[role]} access")
        return public_user(row)

    def update_user(self, actor: dict, username: str, role: Optional[str] = None,
                    display_name: Optional[str] = None, set_display_name: bool = False) -> dict:
        with self._db() as conn:
            target = self._require(conn, username)
            self._require_manageable(actor, target, "change")
            role_changed = role is not None and role != target["role"]
            changes, params = [], []
            if role_changed:
                if role == SUPER_ADMIN:
                    raise UserError("There can be only one super admin.", 403)
                if role not in assignable_roles(actor["role"]):
                    raise UserError(
                        f"Only the super admin can give {ROLE_LABELS.get(role, role)} access.", 403
                    )
                changes.append("role = ?")
                params.append(role)
            if set_display_name:
                changes.append("display_name = ?")
                params.append(_check_display_name(display_name))
            if changes:
                conn.execute(
                    f"UPDATE users SET {', '.join(changes)}, updated_at = ? WHERE id = ?",
                    (*params, _now(), target["id"]),
                )
            row = self._require(conn, username)
        if role_changed:
            logger.info(
                f"Access of '{target['username']}' changed from {ROLE_LABELS[target['role']]} "
                f"to {ROLE_LABELS[role]} by '{actor['username']}'"
            )
        return public_user(row)

    def revoke(self, actor: dict, username: str) -> dict:
        with self._db() as conn:
            target = self._require(conn, username)
            self._require_manageable(actor, target, "revoke")
            if target["is_active"]:
                conn.execute(
                    "UPDATE users SET is_active = 0, token_version = token_version + 1, revoked_at = ?, "
                    "revoked_by = ?, updated_at = ? WHERE id = ?",
                    (_now(), actor["username"], _now(), target["id"]),
                )
                logger.warning(f"Access of '{target['username']}' revoked by '{actor['username']}'")
            row = self._require(conn, username)
        return public_user(row)

    def restore(self, actor: dict, username: str) -> dict:
        with self._db() as conn:
            target = self._require(conn, username)
            self._require_manageable(actor, target, "restore")
            if not target["is_active"]:
                conn.execute(
                    "UPDATE users SET is_active = 1, revoked_at = NULL, revoked_by = NULL, updated_at = ? "
                    "WHERE id = ?",
                    (_now(), target["id"]),
                )
                logger.info(f"Access of '{target['username']}' restored by '{actor['username']}'")
            row = self._require(conn, username)
        return public_user(row)

    def reset_password(self, actor: dict, username: str, new_password: str) -> dict:
        new_password = _check_password(new_password)
        with self._db() as conn:
            target = self._require(conn, username)
            self._require_manageable(actor, target, "reset the password of")
            conn.execute(
                "UPDATE users SET password_hash = ?, token_version = token_version + 1, updated_at = ? "
                "WHERE id = ?",
                (hash_password(new_password), _now(), target["id"]),
            )
            row = self._require(conn, username)
        logger.info(f"Password of '{target['username']}' reset by '{actor['username']}'")
        return public_user(row)

    def change_own_password(self, actor: dict, current_password: str, new_password: str) -> dict:
        """The user with their new token_version: tokens issued before this stop working."""
        new_password = _check_password(new_password)
        with self._db() as conn:
            row = self._require(conn, actor["username"])
            if not verify_password(current_password or "", row["password_hash"]):
                raise UserError("Current password is incorrect.")
            if verify_password(new_password, row["password_hash"]):
                raise UserError("New password must be different from the current one.")
            conn.execute(
                "UPDATE users SET password_hash = ?, token_version = token_version + 1, updated_at = ? "
                "WHERE id = ?",
                (hash_password(new_password), _now(), row["id"]),
            )
            row = self._require(conn, actor["username"])
        logger.info(f"User '{row['username']}' changed their password")
        return {**public_user(row), "token_version": row["token_version"]}

    def delete_user(self, actor: dict, username: str) -> None:
        if actor["role"] != SUPER_ADMIN:
            raise UserError("Only the super admin can delete users.", 403)
        with self._db() as conn:
            target = self._require(conn, username)
            self._require_manageable(actor, target, "delete")
            conn.execute("DELETE FROM users WHERE id = ?", (target["id"],))
        logger.warning(f"User '{target['username']}' deleted by '{actor['username']}'")


users = UserService()
