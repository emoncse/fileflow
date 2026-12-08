import os
import shlex
import time
from contextlib import contextmanager
from typing import List, Dict, Any, Optional, Iterator, Tuple

import paramiko
from scp import SCPClient

from fileflow_agent.connectors.base import SourceConnector, DestinationConnector
from fileflow_agent.connectors.sftp import create_ssh_client, run_ssh_script
from fileflow_agent.logging.logger import get_logger
from fileflow_agent.utils.pattern import match_pattern

logger = get_logger("fileflow_agent.connectors.scp")


class RemoteCommandError(RuntimeError):
    pass


@contextmanager
def _ssh_session(conn: Dict[str, Any]) -> Iterator[paramiko.SSHClient]:
    """SSH session for SCP. Auth is the same as SFTP (password / key_file / agent / default keys)."""
    ssh = create_ssh_client(conn, protocol='SCP')
    try:
        yield ssh
    finally:
        ssh.close()


def _run(ssh: paramiko.SSHClient, command: str) -> str:
    """Run a remote shell command and return stdout; raise RemoteCommandError on non-zero exit."""
    _, stdout, stderr = ssh.exec_command(command)
    out = stdout.read().decode('utf-8', errors='replace')
    err = stderr.read().decode('utf-8', errors='replace').strip()
    status = stdout.channel.recv_exit_status()
    if status != 0:
        raise RemoteCommandError(f"`{command}` exited with {status}: {err}")
    return out


def _parse_ls_line(line: str) -> Optional[Tuple[str, int, str]]:
    """Parse one `ls -ln` line into (type_char, size, name); None for lines that aren't entries.

    Format: perms links uid gid size month day time|year name
    """
    fields = line.split(None, 8)
    if len(fields) < 9:
        return None  # e.g. the leading "total N" line
    try:
        return fields[0][0], int(fields[4]), fields[8]
    except ValueError:
        return None


def _remote_size(ssh: paramiko.SSHClient, remote_path: str) -> int:
    """Size of a remote regular file; raises RemoteCommandError if it doesn't exist."""
    out = _run(ssh, f"LC_ALL=C ls -lnd -- {shlex.quote(remote_path)}")
    parsed = _parse_ls_line(out.strip())
    if not parsed or parsed[0] != '-':
        raise RemoteCommandError(f"{remote_path} is not a regular file")
    return parsed[1]


def _join(path: str, name: str) -> str:
    return f"{path.rstrip('/')}/{name}"


# stat output "size birth mtime path" — GNU coreutils (Linux) first, then BSD/macOS.
# GNU prints birth as 0 or '-' when the filesystem/kernel doesn't report it.
_STAT_COMMANDS = ("stat -c '%s %W %Y %n'", "stat -f '%z %B %m %N'")


def _epoch_or_none(value: str) -> Optional[float]:
    try:
        ts = float(value)
    except ValueError:
        return None
    return ts if ts > 0 else None


def _list_with_stat(ssh: paramiko.SSHClient, path: str) -> Optional[List[Tuple[str, int, Optional[float], Optional[float]]]]:
    """(name, size, created, modified) for regular files via find + stat; None if no stat variant works."""
    listing_path = shlex.quote(path.rstrip('/') + '/')
    for stat_cmd in _STAT_COMMANDS:
        try:
            out = _run(ssh, f"LC_ALL=C find {listing_path} -mindepth 1 -maxdepth 1 -type f -exec {stat_cmd} {{}} +")
            results = []
            for line in out.splitlines():
                size, birth, mtime, full_path = line.split(' ', 3)
                results.append((full_path.rsplit('/', 1)[-1], int(size), _epoch_or_none(birth), float(mtime)))
            return results
        except (RemoteCommandError, ValueError):
            continue  # not this stat dialect (or path missing) — try the next
    return None


