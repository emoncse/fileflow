# FileFlow Agent

A modular, scheduler-driven data transfer platform built with Python. FileFlow automates the movement of files between configurable storage backends with support for cron scheduling, processing pipelines, deduplication, backup, and retention policies.

## Features

- **Multi-backend connectors** — Local filesystem, SFTP, FTP/FTPS, AWS S3, SCP, HDFS
- **Advanced Job Configuration** — Define standalone connection properties (Host, Port, User, Password) independently per job, enabling multiple distinct SFTP/FTP transfers
- **Cron scheduling** — APScheduler with per-job cron expressions
- **Processing pipeline** — Compress, decompress, and rename files in transit
- **Deduplication** — SQLite-backed tracking to prevent duplicate transfers
- **Reliable backup & retention** — Configurable backup directories with automatic strict retention cleanup
- **Transfer verification** — Size match, checksum, and existence checks
- **Neumorphic Dashboard** — Responsive, clean 'Soft UI' realtime monitoring and config management interface
- **REST API** — Health checks, transfer stats, job listing, and log streaming

## Architecture

```
├── configs/                # YAML job definitions
│   ├── jobs.yaml
│   └── test_jobs.yaml
├── src/fileflow_agent/
│   ├── api/                # FastAPI endpoints + dashboard serving
│   ├── config/             # Pydantic models and settings loader
│   ├── connectors/         # Source/Destination connector implementations
│   ├── logging/            # Structured rotating logger
│   ├── processing/         # File processing pipeline
│   ├── scheduler/          # APScheduler integration
│   ├── services/           # Transfer, backup, retention, verification
│   ├── static/             # Dashboard frontend (HTML/CSS/JS)
│   ├── tracking/           # SQLite transfer history & deduplication
│   ├── utils/              # Checksum utilities
│   └── main.py             # Application entrypoint
├── test_*.py               # Unit and integration tests
├── .env.example
├── run.sh                  # Easy startup script
├── pyproject.toml
├── requirements.txt
└── README.md
```


## Getting Started

### Prerequisites

- Python 3.10+
- pip

### Installation & Startup

The easiest way to get started is using the provided `run.sh` script, which automatically creates a virtual environment, installs all dependencies securely, and starts the server.

```bash
git clone git@github.com:emoncse/fileflow.git
cd fileflow
./run.sh
```

This starts the scheduler and the API server on port `8000`. Open `http://localhost:8000` for the Neumorphic monitoring dashboard.

### Configuration

1. Copy and edit the environment file:

```bash
cp .env.example .env
```

2. Define jobs in `configs/jobs.yaml`:

```yaml
jobs:
  - job_id: daily_backup
    enabled: true
    schedule: "0 */6 * * *"

    source:
      type: local
      path: /data/incoming
      file_pattern: "*.csv"

    destination:
      type: s3
      path: archive/csv
      bucket: my-bucket

    processing:
      enabled: true
      steps:
        - compress

    backup:
      enabled: true
      location: backups/daily
      retention_days: 30

    verification:
      method: size_match
```

#### FTP / FTPS source or destination

Use `type: ftp` with a `connection` block on `source` and/or `destination`. Connections use passive mode and binary transfers. Omit `username` for anonymous login, and set `tls: true` for explicit FTPS (AUTH TLS, encrypted data channel).

```yaml
    source:
      type: ftp
      path: /outgoing
      file_pattern: "*.csv"
      connection:
        host: ftp.example.com
        port: 21
        username: fileflow
        password: "secret"
        tls: true
```

#### SCP source or destination

Use `type: scp` with the same `connection` block as SFTP (`host`, `port` 22, `username`, `password` or `key_file`; SSH agent and `~/.ssh` keys are tried automatically). The remote side needs `scp` and a POSIX shell (`ls`, `mkdir`).

#### S3 source or destination

