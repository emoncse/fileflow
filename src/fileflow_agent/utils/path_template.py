"""Date placeholders in configured paths, e.g. "%Y-%m-%d/export-%Y-%m-%d/" -> "2026-11-24/export-2026-11-24/".

Any strftime directive works (%Y %m %d %H %M %j ...); write %% for a literal '%'.
Paths are rendered once per run, at its start, in the job's path_timezone.
"""
from datetime import datetime, timezone
from typing import Optional
from zoneinfo import ZoneInfo


def render_path(template: Optional[str], tz: str, now: Optional[datetime] = None) -> Optional[str]:
    if not template or "%" not in template:
        return template
    now = (now or datetime.now(timezone.utc)).astimezone(ZoneInfo(tz))
    return now.strftime(template)
