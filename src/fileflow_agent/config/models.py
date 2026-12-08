from datetime import datetime
from enum import Enum
from typing import List, Optional, Dict, Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from pydantic import BaseModel, Field, model_validator

class ConnectorType(str, Enum):
    LOCAL = "local"
    SFTP = "sftp"
    FTP = "ftp"
    S3 = "s3"
    SCP = "scp"
    HDFS = "hdfs"

# Destinations where a post-upload script can run (over SSH, or locally)
SCRIPT_CAPABLE_DESTINATIONS = (ConnectorType.SFTP, ConnectorType.SCP, ConnectorType.LOCAL)

# Sources that can list subfolders (source.recursive)
RECURSIVE_SOURCES = (ConnectorType.S3,)

class VerificationMethod(str, Enum):
    EXISTS = "file_exists"
    SIZE = "size_match"
    CHECKSUM = "checksum_match"

class PostTransferAction(str, Enum):
    """What to do with the source file once it has been sent and verified."""
    NONE = "none"
    MOVE = "move"
    DELETE = "delete"

class TimeFilterMode(str, Enum):
    LAST = "last"      # created within the last <value> <unit>
    BEFORE = "before"  # created at or before <value> <unit> ago
    RANGE = "range"    # created between start and end

class TimeUnit(str, Enum):
    MINUTES = "minutes"
    HOURS = "hours"
    DAYS = "days"

class TimestampSource(str, Enum):
    """Which file timestamp the time filter compares. Unix ctime (metadata change) is never used."""
    CREATED = "created"                          # creation/birth time only; files without one are skipped
    CREATED_OR_MODIFIED = "created_or_modified"  # creation time, else last-modified time
    MODIFIED = "modified"                        # last-modified time only

class TimeFilterConfig(BaseModel):
    enabled: bool = False
    mode: TimeFilterMode = TimeFilterMode.LAST
    value: Optional[float] = Field(default=None, gt=0)
    unit: TimeUnit = TimeUnit.MINUTES
    start: Optional[datetime] = None  # naive values are read in `timezone`
    end: Optional[datetime] = None
    timezone: str = "UTC"             # IANA name, e.g. Asia/Dhaka
    timestamp: TimestampSource = TimestampSource.CREATED_OR_MODIFIED

    @model_validator(mode="after")
    def _check(self):
        try:
            tz = ZoneInfo(self.timezone)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError(f"time_filter.timezone {self.timezone!r} is not a valid IANA timezone (e.g. UTC, Asia/Dhaka)")
        if not self.enabled:
            return self
        if self.mode in (TimeFilterMode.LAST, TimeFilterMode.BEFORE):
            if self.value is None:
                raise ValueError(f"time_filter.value is required for mode '{self.mode.value}'")
        else:
            if self.start is None or self.end is None:
                raise ValueError("time_filter.start and time_filter.end are required for mode 'range'")
            if self.aware(self.start, tz) > self.aware(self.end, tz):
                raise ValueError("time_filter.start must be earlier than or equal to time_filter.end")
        return self

    @staticmethod
    def aware(value: datetime, tz: ZoneInfo) -> datetime:
        return value if value.tzinfo else value.replace(tzinfo=tz)

class SourceConfig(BaseModel):
    type: ConnectorType
    config_ref: Optional[str] = None
    path: str
    file_pattern: Optional[str] = None
    bucket: Optional[str] = None
    connection: Optional[Dict[str, Any]] = None
    post_transfer_action: PostTransferAction = PostTransferAction.NONE
    move_to: Optional[str] = None  # folder on the source for post_transfer_action=move
    time_filter: Optional[TimeFilterConfig] = None
    recursive: bool = False  # also list files in subfolders of path (S3)

    @model_validator(mode="after")
    def _check_move_to(self):
        if self.post_transfer_action == PostTransferAction.MOVE and not (self.move_to or "").strip():
            raise ValueError("source.move_to is required when post_transfer_action is 'move'")
        if self.recursive and self.type not in RECURSIVE_SOURCES:
            raise ValueError(f"source.recursive is only supported for {', '.join(t.value for t in RECURSIVE_SOURCES)} sources")
        return self