Use `type: s3` with a `bucket`; `path` is the key prefix (folder), listed non-recursively. Credentials are optional per job — blank values fall back to `AWS_*` in `.env`, then the default AWS chain (env vars, `~/.aws`, IAM role). Set `endpoint_url` for S3-compatible storage such as MinIO.

```yaml
    destination:
      type: s3
      bucket: my-bucket
      path: archive/csv
      connection:
        region: us-east-1
        access_key: AKIA...
        secret_key: "..."
        endpoint_url: http://minio:9000   # optional
```

#### Source file after transfer

`source.post_transfer_action` decides what happens to each source file once it has been uploaded **and verified** (an unverified upload never touches the original):

| Value | Effect |
|---|---|
| `none` (default) | Leave the file where it is |
| `move` | Move it into `move_to`, a folder on the source (created if missing; a same-name file there is replaced). For S3, `move_to` is a key prefix in the same bucket or `s3://other-bucket/prefix` |
| `delete` | Delete it from the source |

```yaml
    source:
      type: sftp
      path: /outgoing
      post_transfer_action: move
      move_to: /outgoing/sent
```

If the move or delete fails, the transfer still counts as successful and the reason is recorded on the transfer. With a local source and backup enabled, `none` keeps the existing behaviour (the original is moved into the backup folder); with `move` or `delete`, the backup gets a copy and the action handles the original.

#### Time filter (by file creation time)

`source.time_filter` limits each run to files whose timestamp falls in a window. It is applied to the listing **before** anything is downloaded, and relative windows are recalculated on every (scheduled or manual) run. All bounds are inclusive.

| `mode` | Picks files created… | Needs |
|---|---|---|
| `last` | between *now − value unit* and now | `value`, `unit` |
| `before` | at or before *now − value unit* | `value`, `unit` |
| `range` | between `start` and `end` | `start`, `end` |

```yaml
    source:
      type: sftp
      path: /outgoing
      time_filter:
        enabled: true
        mode: last            # last | before | range
        value: 30             # > 0, decimals allowed
        unit: minutes         # minutes | hours | days
        # start: "2026-11-05 10:00:00"   # range mode
        # end: "2026-11-06 08:00:00"
        timezone: Asia/Dhaka  # IANA name; range start/end without an offset are read in it
        timestamp: created_or_modified   # created | created_or_modified | modified
```

Creation time isn't available everywhere, so `timestamp` picks what is compared: `created` (skip files without a creation time), `created_or_modified` (default — fall back to last-modified), or `modified`. Unix ctime (metadata change time) is never used.

| Source | Creation time | Last-modified |
|---|---|---|
| Local | macOS/BSD (and Windows on Python 3.12+); **not on Linux** | yes |
| SFTP | no (protocol v3 has none) | yes |
| SCP | if the server's `stat` reports birth time (GNU or BSD `stat`) | yes |
| FTP | only if the server sends the MLSD `create` fact (rare) | yes (MLSD `modify` / `MDTM`) |
| S3 | yes — `LastModified` is when the object was written | yes |

Each run logs the mode, the calculated window (in the configured timezone), which timestamp attribute was used, and how many files were scanned, matched and transferred.

#### Scripts: before upload vs. on the destination

There are two places a script can run:

| Where | Config | When | `$1` |
|---|---|---|---|
| FileFlow server | `processing.steps: [bash_script:/path/on/fileflow.sh]` | before upload, on the downloaded copy | local temp file |
| Destination server | `destination.post_upload_script: /path/on/destination.sh` | after each **verified** upload | uploaded file's path on the destination |

