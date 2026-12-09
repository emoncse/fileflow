"""User management rules: one protected super admin, admins manage viewers, revoke is immediate.

Run:  python test_users.py      (or pytest test_users.py)
Uses a throwaway SQLite database; never touches data/tracking.db.
"""
import os
import sqlite3
import sys
import tempfile

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "src")))

_tmp = tempfile.mkdtemp(prefix="fileflow_users_")
os.environ["SQLITE_DB_PATH"] = os.path.join(_tmp, "users_test.db")
os.environ["ADMIN_USERNAME"] = "root"
os.environ["ADMIN_PASSWORD"] = "root-pass-123"
os.environ.pop("ADMIN_RESET_PASSWORD", None)
os.environ.pop("VIEWER_PASSWORD", None)
os.environ.pop("AUTH_SECRET_KEY", None)

from fileflow_agent.api.auth import create_token, verify_token  # noqa: E402
from fileflow_agent.services.user_service import (  # noqa: E402
    ADMIN, SUPER_ADMIN, VIEWER, UserError, users,
)


def expect_error(fn, status):
    try:
        fn()
    except UserError as e:
        assert e.status == status, f"expected {status}, got {e.status}: {e.message}"
        return e
    raise AssertionError(f"expected UserError {status}")


def test_bootstrap_creates_one_super_admin():
    users.bootstrap()
    users.bootstrap()  # idempotent
    root = users.authenticate("root", "root-pass-123")
    assert root and root["role"] == SUPER_ADMIN
    assert users.authenticate("root", "wrong") is None
    assert users.authenticate("nobody", "whatever") is None

    conn = sqlite3.connect(os.environ["SQLITE_DB_PATH"])
    try:
        conn.execute(
            "INSERT INTO users (username, password_hash, role, created_at) VALUES ('x2', 'h', 'super_admin', 'now')"
        )
        raise AssertionError("database accepted a second super admin")
    except sqlite3.IntegrityError:
        pass
    finally:
        conn.close()


def test_who_can_create_whom():
    root = users.authenticate("root", "root-pass-123")
    users.create_user(root, "alice", "alice-pass-1", ADMIN, "Alice")
    users.create_user(root, "victor", "victor-pass-1", VIEWER)
    expect_error(lambda: users.create_user(root, "evil", "evil-pass-1", SUPER_ADMIN), 403)

    alice = users.authenticate("alice", "alice-pass-1")
    users.create_user(alice, "vera", "vera-pass-1", VIEWER)          # admin adds a viewer
    expect_error(lambda: users.create_user(alice, "adam", "adam-pass-1", ADMIN), 403)

    victor = users.authenticate("victor", "victor-pass-1")
    expect_error(lambda: users.create_user(victor, "vic2", "vic2-pass-1", VIEWER), 403)

    expect_error(lambda: users.create_user(root, "ALICE", "another-pass", VIEWER), 409)  # case-insensitive
    expect_error(lambda: users.create_user(root, "a b", "another-pass", VIEWER), 400)
    expect_error(lambda: users.create_user(root, "shorty", "123", VIEWER), 400)


def test_revoke_is_immediate_and_scoped():
    alice = users.authenticate("alice", "alice-pass-1")
    expect_error(lambda: users.revoke(alice, "root"), 403)       # super admin protected
    expect_error(lambda: users.revoke(alice, "alice"), 403)      # not yourself

    vera = users.authenticate("vera", "vera-pass-1")
    token = create_token(vera)
    assert verify_token(token)["username"] == "vera"

    users.revoke(alice, "vera")
    assert verify_token(token) is None                          # signed out at once
    expect_error(lambda: users.authenticate("vera", "vera-pass-1"), 403)

    users.restore(alice, "vera")
    assert verify_token(token) is None                          # old sessions stay dead
    assert users.authenticate("vera", "vera-pass-1")


def test_access_changes_apply_to_live_sessions():
    root = users.authenticate("root", "root-pass-123")
    alice = users.authenticate("alice", "alice-pass-1")
    expect_error(lambda: users.update_user(alice, "victor", role=ADMIN), 403)  # admins can't promote

    users.update_user(root, "victor", role=ADMIN)
    token = create_token(users.authenticate("victor", "victor-pass-1"))
    assert verify_token(token)["role"] == ADMIN
    users.update_user(root, "victor", role=VIEWER)
    assert verify_token(token)["role"] == VIEWER

    expect_error(lambda: users.update_user(root, "root", role=ADMIN), 403)
    expect_error(lambda: users.update_user(root, "victor", role=SUPER_ADMIN), 403)
    expect_error(lambda: users.revoke(root, "root"), 403)
    expect_error(lambda: users.delete_user(root, "root"), 403)


def test_delete_and_passwords():
    root = users.authenticate("root", "root-pass-123")
    alice = users.authenticate("alice", "alice-pass-1")
    expect_error(lambda: users.delete_user(alice, "vera"), 403)   # super admin only
    users.delete_user(root, "vera")
    expect_error(lambda: users.revoke(root, "vera"), 404)

    alice_token = create_token(alice)
    users.reset_password(root, "alice", "alice-new-pass")
    assert verify_token(alice_token) is None
    assert users.authenticate("alice", "alice-new-pass")
    expect_error(lambda: users.reset_password(users.authenticate("alice", "alice-new-pass"), "root", "x" * 10), 403)

    old_root_token = create_token(root)
    expect_error(lambda: users.change_own_password(root, "wrong", "root-new-pass"), 400)
    updated = users.change_own_password(root, "root-pass-123", "root-new-pass")
    assert verify_token(old_root_token) is None
    assert verify_token(create_token(updated))["username"] == "root"


def test_listing_flags_and_recovery():
    alice = users.authenticate("alice", "alice-new-pass")
    rows = {u["username"]: u for u in users.list_users(alice)}
    assert rows["alice"]["is_self"] and not rows["alice"]["can_manage"]
    assert not rows["root"]["can_manage"]
    assert rows["victor"]["can_manage"]
    assert all("password_hash" not in u for u in rows.values())

    os.environ["ADMIN_PASSWORD"] = "recovered-pass"
    os.environ["ADMIN_RESET_PASSWORD"] = "true"
    try:
        users.bootstrap()
    finally:
        os.environ.pop("ADMIN_RESET_PASSWORD")
    assert users.authenticate("root", "recovered-pass")

    token = create_token(users.authenticate("root", "recovered-pass"))
    assert verify_token(token[:-2] + ("00" if not token.endswith("00") else "11")) is None


if __name__ == "__main__":
    tests = [v for k, v in list(globals().items()) if k.startswith("test_") and callable(v)]
    for t in tests:
        t()
        print(f"ok  {t.__name__}")
    print(f"{len(tests)} passed")
