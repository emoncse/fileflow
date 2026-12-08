"""Creation-time filtering of source listings.

Connectors put two optional epoch-second timestamps on each listed file:
  'created'  — real creation/birth time, only where the source exposes one
  'modified' — last-modified time
Unix ctime (inode change time) is never used as a creation time.

Timestamps are absolute instants, so comparisons don't depend on any timezone;
the configured timezone is used to read naive start/end values and to log boundaries.
"""
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo

from fileflow_agent.config.models import TimeFilterConfig, TimeFilterMode, TimestampSource
from fileflow_agent.logging.logger import get_logger

logger = get_logger("fileflow_agent.utils.time_filter")

_UNIT_SECONDS = {"minutes": 60, "hours": 3600, "days": 86400}


def resolve_window(cfg: TimeFilterConfig, now: datetime) -> Tuple[Optional[datetime], Optional[datetime]]:
    """(start, end) bounds, inclusive; None means unbounded. Relative modes are computed from `now`
    so every scheduled run gets a fresh window."""
    tz = ZoneInfo(cfg.timezone)
    if cfg.mode == TimeFilterMode.RANGE:
        return cfg.aware(cfg.start, tz), cfg.aware(cfg.end, tz)
    offset = timedelta(seconds=cfg.value * _UNIT_SECONDS[cfg.unit.value])
    if cfg.mode == TimeFilterMode.LAST:
        return now - offset, now
    return None, now - offset  # BEFORE: at or before the cutoff


def pick_timestamp(file_info: Dict[str, Any], source: TimestampSource) -> Tuple[Optional[float], Optional[str]]:
    """The timestamp to compare and the attribute it came from ('created' / 'modified')."""
    created, modified = file_info.get("created"), file_info.get("modified")
    if source == TimestampSource.CREATED:
        return (created, "created") if created is not None else (None, None)
    if source == TimestampSource.MODIFIED:
        return (modified, "modified") if modified is not None else (None, None)
    if created is not None:
        return created, "created"
    if modified is not None:
        return modified, "modified"
    return None, None


def apply_time_filter(files: List[Dict[str, Any]], cfg: Optional[TimeFilterConfig], job_id: str,
                      now: Optional[datetime] = None) -> List[Dict[str, Any]]:
    """Return the files whose chosen timestamp falls inside the window. No-op when disabled."""
    if not cfg or not cfg.enabled:
        return files

    tz = ZoneInfo(cfg.timezone)
    now = (now or datetime.now(timezone.utc)).astimezone(tz)
    start, end = resolve_window(cfg, now)
    start_ts = start.timestamp() if start else None
    end_ts = end.timestamp() if end else None

    def fmt(dt: Optional[datetime]) -> str:
        return dt.astimezone(tz).strftime("%Y-%m-%d %H:%M:%S %Z") if dt else "-∞"

    if cfg.mode == TimeFilterMode.RANGE:
        describe = "custom range"
    elif cfg.mode == TimeFilterMode.LAST:
        describe = f"last {cfg.value:g} {cfg.unit.value}"
    else:
        describe = f"before {cfg.value:g} {cfg.unit.value} ago"
    logger.info(
        f"[{job_id}] Time filter: mode={cfg.mode.value} ({describe}), window {fmt(start)} → {fmt(end)}, "
        f"timestamp={cfg.timestamp.value}, timezone={cfg.timezone}"
    )

    matched, used, no_timestamp = [], Counter(), 0
    for f in files:
        ts, attr = pick_timestamp(f, cfg.timestamp)
        if ts is None:
            no_timestamp += 1
            continue
        used[attr] += 1
        if (start_ts is None or ts >= start_ts) and (end_ts is None or ts <= end_ts):
            matched.append(f)

    attrs = ", ".join(f"{k}={v}" for k, v in sorted(used.items())) or "none"
    logger.info(
        f"[{job_id}] Time filter: scanned {len(files)}, matched {len(matched)}; "
        f"timestamp attribute used: {attrs}"
    )
    if no_timestamp:
        hint = (" — this source does not expose creation time; use timestamp 'created_or_modified' or 'modified'"
                if cfg.timestamp == TimestampSource.CREATED else "")
        logger.warning(f"[{job_id}] Time filter: skipped {no_timestamp} file(s) with no usable timestamp{hint}")
    return matched
