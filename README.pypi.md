# FileFlow Agent

Scheduled, verified file transfers between servers, buckets and folders, with a
web dashboard.

FileFlow runs on one of your servers. Each **job** watches a source on its own
cron schedule. When new files appear, FileFlow copies them to the destination,
can compress or rename them on the way, checks that they arrived intact, and
records them so the same file is never sent twice.

> **Note:** HDFS is not working in this version. Jobs with an `hdfs` source or
> destination find no files and upload nothing. If you need HDFS, stay on 0.5.2
> (`pip install fileflow_agent==0.5.2`).

**What you get**

- Sources and destinations: local folders, SFTP, FTP and FTPS, SCP, and Amazon
  S3 or any S3-compatible store (MinIO, DigitalOcean Spaces and others).
- A cron schedule per job, plus **Run now**, **Pause** and **Resume** from the
  dashboard.
- File patterns, time filters, and dates in paths (`/exports/%Y-%m-%d`).
- Gzip, zip, bzip2, renaming or your own script before upload.
- Upload checks by size or checksum, duplicate skipping, backups with
  retention, and Slack or e-mail alerts.
- A dashboard to edit jobs, follow each run in the logs and manage users, with
  admin and read-only viewer accounts. Everything is also available over a REST
  API.

## Requirements

- Python 3.10 or later
- Network access from this server to the servers and buckets your jobs use

## Install

Create a folder for the agent and install it into a virtual environment there:

```bash
mkdir fileflow && cd fileflow
python3 -m venv venv
. venv/bin/activate
pip install fileflow_agent
```

## Quick start

This example moves CSV files between two local folders, so you can try FileFlow
without connecting to a server.

**1. Create a job file.** In your `fileflow` folder, create the folder the job
reads from, and a `configs` folder for the job file:

```bash
mkdir -p incoming configs
```

Then save this as `configs/jobs.yaml`:

```yaml
jobs:
  - job_id: csv_to_archive
    schedule: "*/5 * * * *"        # every 5 minutes
    source:
      type: local
      path: incoming               # relative paths start from the fileflow folder
      file_pattern: "*.csv"
    destination:
      type: local
      path: archive                # created on the first transfer
```

**2. Choose the admin password** (recommended). Create a file named `.env` in
the same folder:

```bash
ADMIN_USERNAME=admin
ADMIN_PASSWORD=choose-a-strong-password
```

This only applies on the first start, when the admin account is created.
Without it, the admin password is `admin123`.

**3. Start the agent** from the `fileflow` folder:

```bash
python -m fileflow_agent.main --config configs/jobs.yaml --port 8000
```

**4. Open the dashboard** at `http://<server>:8000` and sign in as `admin`. If
you didn't set a password in step 2, change it now: click the key icon at the
top right.

**5. Run the job.** Put a `.csv` file in `incoming`, then click **Run now** on
the job in **Configuration**, or wait for the schedule. The file appears in
`archive`, and in **Overview** under Recent transfers. Run it again and the
file is skipped as a duplicate.

## Command-line options

```bash
python -m fileflow_agent.main [--config PATH] [--host HOST] [--port PORT]
```

| Option | Default | Meaning |
|---|---|---|
| `--config` | `configs/jobs.yaml` | The job file. The dashboard saves its changes here. |
| `--host` | `0.0.0.0` | Address the dashboard listens on. Use `127.0.0.1` to allow only this machine. |
| `--port` | `8000` | Dashboard and API port |

Always start the agent from its folder. It reads `.env` from the folder it is
started in and creates its data and logs there:

```
fileflow/
├── .env                 your settings (optional)
├── configs/
│   ├── jobs.yaml        your jobs
│   ├── jobs.yaml.bak    the previous version, kept on every save
│   └── scripts/         scripts pasted into the dashboard
├── data/
│   ├── tracking.db      transfer history and user accounts
│   └── .auth_secret     sign-in signing key, generated on first start
└── logs/
    └── fileflow.log     rotated at 10 MB, 5 files kept
```

Back up `data/`. It holds your user accounts and the transfer history that
duplicate detection relies on.

## Run it as a service

On Linux, run the agent with systemd so it starts at boot and restarts if it
stops. This example assumes the agent is in `/opt/fileflow` and runs as a
`fileflow` user that owns that folder.

Save this as `/etc/systemd/system/fileflow.service`:

```ini
[Unit]
Description=FileFlow Agent
After=network-online.target
Wants=network-online.target

[Service]
User=fileflow
WorkingDirectory=/opt/fileflow
ExecStart=/opt/fileflow/venv/bin/python -m fileflow_agent.main --config configs/jobs.yaml --port 8000
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Then:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now fileflow
sudo journalctl -u fileflow -f      # follow its output
```

## Configure jobs

You can write `configs/jobs.yaml` by hand or build jobs in the dashboard under
**Configuration**. Saving in the dashboard validates the file and reloads the
schedule without a restart. If you edit the file by hand, restart the agent.

This example shows every option:

```yaml
jobs:
  - job_id: orders_to_s3              # unique: letters, numbers, . - _
    enabled: true                     # false = paused
    schedule: "*/15 * * * *"          # cron: minute hour day month weekday
    path_timezone: Asia/Dhaka         # timezone for dates in paths (default UTC)

    source:
      type: sftp                      # local | sftp | ftp | scp | s3
      path: "/outgoing/%Y-%m-%d"      # dates are filled in on every run
      file_pattern: "*.csv"           # glob, or a regex with re: in front
      connection:
        host: sftp.example.com
        port: 22
        username: fileflow
        key_file: /home/fileflow/.ssh/id_ed25519
      post_transfer_action: move      # none (default) | move | delete
      move_to: /outgoing/sent         # needed for move
      time_filter:                    # optional: only pick recent files
        enabled: true
        mode: last                    # last | before | range
        value: 2
        unit: hours                   # minutes | hours | days
        timezone: Asia/Dhaka

    destination:
      type: s3
      bucket: my-bucket
      path: orders/%Y/%m
      connection:
        region: eu-west-1

    processing:
      enabled: true
      steps: [compress]               # run in order, see the list below

    verification:
      method: checksum_match          # file_exists | size_match (default) | checksum_match

    backup:
      enabled: true
      location: /var/backups/fileflow
      retention_days: 30

    notifications:
      notify_on: [warning, error]     # success | warning | error | info
      slack:
        enabled: true
        channel: data-alerts
      email:
        enabled: true
        to: [ops-team]
```

Only `job_id`, `schedule`, `source` and `destination` are required.

### Connections

| `type` | Connection settings |
|---|---|
| `local` | None. `path` is a folder on this server. |
| `sftp`, `scp` | `host`, `port` (22), `username`, and `password` or `key_file`. With neither, your SSH agent and the keys in `~/.ssh` are tried. SCP needs a POSIX shell on the remote server. |
| `ftp` | `host`, `port` (21), `username` (blank for anonymous) and `password`. Add `tls: true` for FTPS. |
| `s3` | `bucket` (or a path starting `s3://bucket/`). Optional `region`, `access_key`, `secret_key`, and `endpoint_url` for MinIO, DigitalOcean Spaces and other S3-compatible stores. Without keys, FileFlow uses `AWS_ACCESS_KEY` / `AWS_SECRET_KEY` from `.env`, then the standard AWS credentials (environment, `~/.aws`, IAM role). Set `recursive: true` on an S3 source to include subfolders. |
| `hdfs` | Not working in this version. |

### Processing steps

| Step | Effect |
|---|---|
| `compress` | Gzip the file (`.gz`) |
| `decompress` | Unpack a `.gz` file |
| `zip` | Put the file in a `.zip` archive |
| `compress_bz2` | Bzip2 the file (`.bz2`) |
| `rename` | Put the job ID in front of the file name |
| `timestamp` | Put the date (`YYYYMMDD_`) in front of the file name |
| `bash_script:/path/to/script.sh` | Run your script on this server. It gets the file path as `$1`. |

Steps work on a copy. The source file is never changed.

### More options

- **Dates in paths:** `source.path`, `source.move_to` and `destination.path`
  accept `%Y`, `%m`, `%d`, `%H` and other strftime codes, using the job's
  `path_timezone`. Quote any path that starts with `%`.
- **Fixed GMT offsets:** use `Etc/GMT-6` for GMT+6. The sign is reversed in
  these names. The dashboard lists them by offset and handles this for you.
- **Time filter:** `last` picks files from the last `value` `unit`, `before`
  picks files older than that, and `range` takes `start` and `end`
  (`"2026-11-05 10:00:00"`). Set `timestamp` to `created`, `modified` or
  `created_or_modified` (the default). SFTP and most FTP servers only report
  the modified time.
