<div align="center">

<img src="docs/assets/fileflow-logo.svg" alt="FileFlow logo" width="96">

# FileFlow Agent

**Scheduled, verified file transfers between servers, buckets and folders.**

FileFlow picks up new files on a cron schedule, moves them to where they belong,<br />
checks they arrived intact and remembers them, so no file is sent twice.

[![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white)](pyproject.toml)
[![FastAPI](https://img.shields.io/badge/API-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)](#api)
[![MIT license](https://img.shields.io/badge/license-MIT-f4c430?style=flat-square)](LICENSE)

<br />

<img src="docs/assets/readme/overview.png" alt="FileFlow overview: 1,221 transfers, 1,141 succeeded, 78 duplicates skipped, 1 failed. Below, five jobs with their state, route (SFTP to S3, LOCAL to SFTP, FTP to LOCAL, LOCAL to SCP, LOCAL to S3), cron schedule and latest transfer." width="1000" />

<sub>A FileFlow agent's overview: transfer totals, then each job's route, schedule and latest transfer. All screenshots use demo data.</sub>

</div>

## What FileFlow does

FileFlow is an agent you run on a server. Each **job** watches one source (a
local folder, an SFTP, FTP or SCP server, or an S3 bucket) on its own cron
schedule. When new files appear, FileFlow downloads them, can compress or rename
them, uploads them to the destination, and verifies the upload. Every file is
recorded in a local database, so a file that was already delivered is skipped
next time.

You manage it from a web dashboard: edit jobs, run or pause them, follow each run
in the logs, and decide who can sign in. The same actions are available over a
REST API.

## Features

> **Note:** HDFS is not working in this version. Jobs with an `hdfs` source or
> destination find no files and upload nothing. Use another connector until HDFS
> support returns.

**Moving files**

- **Connectors:** local disk, SFTP, FTP and FTPS, SCP, and Amazon S3 or any
  S3-compatible store (MinIO, DigitalOcean Spaces and others), as source or
  destination. Each job has its own connection details.
- **Scheduling:** a cron expression per job. From the dashboard you can also
  **run a job now**, or **pause and resume** its schedule.
- **Choosing files:** glob or regex file patterns, a time filter (files from the
  last N minutes, hours or days, before a point, or in a range), and date
  placeholders such as `%Y-%m-%d` in paths, evaluated in each job's timezone.
- **Processing before upload:** gzip, gunzip, zip, bzip2, prefix with the job ID
  or the date, or run your own bash script on each file.
- **After delivery:** keep, move or delete the source file, and optionally run a
  script on the destination server.

**Reliability**

- **No duplicates:** a file whose name and size (then checksum) match an earlier
  transfer for the same job is skipped and recorded as a duplicate.
- **Verification:** each upload is checked by existence, size or checksum. A
  file that can't be confirmed is flagged as unverified and is not uploaded again.
- **Backup and retention:** keep a copy of every transferred file and delete
  copies older than N days.
- **Alerts:** one Slack or e-mail message per run with its outcome, counts and
  the files that failed.
- **Logs:** a rotating agent log (10 MB, 5 files) that the dashboard splits by
  job and by run.

**Dashboard and access**

- **Overview**, **Configuration**, **System logs** and **Users & access**
  screens, described [below](#the-dashboard).
- **Three access levels:** one protected super admin, admins and read-only
  viewers. Secrets are hidden from viewers.
- **REST API** for everything the dashboard does.

## The dashboard

### Overview

Totals at the top, then every job with its state, route, schedule and latest
transfer. **Recent transfers** lists every file each job moved. You can filter by
job, file name, status, source, destination and date.

<img src="docs/assets/readme/transfers.png" alt="Recent transfers filtered to the orders_sftp_to_s3 job: CSV files sent from SFTP to S3 with their size and time, one of them marked Failed." width="900" />

### Configuration

A form for every job, so you don't have to edit YAML by hand. The job header
shows its state, schedule and route, with buttons to run it now, pause or resume
its schedule, duplicate it or delete it. Timezones are chosen from a list
labelled by GMT offset, such as `GMT+6 · Asia/Dhaka`.

<img src="docs/assets/readme/configuration.png" alt="The orders_sftp_to_s3 job open in the editor: General panel with job ID, cron schedule, path timezone GMT+6 Asia/Dhaka and status, and Source panel with SFTP host, port, username, masked password and Move to folder after transfer." width="900" />

The form's panels are General, Source, Destination, Processing, Backup,
Verification and Notifications. Each destination type shows only its own fields,
and processing steps run in the order you click them.

<img src="docs/assets/readme/configuration-destination.png" alt="Destination panel for an S3 destination with bucket, region, access key, secret key and endpoint URL, and the Processing panel with GZ compress selected as step 1." width="900" />

Fields are checked before saving, and saving reloads the scheduler without a
restart. Saving from the form rewrites `jobs.yaml`, so YAML comments are not
kept. Pause and resume change only that job's `enabled:` line.

### System logs

The agent log, split by job and grouped by run. Each run shows its result
(success, failed, warning or no files), its counts and how long it took. You can
filter by text, time range, logger, run and level. Live tail, copy and download
are also available. The filters are kept in the URL, so you can share a view.

<img src="docs/assets/readme/logs.png" alt="System logs for the orders_sftp_to_s3 job, showing a failed run: 36 lines, 2 files sent, 1 failed, with the S3 upload error highlighted in red." width="900" />

### Users & access

Admins add users, change their access, reset passwords, and revoke or restore
access. Changes apply on the user's next request, so a revoked user is signed out
at once.

<img src="docs/assets/readme/users.png" alt="Users & access: 5 active users, 2 admins, 1 revoked, and a table of accounts with their access level, status, creation date, last sign-in and actions." width="900" />

<img src="docs/assets/readme/add-user.png" alt="The Add user dialog: username, display name, access level (Admin or Viewer) and a password with a Generate button." width="900" />

Viewers see the same screens read-only, with passwords and keys hidden:

<img src="docs/assets/readme/viewer.png" alt="The Configuration screen signed in as a viewer: a read-only notice, disabled fields, and no edit buttons." width="900" />

<details>
<summary>Sign-in screen</summary>

<img src="docs/assets/readme/login.png" alt="FileFlow sign-in page with username and password fields and an explanation of the Admin and Viewer access levels." width="900" />

</details>

## Get started

### Prerequisites

- Python 3.10 or later (`run.sh` uses `python3.11`)
- Network access from the agent to the servers and buckets your jobs use

### Install and start

```bash
git clone git@github.com:emoncse/fileflow.git
cd fileflow
cp .env.example .env      # then edit it; see Settings below
./run.sh
```

`run.sh` creates a virtual environment in `venv/`, installs the dependencies and
the package, and starts the agent in the background on port **8002**. Its output
goes to `nohup.out`. Open `http://localhost:8002` and sign in as the super admin
(`admin` / `admin123` unless you set `ADMIN_USERNAME` and `ADMIN_PASSWORD`).
Change that password straight away with the key icon at the top right.

To start it yourself instead:

```bash
python -m venv venv && . venv/bin/activate
pip install -r requirements.txt && pip install -e .
python src/fileflow_agent/main.py --config configs/jobs.yaml --host 0.0.0.0 --port 8002
```

Without `--port`, the agent listens on port 8000. `--config` defaults to
`configs/jobs.yaml`; a `.json` file in the same shape also works.

## Configure jobs

Jobs live in `configs/jobs.yaml`. You can write them by hand or build them in the
dashboard. A minimal job:

```yaml
jobs:
  - job_id: daily_backup          # unique; letters, numbers, dot, dash, underscore
    enabled: true
    schedule: "0 */6 * * *"       # cron: minute hour day month weekday

    source:
      type: local
      path: /data/incoming
      file_pattern: "*.csv"       # glob, or regex with a re: prefix

    destination:
      type: s3
      bucket: my-bucket
      path: archive/csv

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

### Connectors

| `type` | Source | Destination | Notes |
|---|---|---|---|
| `local` | Yes | Yes | A folder on the agent's server |
| `sftp` | Yes | Yes | Password, `key_file`, SSH agent or `~/.ssh` keys |
| `ftp` | Yes | Yes | Passive mode, binary transfers; `tls: true` for FTPS |
| `scp` | Yes | Yes | The remote side needs `scp` and a POSIX shell |
| `s3` | Yes | Yes | AWS, or any S3-compatible store via `endpoint_url` |
| `hdfs` | No | No | **Not functional in this version.** The type is accepted, but its connector is a placeholder that lists no files and uploads nothing. Don't schedule HDFS jobs. |

#### SFTP and SCP

```yaml
    destination:
      type: sftp                  # or scp
      path: /inbound/pos/
      connection:
        host: files.example.com
        port: 22
        username: pos-sync
        password: "secret"        # or key_file: /home/fileflow/.ssh/id_ed25519
```

Without a password or key file, the SSH agent and the default keys in `~/.ssh`
are tried.

#### FTP / FTPS

Connections use passive mode and binary transfers. Omit `username` for anonymous
login, and set `tls: true` for explicit FTPS (AUTH TLS, with the data channel
encrypted too).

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

#### S3 and S3-compatible storage

Set a `bucket`, or start the path with `s3://bucket/`. `path` is the key prefix
(folder). It is listed non-recursively unless the source sets `recursive: true`;
then subfolders are included and kept at the destination. Credentials and region
are optional per job. Blank values fall back to `AWS_ACCESS_KEY`,
`AWS_SECRET_KEY` and `AWS_REGION` from `.env`, then to the default AWS chain
(environment variables, `~/.aws`, IAM role). Set `endpoint_url` for MinIO,
DigitalOcean Spaces and other S3-compatible stores.

```yaml
    destination:
      type: s3
      bucket: my-bucket
      path: archive/csv
      connection:
        region: eu-west-1
        access_key: AKIA...
        secret_key: "..."
        endpoint_url: https://minio.example.com   # optional
```

### Choosing files

#### File patterns

`file_pattern` is a glob such as `*.csv`, or a regular expression with a `re:`
prefix, such as `re:^report_\d+\.log$`. Leave it out to take every file.

#### Dates in paths (daily folders)

`source.path`, `source.move_to` and `destination.path` accept strftime
placeholders: `%Y` `%m` `%d`, and also `%H`, `%j` and others (`%%` for a literal
`%`). They are filled in at the start of every run with the current date in the
job's `path_timezone` (default `UTC`), so a scheduled job follows each day's
folder. Placeholders can sit anywhere in a folder name.

Any IANA timezone works, including fixed offsets. The POSIX sign is inverted:
`Etc/GMT-6` is GMT+6. The dashboard handles this for you: choose
`GMT+6 · fixed offset` and it saves `Etc/GMT-6`.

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

Quote paths that start with `%`: YAML can't read an unquoted value beginning with
`%`. The dashboard quotes them for you.

#### Time filter (by file creation time)

`source.time_filter` limits each run to files whose timestamp falls in a window.
It is applied to the listing **before** anything is downloaded, and relative
windows are recalculated on every run, scheduled or manual. All bounds are
inclusive.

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

Creation time isn't available everywhere, so `timestamp` picks what is compared:

- `created`: skip files without a creation time.
- `created_or_modified` (default): fall back to last-modified time.
- `modified`: last-modified time only.

Unix ctime (metadata change time) is never used.

| Source | Creation time | Last-modified |
|---|---|---|
| Local | macOS/BSD (and Windows on Python 3.12+); **not on Linux** | Yes |
| SFTP | No (protocol v3 has none) | Yes |
| SCP | If the server's `stat` reports birth time (GNU or BSD `stat`) | Yes |
| FTP | Only if the server sends the MLSD `create` fact (rare) | Yes (MLSD `modify` / `MDTM`) |
| S3 | Yes: `LastModified` is when the object was written | Yes |

Each run logs the mode, the calculated window in the configured timezone, which
timestamp was used, and how many files were scanned, matched and transferred.

### Processing before upload

With `processing.enabled: true`, the steps run in order on the downloaded copy.
The source file is never changed.

| Step | Dashboard label | Effect |
|---|---|---|
| `compress` | GZ compress | Gzip the file (`.gz`) |
| `decompress` | GZ decompress | Unpack a `.gz` file |
| `zip` | ZIP archive | Put the file in a `.zip` archive |
| `compress_bz2` | BZ2 compress | Bzip2 the file (`.bz2`) |
| `rename` | Prefix rename | Prepend the job ID to the file name |
| `timestamp` | Timestamp | Prepend a `YYYYMMDD_` date to the file name |
| `bash_script:/path/to/script.sh` | Custom script | Run a script on the FileFlow server; it gets the file path as `$1` |

### Scripts: before upload vs. on the destination

There are two places a script can run:

| Where | Config | When | `$1` |
|---|---|---|---|
| FileFlow server | `processing.steps: [bash_script:/path/on/fileflow.sh]` | Before upload, on the downloaded copy | Local temp file |
| Destination server | `destination.post_upload_script: /path/on/destination.sh` | After each **verified** upload | The uploaded file's path on the destination |

`post_upload_script` works with `sftp` and `scp` destinations (run over the job's
SSH connection) and `local`. It runs as `bash <script> <file>` with a 300-second
limit. If it fails, the transfer still counts as successful, because the file was
delivered. The exit code and error output are recorded on the transfer.

```yaml
    destination:
      type: sftp
      path: /home/appuser/
      post_upload_script: /home/appuser/scripts/unzip_archive.sh
      connection: { host: 10.0.0.5, port: 22, username: appuser, password: "..." }
```

### Verification, duplicates and backup

`verification.method` decides how an upload is confirmed:

| Method | Checks |
|---|---|
| `file_exists` | The file is on the destination |
| `size_match` (default) | The file is there with the expected size |
| `checksum_match` | The file is there with the expected checksum |

If an upload can't be confirmed, it is recorded as **unverified**, a warning is
logged, and the file is not uploaded again.

Before downloading, a file whose name and size match an earlier transfer for the
same job is skipped and recorded as a duplicate. After downloading, its checksum
is compared as well.

With `backup.enabled: true`, a copy of each transferred file is kept in
`<location>/<job_id>/`, and copies older than `retention_days` are removed on
each run. For a local source with `post_transfer_action: none`, the original is
moved into the backup folder.

### Source file after transfer

`source.post_transfer_action` decides what happens to each source file once it
has been uploaded **and verified**. An unverified upload never touches the
original.

| Value | Effect |
|---|---|
| `none` (default) | Leave the file where it is |
| `move` | Move it into `move_to`, a folder on the source. The folder is created if missing, and a file of the same name there is replaced. For S3, `move_to` is a key prefix in the same bucket, or `s3://other-bucket/prefix` |
| `delete` | Delete it from the source |

```yaml
    source:
      type: sftp
      path: /outgoing
      post_transfer_action: move
      move_to: /outgoing/sent
```

If the move or delete fails, the transfer still counts as successful and the
reason is recorded on the transfer. With a local source and backup enabled,
`none` keeps the existing behaviour: the original is moved into the backup
folder. With `move` or `delete`, the backup gets a copy and the action handles
the original.

### Notifications (Slack and e-mail)

After every run, a job can send one alert with its outcome through the alert
services:

- Slack: `POST {message, type, channel}`
- E-mail: `POST {message, type, subject, to}`

The message names the job, source and destination, and gives these counts:
scanned, matched, transferred, skipped and failed. It also gives the run's
duration and lists which files failed and why.

| Outcome (`type`) | When |
|---|---|
| `success` | Files transferred, no problems |
| `warning` | Transferred, but an upload couldn't be verified, or a destination script or source move/delete failed |
| `error` | A file failed, or the run itself failed (connection, listing…) |
| `info` | Nothing new to transfer |

`notify_on` picks which outcomes send an alert. The default is
`[success, warning, error]`; add `info` to get one for every run.

```yaml
    notifications:
      notify_on: [success, warning, error]
      slack:
        enabled: true
        channel: important-alert
      email:
        enabled: true
        to: [ops-team]
        subject: "[SDE] {job_id}: {status}"   # optional; the default is the same without [SDE]
```

Service URLs default to `ALERT_SLACK_URL` and `ALERT_EMAIL_URL` (see
[Settings](#settings)). Set `url:` on `slack` or `email` to override them for one
job. If an alert can't be sent, the failure is logged and the job is unaffected.

## Access levels and sign-in

Every dashboard user signs in with their own account. Accounts live in the
`users` table of the tracking database (`SQLITE_DB_PATH`, default
`data/tracking.db`). Passwords are stored as PBKDF2-SHA256 hashes.

| Access | Can do |
|---|---|
| **Super admin** | Everything: edit, run, pause and resume jobs; add, change, revoke, restore and delete admins and viewers. There is exactly one, and it can't be revoked, demoted or deleted |
| **Admin** | Edit, run, pause and resume jobs; add viewers, reset their passwords, revoke and restore them |
| **Viewer** | Read-only: overview, job settings with passwords and secrets hidden, logs |

Revoking access, changing someone's access or resetting their password applies on
that user's next request, so a revoked user is signed out at once. A revoked
account keeps its history and can be restored.

The super admin is created on the first start from these settings (environment
variables, else `.env`):

| Variable | Default | Purpose |
|---|---|---|
| `ADMIN_USERNAME` | `admin` | Super admin username (first start only) |
| `ADMIN_PASSWORD` | `admin123` | Super admin password (first start only). **Change it**: sign in and use the key icon at the top right |
| `ADMIN_RESET_PASSWORD` | unset | Set to `true` for one start to reset the super admin's password to `ADMIN_PASSWORD` (locked-out recovery), then unset it |
| `VIEWER_USERNAME` / `VIEWER_PASSWORD` | unset | Optionally create a viewer account on a fresh install |
| `AUTH_SECRET_KEY` | generated | Key that signs session tokens. If it is unset, or still the `.env.example` placeholder, one is generated into `data/.auth_secret` (mode 600) |
| `AUTH_TOKEN_TTL_HOURS` | `8` | How long a sign-in lasts |

## Settings

The agent reads environment variables, falling back to `.env` in the working
directory.

| Variable | Default | Purpose |
|---|---|---|
| `SQLITE_DB_PATH` | `data/tracking.db` | Transfer history, duplicate detection and dashboard users |
| `LOG_LEVEL` | `INFO` | Agent log level. The log is `logs/fileflow.log`, rotated at 10 MB with 5 files kept |
| `AWS_ACCESS_KEY` / `AWS_SECRET_KEY` | unset | S3 credentials for jobs that don't set their own |
| `AWS_REGION` | `us-east-1` | S3 region for jobs that don't set their own |
| `ALERT_SLACK_URL` | `http://localhost:5005/alert` | Slack alert service |
| `ALERT_EMAIL_URL` | `http://localhost:5006/alert/email` | E-mail alert service |

The sign-in settings are listed under [Access levels and sign-in](#access-levels-and-sign-in). The
`SFTP_*` and `HDFS_*` entries in `.env.example` are not read by the current
connectors; set connection details on each job instead.

## API

All endpoints except `POST /api/auth/login` need `Authorization: Bearer <token>`.

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | — | Sign in; returns a token and the user |
| `GET` | `/api/auth/me` | any | The signed-in user |
| `POST` | `/api/auth/password` | any | Change your own password (signs out your other sessions) |
| `GET` | `/health` | any | Health check, agent version and host |
| `GET` | `/jobs` | any | Configured jobs (secrets hidden for viewers) |
| `GET` | `/transfers` | any | Transfer records, filtered and paginated (`job_id` is an exact match) |
| `GET` | `/stats/summary` | any | Aggregated transfer statistics |
| `GET` | `/stats/jobs` | any | Per-job totals, failures and last transfer |
| `GET` | `/logs/recent?lines=` | any | The last lines of the agent log (up to 20,000) |
| `GET` | `/api/scripts/{job_id}` | any | Read a job's saved processing script |
| `GET` | `/api/config` | admin | Read the raw YAML config |
| `POST` | `/api/config` | admin | Validate and save the config, then reload the scheduler |
| `POST` | `/api/jobs/{job_id}/run` | admin | Run an enabled job now |
| `POST` | `/api/jobs/{job_id}/pause` | admin | Stop the job's schedule (`enabled: false` in the config file; a run in progress finishes) |
| `POST` | `/api/jobs/{job_id}/resume` | admin | Put the job back on its schedule (`enabled: true`) |
| `POST` | `/api/scripts/{job_id}` | admin | Save a pasted bash script for a job; returns its path |
| `GET` | `/api/users` | admin | List users |
| `POST` | `/api/users` | admin | Create a user (admins create viewers; the super admin creates admins too) |
| `PATCH` | `/api/users/{username}` | admin | Change access or display name |
| `POST` | `/api/users/{username}/revoke` | admin | Revoke access |
| `POST` | `/api/users/{username}/restore` | admin | Restore access |
| `POST` | `/api/users/{username}/password` | admin | Reset a user's password |
| `DELETE` | `/api/users/{username}` | super admin | Delete a user |

## Project layout

```
├── configs/                # Job definitions (jobs.yaml, test_jobs.yaml)
├── docs/assets/            # Logo and README screenshots
├── src/fileflow_agent/
│   ├── api/                # FastAPI endpoints, auth, dashboard serving
│   ├── config/             # Pydantic models and settings loader
│   ├── connectors/         # Source and destination connectors
│   ├── logging/            # Rotating logger
│   ├── processing/         # File processing pipeline
│   ├── scheduler/          # APScheduler integration
│   ├── services/           # Transfer, backup, retention, verification, alerts, users
│   ├── static/             # Dashboard (HTML, CSS, JS)
│   ├── tracking/           # SQLite transfer history and duplicate detection
│   ├── utils/              # Checksums, patterns, path dates, time filter
│   └── main.py             # Entry point
├── test_*.py               # Tests
├── .env.example
├── run.sh                  # Set up a venv and start the agent
├── pyproject.toml
└── requirements.txt
```

## Extending connectors

Implement `SourceConnector` or `DestinationConnector` from `connectors/base.py`
and register it in `connectors/factory.py`:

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

Contributions are welcome. Please open an issue first to discuss what you'd like
to change.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a pull request

## License

FileFlow Agent is open source under the [MIT License](LICENSE).