`post_upload_script` works with `sftp` and `scp` destinations (run over the job's SSH connection) and `local`. It's run as `bash <script> <file>` with a 300-second limit. If it fails, the transfer still counts as successful (the file was delivered) and the exit code and error output are recorded on the transfer.

```yaml
    destination:
      type: sftp
      path: /home/appuser/
      post_upload_script: /home/appuser/scripts/unzip_archive.sh
      connection: { host: 10.0.0.5, port: 22, username: appuser, password: "..." }
```

#### Dates in paths (daily folders)

`source.path`, `source.move_to` and `destination.path` accept strftime placeholders — `%Y` `%m` `%d` (and `%H`, `%j`, … ; `%%` for a literal `%`). They're filled in at the start of every run with the current date in the job's `path_timezone` (default `UTC`), so a scheduled job follows each day's folder. Placeholders can sit anywhere in a folder name.

For S3, `recursive: true` also pulls files in subfolders of `path` (e.g. the numbered part folders of an RDS snapshot export); the subfolders are kept at the destination.

```yaml
  - job_id: signal_data_export
    schedule: "0 7 * * *"
    path_timezone: Asia/Dhaka          # which day %Y-%m-%d means
    source:
      type: s3
      bucket: prod-signal-trc-export
      path: "%Y-%m-%d/prod-signal-trc-export-%Y-%m-%d/signal_data/public.savings_account/"
      recursive: true
      file_pattern: "*.parquet"
```

Quote paths that start with `%` — YAML can't read an unquoted value beginning with `%` (the dashboard does this for you).

#### Notifications (Slack and e-mail)

After every run, a job can send one alert with its outcome through the alert services (Slack: `POST {message, type, channel}`, e-mail: `POST {message, type, subject, to}`). The message names the job, source and destination, the scanned / matched / transferred / skipped / failed counts, the duration, and which files failed and why.

| Outcome (`type`) | When |
|---|---|
| `success` ✅ | files transferred, no problems |
| `warning` ⚠️ | transferred, but an upload couldn't be verified or a destination script / source move-delete failed |
| `error` ❌ | a file failed, or the run itself failed (connection, listing, …) |
| `info` ℹ️ | nothing new to transfer |

`notify_on` picks which outcomes alert (default `[success, warning, error]`; add `info` for every run).

```yaml
    notifications:
      notify_on: [success, warning, error]
      slack:
        enabled: true
        channel: important-alert
      email:
        enabled: true
        to: [imran]
        subject: "[SDE] {job_id}: {status}"   # optional; this is the default without [SDE]
```

Service URLs default to `ALERT_SLACK_URL` / `ALERT_EMAIL_URL` in `.env` (`http://localhost:5005/alert` and `http://localhost:5006/alert/email`); `url:` on `slack` or `email` overrides them for one job. If an alert can't be sent, it's logged and the job is unaffected.

*(You can also configure jobs entirely from the Web Dashboard without touching YAML!)*

The built-in Neumorphic web dashboard provides:

| View | Description |
|---|---|
| **Overview** | Transfer stats (total, success, failed, duplicates) and recent transfer table |
| **Configuration** | Form-based job editor — add, edit, duplicate (⧉, copy starts disabled as `<id>_copy`), delete jobs and reload the scheduler live. Job IDs must be unique |
| **System Logs** | Real-time log viewer with auto-refresh |

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check |
| `GET` | `/jobs` | List configured jobs |
| `GET` | `/transfers` | Recent transfer records |
| `GET` | `/stats/summary` | Aggregated transfer statistics |
| `GET` | `/logs/recent` | Recent log entries |
| `GET` | `/api/config` | Read raw YAML config |
| `POST` | `/api/config` | Save config and reload scheduler |

## Extending Connectors

Implement `SourceConnector` or `DestinationConnector` from `connectors/base.py` and register in `connectors/factory.py`:

```python
from fileflow_agent.connectors.base import SourceConnector

class MySourceConnector(SourceConnector):
    def list_files(self, path, pattern=None):
        ...

    def download_file(self, remote_path, local_path):
        ...

    def get_metadata(self, remote_path):
        ...
```

## Contributing

Contributions are welcome. Please open an issue first to discuss what you'd like to change.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is open source and available under the [MIT License](LICENSE).