class DestinationConfig(BaseModel):
    type: ConnectorType
    config_ref: Optional[str] = None
    path: str
    bucket: Optional[str] = None
    connection: Optional[Dict[str, Any]] = None
    # Script on the destination host, run after each verified upload with the uploaded path as $1
    post_upload_script: Optional[str] = None

    @model_validator(mode="after")
    def _check_post_upload_script(self):
        if self.post_upload_script is not None and not self.post_upload_script.strip():
            self.post_upload_script = None
        if self.post_upload_script and self.type not in SCRIPT_CAPABLE_DESTINATIONS:
            supported = ", ".join(t.value for t in SCRIPT_CAPABLE_DESTINATIONS)
            raise ValueError(
                f"destination.post_upload_script needs a destination that can run commands ({supported}); "
                f"'{self.type.value}' cannot"
            )
        return self

class ProcessingConfig(BaseModel):
    enabled: bool = False
    steps: List[str] = Field(default_factory=list)

class BackupConfig(BaseModel):
    enabled: bool = False
    location: Optional[str] = None
    retention_days: Optional[int] = None

class VerificationConfig(BaseModel):
    method: VerificationMethod = VerificationMethod.SIZE

class AlertLevel(str, Enum):
    """Outcome of a job run; also the 'type' sent to the alert services."""
    SUCCESS = "success"   # files transferred, no problems
    WARNING = "warning"   # transferred, but some uploads unverified or a post-upload step failed
    ERROR = "error"       # a file failed, or the run itself failed (connection, listing, ...)
    INFO = "info"         # nothing new to transfer

class SlackNotification(BaseModel):
    enabled: bool = False
    channel: Optional[str] = None
    url: Optional[str] = None    # blank = ALERT_SLACK_URL from .env

class EmailNotification(BaseModel):
    enabled: bool = False
    to: List[str] = Field(default_factory=list)
    subject: Optional[str] = None   # may use {job_id} and {status}
    url: Optional[str] = None       # blank = ALERT_EMAIL_URL from .env

    @model_validator(mode="after")
    def _check_recipients(self):
        self.to = [t.strip() for t in self.to if t and t.strip()]
        if self.enabled and not self.to:
            raise ValueError("notifications.email.to needs at least one recipient when email is enabled")
        return self

class NotificationConfig(BaseModel):
    # Which run outcomes send an alert. 'info' (nothing new) is off by default to avoid noise.
    notify_on: List[AlertLevel] = Field(
        default_factory=lambda: [AlertLevel.SUCCESS, AlertLevel.WARNING, AlertLevel.ERROR]
    )
    slack: Optional[SlackNotification] = None
    email: Optional[EmailNotification] = None

class JobDefinition(BaseModel):
    job_id: str
    enabled: bool = True
    schedule: str
    source: SourceConfig
    destination: DestinationConfig
    processing: Optional[ProcessingConfig] = None
    backup: Optional[BackupConfig] = None
    verification: Optional[VerificationConfig] = None
    notifications: Optional[NotificationConfig] = None
    # Timezone for date placeholders (%Y, %m, %d, ...) in source/destination paths and move_to
    path_timezone: str = "UTC"

    @model_validator(mode="after")
    def _check_path_timezone(self):
        try:
            ZoneInfo(self.path_timezone)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError(f"path_timezone {self.path_timezone!r} is not a valid IANA timezone (e.g. UTC, Asia/Dhaka)")
        return self

class JobConfigFile(BaseModel):
    jobs: List[JobDefinition]

    @model_validator(mode='after')
    def _unique_job_ids(self):
        # job_id is the scheduler id (a repeat silently replaces the other job's schedule)
        # and the key for transfer history / duplicate detection
        seen, repeated = set(), []
        for job in self.jobs:
            if job.job_id in seen and job.job_id not in repeated:
                repeated.append(job.job_id)
            seen.add(job.job_id)
        if repeated:
            raise ValueError(f"job_id must be unique; repeated: {', '.join(repeated)}")
        return self