- **Script on the destination:** `destination.post_upload_script:
  /path/on/server.sh` runs on SFTP, SCP and local destinations after each
  verified upload, with the uploaded file's path as `$1`. It has a 5-minute
  limit.
- **Duplicates:** a file with the same name and size (then checksum) as an
  earlier transfer for the same job is skipped.
- **Unverified uploads:** if an upload can't be confirmed, it is logged as a
  warning and the source file is left alone.

## Settings

Put these in `.env` in the agent's folder, or set them as environment
variables. All are optional.

| Variable | Default | Purpose |
|---|---|---|
| `ADMIN_USERNAME` | `admin` | Super admin account, created on the first start only |
| `ADMIN_PASSWORD` | `admin123` | Its password on the first start. Change it after signing in. |
| `ADMIN_RESET_PASSWORD` | unset | Set to `true` for one start to reset the super admin's password to `ADMIN_PASSWORD`, then remove it |
| `VIEWER_USERNAME` / `VIEWER_PASSWORD` | unset | Also create a read-only account on the first start |
| `AUTH_SECRET_KEY` | generated | Key that signs sign-ins. Leave it unset to use the generated `data/.auth_secret`. |
| `AUTH_TOKEN_TTL_HOURS` | `8` | How long a sign-in lasts |
| `SQLITE_DB_PATH` | `data/tracking.db` | Transfer history and user accounts |
| `LOG_LEVEL` | `INFO` | `DEBUG`, `INFO`, `WARNING` or `ERROR` |
| `AWS_ACCESS_KEY` / `AWS_SECRET_KEY` | unset | S3 keys for jobs that don't set their own |
| `AWS_REGION` | `us-east-1` | S3 region for jobs that don't set their own |
| `ALERT_SLACK_URL` | `http://localhost:5005/alert` | Your Slack alert service |
| `ALERT_EMAIL_URL` | `http://localhost:5006/alert/email` | Your e-mail alert service |

Alerts are sent as JSON to those URLs: `{message, type, channel}` for Slack and
`{message, type, subject, to}` for e-mail. Point them at a service that
delivers the message. A job can override them with `url:` under `slack` or
`email`.

## Users and access

| Access | Can do |
|---|---|
| Super admin | Everything, including adding and removing admins. There is exactly one. |
| Admin | Edit, run, pause and resume jobs; add viewers, reset their passwords, revoke access |
| Viewer | Read only. Passwords and keys are hidden. |

Manage accounts in the dashboard under **Users & access**. Revoking someone
signs them out at once.

## API

Everything in the dashboard is also available over HTTP. Sign in to get a
token, then send it with each request:

```bash
TOKEN=$(curl -s -X POST http://localhost:8000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"your-password"}' \
  | python3 -c 'import sys, json; print(json.load(sys.stdin)["token"])')

curl -X POST -H "Authorization: Bearer $TOKEN" http://localhost:8000/api/jobs/csv_to_archive/run
curl -X POST -H "Authorization: Bearer $TOKEN" http://localhost:8000/api/jobs/csv_to_archive/pause
curl -X POST -H "Authorization: Bearer $TOKEN" http://localhost:8000/api/jobs/csv_to_archive/resume
curl -H "Authorization: Bearer $TOKEN" "http://localhost:8000/transfers?job_id=csv_to_archive"
```

The full endpoint list is in the
[project README](https://github.com/emoncse/fileflow#api).

## Upgrading

```bash
pip install -U fileflow_agent
```

Then restart the agent. Your jobs, history and accounts are kept.

**Coming from 0.5.x:** the `fileflow init` and `fileflow start` commands were
removed. Go to the folder you created with `fileflow init` and start the agent
with `python -m fileflow_agent.main --config configs/jobs.yaml --port 7345`.
It uses the same `configs/`, `data/` and `logs/` folders. HDFS jobs don't
work in this version (see the note at the top).

## Troubleshooting

- **Locked out of the admin account:** set `ADMIN_RESET_PASSWORD=true` and a
  new `ADMIN_PASSWORD` in `.env`, restart, sign in, then remove
  `ADMIN_RESET_PASSWORD`.
- **A job doesn't run:** check that it is enabled, then open **System logs**
  and select the job. Each run is listed with its result and errors.
- **Port already in use:** start with a different `--port`.

## Links

- Source code and full documentation: https://github.com/emoncse/fileflow
- Report a problem: https://github.com/emoncse/fileflow/issues
- License: MIT
