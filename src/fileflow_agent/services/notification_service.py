"""Job-run alerts to Slack and e-mail through the alert HTTP services.

Slack: POST {message, type, channel}      -> ALERT_SLACK_URL (default http://localhost:5005/alert)
Email: POST {message, type, subject, to}  -> ALERT_EMAIL_URL (default http://localhost:5006/alert/email)
'type' is one of info / warning / error / success.
"""
import json
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import List, Optional, Tuple

from fileflow_agent.config.models import AlertLevel, JobDefinition, ConnectorType
from fileflow_agent.config.settings import load_settings
from fileflow_agent.logging.logger import get_logger

logger = get_logger("fileflow_agent.services.notification_service")

ALERT_TIMEOUT = 10        # seconds per request
MAX_LISTED_FILES = 10     # files named per section of the message
DEFAULT_SUBJECT = "[FileFlow] {job_id}: {status}"


@dataclass
class JobRunSummary:
    """What happened in one run of a job; filled in by TransferService."""
    job: JobDefinition
    started: float = field(default_factory=time.time)
    scanned: int = 0
    matched: int = 0
    transferred: List[str] = field(default_factory=list)
    skipped: List[str] = field(default_factory=list)
    failed: List[Tuple[str, str]] = field(default_factory=list)       # (file, reason)
    warnings: List[Tuple[str, str]] = field(default_factory=list)     # (file, note) — uploaded, but…
    error: Optional[str] = None                                       # the run itself failed

    @property
    def level(self) -> AlertLevel:
        if self.error or self.failed:
            return AlertLevel.ERROR
        if self.warnings:
            return AlertLevel.WARNING
        if self.transferred:
            return AlertLevel.SUCCESS
        return AlertLevel.INFO

    def _where(self, side) -> str:
        path = side.path
        if side.type == ConnectorType.S3 and side.bucket and not path.startswith("s3://"):
            path = f"s3://{side.bucket}/{path.lstrip('/')}"
        host = (side.connection or {}).get("host")
        return f"{side.type.value} {host + ':' if host else ''}{path}"

    def message(self) -> str:
        job = self.job
        headline = {
            AlertLevel.SUCCESS: "completed",
            AlertLevel.WARNING: "completed with warnings",
            AlertLevel.ERROR: "failed" if self.error else "completed with errors",
            AlertLevel.INFO: "completed — nothing new to transfer",
        }[self.level]
        lines = [
            f"FileFlow job {job.job_id} {headline}",
            f"Source: {self._where(job.source)}",
            f"Destination: {self._where(job.destination)}",
        ]
        if self.error:
            lines.append(f"Error: {self.error}")
        else:
            lines.append(
                f"Scanned {self.scanned}, matched {self.matched}, transferred {len(self.transferred)}, "
                f"skipped {len(self.skipped)}, failed {len(self.failed)}"
            )
        lines.append(f"Duration: {time.time() - self.started:.1f}s")
        lines += _section("Failed", [f"{f} — {r}" for f, r in self.failed])
        lines += _section("Warnings", [f"{f} — {n}" for f, n in self.warnings])
        lines += _section("Transferred", self.transferred)
        return "\n".join(lines)


def _section(title: str, items: List[str]) -> List[str]:
    if not items:
        return []
    shown = [f"• {i}" for i in items[:MAX_LISTED_FILES]]
    if len(items) > MAX_LISTED_FILES:
        shown.append(f"• … and {len(items) - MAX_LISTED_FILES} more")
    return [f"{title}:"] + shown


def _post(url: str, payload: dict) -> None:
    req = urllib.request.Request(
        url, data=json.dumps(payload).encode(), method="POST",
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=ALERT_TIMEOUT) as resp:
        resp.read()


class NotificationService:

    def notify(self, summary: JobRunSummary) -> None:
        """Send the run's alert to the configured channels. Never raises — an alert problem
        must not affect the job."""
        cfg = summary.job.notifications
        if not cfg:
            return
        slack = cfg.slack if cfg.slack and cfg.slack.enabled else None
        email = cfg.email if cfg.email and cfg.email.enabled else None
        if not (slack or email):
            return
        level = summary.level
        if level not in cfg.notify_on:
            logger.debug(f"[{summary.job.job_id}] No alert: outcome '{level.value}' not in notify_on")
            return

        message = summary.message()
        settings = load_settings()
        job_id = summary.job.job_id
        if slack:
            payload = {"message": message, "type": level.value}
            if slack.channel:
                payload["channel"] = slack.channel
            self._send("Slack", slack.url or settings.alert_slack_url, payload, job_id)
        if email:
            subject = (email.subject or DEFAULT_SUBJECT)
            try:
                subject = subject.format(job_id=job_id, status=level.value)
            except (KeyError, IndexError, ValueError):
                pass  # unknown {placeholder} or stray brace: send the subject as written
            payload = {"message": message, "type": level.value, "subject": subject, "to": email.to}
            self._send("Email", email.url or settings.alert_email_url, payload, job_id)

    def _send(self, channel: str, url: str, payload: dict, job_id: str) -> None:
        try:
            _post(url, payload)
            logger.info(f"[{job_id}] {channel} alert sent ({payload['type']}) via {url}")
        except urllib.error.HTTPError as e:
            body = e.read().decode(errors="replace")[:300]
            logger.error(f"[{job_id}] {channel} alert rejected by {url}: HTTP {e.code} {body}")
        except Exception as e:
            logger.error(f"[{job_id}] {channel} alert could not be sent to {url}: {e}")
