from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime
from importlib import metadata
import socket
from fastapi import FastAPI, HTTPException, Request, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ValidationError
import logging
import re
import yaml
import stat
import shutil
import threading
from typing import Dict, Any, Optional
import os
from pathlib import Path

from fileflow_agent.tracking.repository import TrackingRepository
from fileflow_agent.config.settings import load_jobs_config
from fileflow_agent.config.models import JobConfigFile
from fileflow_agent.api.auth import (
    create_token,
    get_current_user, require_admin, require_super_admin,
)
from fileflow_agent.services.user_service import (
    VIEWER, UserError, assignable_roles, users,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    users.bootstrap()  # users table + the one super admin
    yield


app = FastAPI(title="FileFlow Agent Monitoring API", lifespan=lifespan)
repo = TrackingRepository()
_scheduler = None
_config_lock = threading.Lock()  # one writer of the jobs config at a time

STATIC_DIR = str(Path(__file__).resolve().parent.parent / "static")
LOG_FILE = "logs/fileflow.log"
MAX_LOG_LINES = 20_000
REDACTED = "••••••••"
_SECRET_KEY_RE = re.compile(r"password|passphrase|secret|token", re.IGNORECASE)


def set_scheduler(scheduler):
    global _scheduler
    _scheduler = scheduler

def get_jobs_config():
    config_path = os.environ.get("FILEFLOW_JOBS_CONFIG", "configs/jobs.yaml")
    try:
        return load_jobs_config(config_path)
    except FileNotFoundError:
        return None
    except Exception as e:
        logging.getLogger("fileflow_agent.api").error(f"Failed to load jobs config: {e}")
        return None


@app.exception_handler(UserError)
async def user_error_handler(_request: Request, exc: UserError):
    return JSONResponse(status_code=exc.status, content={"detail": exc.message})


def _me(user: dict) -> dict:
    """The signed-in user as the dashboard sees it."""
    public = {k: v for k, v in user.items() if k != "token_version"}
    return {**public, "assignable_roles": assignable_roles(user["role"])}


# ── Auth endpoints ────────────────────────────────────────────────────────────

class LoginBody(BaseModel):
    username: str = ""
    password: str = ""


class ChangePasswordBody(BaseModel):
    current_password: str = ""
    new_password: str = ""


@app.post("/api/auth/login")
def login(body: LoginBody):
    user = users.authenticate(body.username.strip(), body.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    return {"token": create_token(user), **_me(user)}


@app.get("/api/auth/me")
def whoami(user: dict = Depends(get_current_user)):
    return _me(user)


@app.post("/api/auth/password")
def change_own_password(body: ChangePasswordBody, user: dict = Depends(get_current_user)):
    """Change your own password. Returns a fresh token: other sessions are signed out."""
    updated = users.change_own_password(user, body.current_password, body.new_password)
    return {"token": create_token(updated), **_me(updated)}


# ── User management (admin: viewers · super admin: everyone) ──────────────────

class CreateUserBody(BaseModel):
    username: str
    password: str
    role: str
    display_name: Optional[str] = None


class UpdateUserBody(BaseModel):
    role: Optional[str] = None
    display_name: Optional[str] = None


class ResetPasswordBody(BaseModel):
    new_password: str


@app.get("/api/users")
def list_users(user: dict = Depends(require_admin)):
    return {"users": users.list_users(user), "assignable_roles": assignable_roles(user["role"])}


@app.post("/api/users", status_code=201)
def create_user(body: CreateUserBody, user: dict = Depends(require_admin)):
    return users.create_user(user, body.username, body.password, body.role, body.display_name)


@app.patch("/api/users/{username}")
def update_user(username: str, body: UpdateUserBody, user: dict = Depends(require_admin)):
    return users.update_user(
        user, username,
        role=body.role,
        display_name=body.display_name,
        set_display_name="display_name" in body.model_fields_set,
    )


@app.post("/api/users/{username}/revoke")
def revoke_user(username: str, user: dict = Depends(require_admin)):
    return users.revoke(user, username)


@app.post("/api/users/{username}/restore")
def restore_user(username: str, user: dict = Depends(require_admin)):
    return users.restore(user, username)


@app.post("/api/users/{username}/password")
def reset_user_password(username: str, body: ResetPasswordBody, user: dict = Depends(require_admin)):
    return users.reset_password(user, username, body.new_password)


@app.delete("/api/users/{username}", status_code=204)
def delete_user(username: str, user: dict = Depends(require_super_admin)):
    users.delete_user(user, username)


# ── Read-only endpoints (any authenticated user) ──────────────────────────────

def _redact_connection(side: Optional[Dict[str, Any]]) -> None:
    conn = side.get("connection") if isinstance(side, dict) else None
    if isinstance(conn, dict):
        for key, value in conn.items():
            if value and _SECRET_KEY_RE.search(key):
                conn[key] = REDACTED


def _agent_version() -> str:
    try:
        return metadata.version("fileflow_agent")
    except metadata.PackageNotFoundError:
        return "dev"


@app.get("/health")
def health_check(user: dict = Depends(get_current_user)):
    return {"status": "healthy", "version": _agent_version(), "host": socket.gethostname()}

@app.get("/jobs")
def get_jobs(user: dict = Depends(get_current_user)):
    config = get_jobs_config()
    if not config:
        return {"jobs": []}
    jobs = [job.model_dump(mode="json") for job in config.jobs]
    if user["role"] == VIEWER:  # viewers can't save, so they never need the real secrets
        for job in jobs:
            _redact_connection(job.get("source"))
            _redact_connection(job.get("destination"))
    return {"jobs": jobs}

@app.get("/transfers")
def get_recent_transfers(
    page: int = 1,
    page_size: int = 20,
    job_id: str = None,
    file_name: str = None,
    status: str = None,
    date_from: str = None,
    date_to: str = None,
    source_type: str = None,
    dest_type: str = None,
    user: dict = Depends(get_current_user),
):
    page = max(1, page)
    page_size = min(max(1, page_size), 200)
    offset = (page - 1) * page_size
    return repo.get_recent_transfers(
        limit=page_size,
        offset=offset,
        job_id=job_id,
        file_name=file_name,
        status=status,
        date_from=date_from,
        date_to=date_to,
        source_type=source_type,
        dest_type=dest_type,
    )

@app.get("/stats/summary")
def get_stats_summary(user: dict = Depends(get_current_user)):
    stats = repo.get_stats()
    return stats

@app.get("/stats/jobs")
def get_job_stats(user: dict = Depends(get_current_user)):
    return {"jobs": repo.get_job_stats()}

@app.get("/logs/recent")
def get_recent_logs(lines: int = 100, user: dict = Depends(get_current_user)):
    lines = min(max(1, lines), MAX_LOG_LINES)
    # Log lines carry the agent host's local time; the dashboard needs "now" in that clock
    # to filter by "last N minutes" when the browser is in another timezone.
    server_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    if not os.path.exists(LOG_FILE):
        return {"logs": [], "server_time": server_time}
    try:
        with open(LOG_FILE, "r", encoding="utf-8", errors="replace") as f:
            return {"logs": list(deque(f, maxlen=lines)), "server_time": server_time}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/scripts/{job_id}")
def get_script(job_id: str, user: dict = Depends(get_current_user)):
    """Return the inline bash script content for a job (if any)."""
    script_path = Path("configs/scripts") / f"{job_id}.sh"
    if not script_path.exists():
        return {"content": "", "path": ""}
    try:
        return {"content": script_path.read_text(), "path": str(script_path.resolve())}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read script: {e}")


# ── Admin-only endpoints ──────────────────────────────────────────────────────

@app.get("/api/config")
def get_config_raw(user: dict = Depends(require_admin)):
    """Raw YAML, connection secrets included, so admins only."""
    config_path = os.environ.get("FILEFLOW_JOBS_CONFIG", "configs/jobs.yaml")
    if not os.path.exists(config_path):
        raise HTTPException(status_code=404, detail="Config file not found")
    with open(config_path, "r") as f:
        return {"content": f.read()}

def _config_path() -> str:
    return os.environ.get("FILEFLOW_JOBS_CONFIG", "configs/jobs.yaml")


def _validation_text(e: Exception) -> str:
    if isinstance(e, ValidationError):
        return "; ".join(
            f"{'.'.join(str(p) for p in err['loc']) or 'config'}: {err['msg']}" for err in e.errors()
        )
    return str(e)


def _reload_scheduler(config_path: str) -> None:
    if _scheduler:
        new_config = load_jobs_config(config_path)
        _scheduler.clear_jobs()
        _scheduler.load_jobs_from_config(new_config)


def _apply_config(config_path: str, content: str, parsed: Any) -> int:
    """Validate, back up to <config>.bak, write, then hot-reload the scheduler.
    The file is restored from the backup if the write or the reload fails.
    Callers hold _config_lock. Returns the number of jobs."""
    jobs_list = parsed.get("jobs") if isinstance(parsed, dict) else None
    if not jobs_list or not isinstance(jobs_list, list):
        raise HTTPException(
            status_code=400,
            detail="Configuration must contain at least one job under the 'jobs' key. Save aborted to protect existing config."
        )
    try:
        JobConfigFile.model_validate(parsed)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid configuration: {_validation_text(e)}")

    backup_path = config_path + ".bak"
    try:
        if os.path.exists(config_path):
            shutil.copy2(config_path, backup_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create backup before save: {str(e)}")

    def restore() -> None:
        try:
            if os.path.exists(backup_path):
                shutil.copy2(backup_path, config_path)
                _reload_scheduler(config_path)
        except Exception:
            logging.getLogger("fileflow_agent.api").exception("Could not restore the previous config")

    try:
        with open(config_path, "w", encoding="utf-8") as f:
            f.write(content)
    except Exception as e:
        restore()
        raise HTTPException(status_code=500, detail=f"Failed to write config file: {str(e)}")

    try:
        _reload_scheduler(config_path)
    except Exception as e:
        restore()
        raise HTTPException(
            status_code=400,
            detail=f"Config saved but failed scheduler validation — reverted to previous config: {_validation_text(e)}"
        )
    return len(jobs_list)


@app.post("/api/config")
async def save_config_raw(request: Request, user: dict = Depends(require_admin)):
    data = await request.json()
    content = data.get("content")
    if not content or not content.strip():
        raise HTTPException(status_code=400, detail="Missing or empty 'content'")
    try:
        parsed = yaml.safe_load(content)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid YAML syntax: {str(e)}")

    with _config_lock:
        n = _apply_config(_config_path(), content, parsed)

    logging.getLogger("fileflow_agent.api").info(f"Config saved by '{user['username']}': {n} job(s)")
    return {"status": "success", "message": f"Configuration saved ({n} job(s)) and applied successfully"}


def _yaml_with_enabled(text: str, idx: int, enabled: bool, expected: Any) -> str:
    """Set jobs[idx].enabled by editing that one value in place, so comments and
    layout survive. Falls back to a full re-dump if the in-place edit doesn't
    parse to exactly `expected`."""
    value = "true" if enabled else "false"
    try:
        root = yaml.compose(text)
        jobs_node = next(
            v for k, v in root.value if isinstance(k, yaml.ScalarNode) and k.value == "jobs"
        )
        job = jobs_node.value[idx]
        existing = next(
            (v for k, v in job.value if isinstance(k, yaml.ScalarNode) and k.value == "enabled"),
            None,
        )
        if existing is not None:
            if not isinstance(existing, yaml.ScalarNode):
                raise ValueError("enabled is not a plain value")
            new = text[:existing.start_mark.index] + value + text[existing.end_mark.index:]
        else:
            if job.flow_style:
                raise ValueError("flow-style job")
            first_key, first_val = job.value[0]
            if not isinstance(first_val, yaml.ScalarNode):
                raise ValueError("first key is not a plain value")
            eol = text.find("\n", first_val.end_mark.index)
            eol = len(text) if eol == -1 else eol
            new = text[:eol] + "\n" + " " * first_key.start_mark.column + f"enabled: {value}" + text[eol:]
        if yaml.safe_load(new) == expected:
            return new
    except Exception:
        pass
    logging.getLogger("fileflow_agent.api").warning(
        "Couldn't edit 'enabled' in place; rewriting the config file (YAML comments are not kept)"
    )
    return yaml.safe_dump(expected, sort_keys=False, allow_unicode=True, default_flow_style=False)


def _set_job_enabled(job_id: str, enabled: bool, user: dict) -> Dict[str, Any]:
    config_path = _config_path()
    verb = "resumed" if enabled else "paused"
    with _config_lock:
        try:
            with open(config_path, "r", encoding="utf-8") as f:
                text = f.read()
        except FileNotFoundError:
            raise HTTPException(status_code=404, detail="Config file not found")
        try:
            parsed = yaml.safe_load(text)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"The saved config isn't valid YAML: {e}")
        jobs_list = parsed.get("jobs") if isinstance(parsed, dict) else None
        idx = next(
            (n for n, j in enumerate(jobs_list or []) if isinstance(j, dict) and str(j.get("job_id")) == job_id),
            None,
        )
        if idx is None:
            raise HTTPException(status_code=404, detail=f"Job '{job_id}' isn't in the saved configuration.")
        if bool(jobs_list[idx].get("enabled", True)) == enabled:
            return {"status": "unchanged", "job_id": job_id, "enabled": enabled,
                    "message": f"{job_id} is already {'enabled' if enabled else 'paused'}"}
        jobs_list[idx]["enabled"] = enabled
        _apply_config(config_path, _yaml_with_enabled(text, idx, enabled, parsed), parsed)

    logging.getLogger("fileflow_agent.api").info(f"Job {job_id} {verb} by '{user['username']}'")
    return {"status": verb, "job_id": job_id, "enabled": enabled, "message": f"{job_id} {verb}"}


@app.post("/api/jobs/{job_id}/pause")
def pause_job(job_id: str, user: dict = Depends(require_admin)):
    """Stop a job's schedule: sets enabled: false in the config file and reloads.
    A run already in progress finishes."""
    return _set_job_enabled(job_id, False, user)


@app.post("/api/jobs/{job_id}/resume")
def resume_job(job_id: str, user: dict = Depends(require_admin)):
    """Put a job back on its schedule: sets enabled: true in the config file and reloads."""
    return _set_job_enabled(job_id, True, user)


@app.post("/api/jobs/{job_id}/run")
def run_job_now(job_id: str, user: dict = Depends(require_admin)):
    """Run a scheduled (enabled, saved) job now; its cron schedule carries on afterwards."""
    if _scheduler is None:
        raise HTTPException(status_code=503, detail="The scheduler isn't running in this process.")
    if not _scheduler.run_now(job_id):
        raise HTTPException(
            status_code=404,
            detail=f"Job '{job_id}' isn't scheduled. Only enabled, saved jobs can run now.",
        )
    logging.getLogger("fileflow_agent.api").info(f"Job {job_id} run now, requested by '{user['username']}'")
    return {"status": "queued", "job_id": job_id}


@app.post("/api/scripts/{job_id}")
async def save_script(job_id: str, request: Request, user: dict = Depends(require_admin)):
    """Save pasted bash script content for a job. Returns the absolute path."""
    data = await request.json()
    content = data.get("content", "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="Script content is empty")

    scripts_dir = Path("configs/scripts")
    scripts_dir.mkdir(parents=True, exist_ok=True)

    script_path = scripts_dir / f"{job_id}.sh"
    try:
        script_path.write_text(content)
        current = script_path.stat().st_mode
        script_path.chmod(current | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save script: {e}")

    return {"status": "saved", "path": str(script_path.resolve())}


# ── Static / Dashboard (public) ───────────────────────────────────────────────

@app.get("/")
def serve_dashboard():
    return FileResponse(os.path.join(STATIC_DIR, "index.html"))

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