class SCPSourceConnector(SourceConnector):

    def list_files(self, path: str, pattern: Optional[str] = None) -> List[Dict[str, Any]]:
        conn = self.config.get('connection', {})
        host = conn.get('host', 'unknown_host')
        logger.info(f"Listing files on SCP server: {host} at {path}")

        with _ssh_session(conn) as ssh:
            entries = _list_with_stat(ssh, path)
            if entries is None:
                # No usable stat (e.g. minimal shells): plain listing, without timestamps.
                # Trailing slash so a symlinked directory lists its contents
                listing_path = path.rstrip('/') + '/'
                try:
                    out = _run(ssh, f"LC_ALL=C ls -lnA -- {shlex.quote(listing_path)}")
                except RemoteCommandError as e:
                    logger.warning(f"Source path {path} on {host} could not be listed: {e}")
                    return []
                entries = [
                    (name, size, None, None)
                    for type_char, size, name in filter(None, map(_parse_ls_line, out.splitlines()))
                    if type_char == '-'  # regular files only, like the SFTP connector
                ]

        results = [
            {'file_name': name, 'file_size': size, 'path': _join(path, name), 'created': created, 'modified': modified}
            for name, size, created, modified in entries
            if match_pattern(name, pattern)
        ]
        logger.info(f"Found {len(results)} file(s) on {host}:{path}")
        return results

    def download_file(self, remote_path: str, local_path: str) -> None:
        conn = self.config.get('connection', {})
        host = conn.get('host', 'unknown_host')
        logger.info(f"Downloading {remote_path} from SCP server: {host}")
        with _ssh_session(conn) as ssh, SCPClient(ssh.get_transport()) as scp:
            scp.get(remote_path, local_path)
        logger.info(f"Downloaded {remote_path} -> {local_path}")

    def get_metadata(self, remote_path: str) -> Dict[str, Any]:
        conn = self.config.get('connection', {})
        with _ssh_session(conn) as ssh:
            return {'size': _remote_size(ssh, remote_path), 'mtime': None}

    def delete_file(self, remote_path: str) -> None:
        with _ssh_session(self.config.get('connection', {})) as ssh:
            _run(ssh, f"rm -- {shlex.quote(remote_path)}")

    def move_file(self, remote_path: str, target_dir: str) -> str:
        new_path = _join(target_dir, os.path.basename(remote_path))
        with _ssh_session(self.config.get('connection', {})) as ssh:
            _run(ssh, f"mkdir -p -- {shlex.quote(target_dir)} && mv -f -- {shlex.quote(remote_path)} {shlex.quote(new_path)}")
        return new_path


class SCPDestinationConnector(DestinationConnector):

    def upload_file(self, local_path: str, remote_path: str) -> None:
        conn = self.config.get('connection', {})
        host = conn.get('host', 'unknown_host')
        logger.info(f"Uploading file to SCP server: {host} at {remote_path}")

        with _ssh_session(conn) as ssh:
            remote_dir = os.path.dirname(remote_path)
            if remote_dir:
                _run(ssh, f"mkdir -p -- {shlex.quote(remote_dir)}")
            with SCPClient(ssh.get_transport()) as scp:
                scp.put(local_path, remote_path)
        logger.info(f"Successfully uploaded {os.path.basename(local_path)} -> {host}:{remote_path}")

    def create_directories(self, path: str) -> None:
        conn = self.config.get('connection', {})
        with _ssh_session(conn) as ssh:
            _run(ssh, f"mkdir -p -- {shlex.quote(path)}")

    def run_script(self, script_path: str, file_path: str, timeout: int) -> Tuple[int, str, str]:
        return run_ssh_script(self.config.get('connection', {}), script_path, file_path, timeout, protocol='SCP')

    def verify_file(self, remote_path: str, expected_size: int, expected_checksum: Optional[str] = None) -> bool:
        """Verify the uploaded file exists (and optionally matches expected size).

        Retries up to 3 times with a 2-second sleep, mirroring the SFTP connector.
        """
        conn = self.config.get('connection', {})
        host = conn.get('host', 'unknown_host')

        max_attempts = 3
        for attempt in range(1, max_attempts + 1):
            try:
                with _ssh_session(conn) as ssh:
                    actual_size = _remote_size(ssh, remote_path)
            except RemoteCommandError as e:
                if attempt < max_attempts:
                    logger.warning(
                        f"Verify attempt {attempt}/{max_attempts}: {remote_path} not yet visible on "
                        f"{host} — retrying in 2s…"
                    )
                    time.sleep(2)
                    continue
                logger.warning(f"Verify failed after {max_attempts} attempts on {host}: {e}")
                return False

            # expected_size == -1 means file_exists mode — just confirm presence
            if expected_size == -1:
                logger.info(f"Verify EXISTS {host}:{remote_path} — OK (attempt {attempt})")
                return True
            match = actual_size == expected_size
            logger.debug(
                f"Verify {host}:{remote_path} — expected={expected_size}, "
                f"actual={actual_size}, match={match} (attempt {attempt})"
            )
            return match

        return False  # unreachable, but satisfies type checker
