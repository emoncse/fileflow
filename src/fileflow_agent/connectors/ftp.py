import ftplib
import os
import time
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional, Iterator, Tuple

from fileflow_agent.connectors.base import SourceConnector, DestinationConnector
from fileflow_agent.logging.logger import get_logger
from fileflow_agent.utils.pattern import match_pattern

logger = get_logger("fileflow_agent.connectors.ftp")

FTP_TIMEOUT_SECONDS = 30


def _as_bool(value: Any) -> bool:
    if isinstance(value, str):
        return value.strip().lower() in ('1', 'true', 'yes', 'on')
    return bool(value)


def _create_ftp_connection(conn: Dict[str, Any]) -> ftplib.FTP:
    """Creates an FTP (or FTPS) connection in passive, binary mode.

    Connection config keys:
      host, port (default 21), username, password — anonymous login if no username
      tls — true for explicit FTPS (AUTH TLS); the data channel is encrypted too
    """
    host = conn.get('host', 'localhost')
    port = int(conn.get('port', 21))
    username = conn.get('username') or 'anonymous'
    password = conn.get('password') or ''
    use_tls = _as_bool(conn.get('tls', False))

    protocol = 'FTPS' if use_tls else 'FTP'
    logger.info(f"Connecting to {protocol} {username}@{host}:{port}")

    ftp = ftplib.FTP_TLS(timeout=FTP_TIMEOUT_SECONDS) if use_tls else ftplib.FTP(timeout=FTP_TIMEOUT_SECONDS)
    try:
        ftp.connect(host, port)
        ftp.login(username, password)  # FTP_TLS.login() issues AUTH TLS first
        if use_tls:
            ftp.prot_p()
        ftp.set_pasv(True)
        ftp.voidcmd('TYPE I')  # binary mode; also required by most servers for SIZE
    except ftplib.error_perm as e:
        logger.error(
            f"{protocol} login failed for {username}@{host}:{port}. "
            f"Check username / password. Detail: {e}"
        )
        ftp.close()
        raise
    except ftplib.all_errors as e:
        logger.error(f"{protocol} error connecting to {host}:{port}: {e}")
        ftp.close()
        raise

    logger.info(f"{protocol} connection established: {username}@{host}:{port}")
    return ftp


@contextmanager
def _ftp_session(conn: Dict[str, Any]) -> Iterator[ftplib.FTP]:
    ftp = _create_ftp_connection(conn)
    try:
        yield ftp
    finally:
        try:
            ftp.quit()
        except ftplib.all_errors:
            ftp.close()


def _join(path: str, name: str) -> str:
    return f"{path.rstrip('/')}/{name}"


def _parse_ftp_time(value: Optional[str]) -> Optional[float]:
    """Parse an RFC 3659 time-val (YYYYMMDDHHMMSS[.sss], always UTC) to epoch seconds."""
    try:
        return datetime.strptime(value[:14], '%Y%m%d%H%M%S').replace(tzinfo=timezone.utc).timestamp()
    except (TypeError, ValueError):
        return None


def _mdtm(ftp: ftplib.FTP, remote_path: str) -> Optional[float]:
    """Last-modified time via MDTM ("213 YYYYMMDDHHMMSS"), or None if unsupported."""
    try:
        return _parse_ftp_time(ftp.sendcmd(f"MDTM {remote_path}").split()[1])
    except (ftplib.error_perm, IndexError):
        return None


def _list_regular_files(ftp: ftplib.FTP, path: str) -> List[Tuple[str, int, Optional[float], Optional[float]]]:
    """Return (name, size, created, modified) for each regular file in path.

    Uses MLSD when the server supports it ('create' is an optional fact few servers send),
    otherwise falls back to NLST + SIZE + MDTM (SIZE fails for directories, so those are skipped).
    """
    try:
        return [
            (name, int(facts.get('size', 0)), _parse_ftp_time(facts.get('create')), _parse_ftp_time(facts.get('modify')))
            for name, facts in ftp.mlsd(path, facts=['type', 'size', 'modify', 'create'])
            if facts.get('type', '').lower() == 'file'
        ]
    except ftplib.error_perm:
        pass  # MLSD not supported (500/502) — fall back below

    try:
        entries = ftp.nlst(path)
    except ftplib.error_perm as e:
        # Many servers answer "550 No files found" for an empty directory
        logger.warning(f"Could not list {path}: {e}")
        return []

    ftp.voidcmd('TYPE I')  # nlst() leaves the session in ASCII mode, where servers refuse SIZE
    results = []
    for entry in entries:
        name = entry.rstrip('/').rsplit('/', 1)[-1]  # some servers return full paths
        if name in ('', '.', '..'):
            continue
        full_path = _join(path, name)
        try:
            size = ftp.size(full_path)
        except ftplib.error_perm:
            continue  # directory, or not a file we can read
        results.append((name, size or 0, None, _mdtm(ftp, full_path)))
    return results


def _ensure_remote_dir(ftp: ftplib.FTP, path: str) -> None:
    """Recursively create remote directory path (like mkdir -p)."""
    parts = [p for p in path.strip('/').split('/') if p]
    current = '/' if path.startswith('/') else ''
    for part in parts:
        current = f"{current.rstrip('/')}/{part}" if current else part
        try:
            ftp.mkd(current)
            logger.debug(f"Created remote directory: {current}")
        except ftplib.error_perm:
            pass  # already exists (a real permission problem surfaces on STOR)


class FTPSourceConnector(SourceConnector):

    def list_files(self, path: str, pattern: Optional[str] = None) -> List[Dict[str, Any]]:
        conn = self.config.get('connection', {})
        host = conn.get('host', 'unknown_host')
        logger.info(f"Listing files on FTP server: {host} at {path}")

        with _ftp_session(conn) as ftp:
            results = [
                {'file_name': name, 'file_size': size, 'path': _join(path, name),
                 'created': created, 'modified': modified}
                for name, size, created, modified in _list_regular_files(ftp, path)
                if match_pattern(name, pattern)
            ]
        logger.info(f"Found {len(results)} file(s) on {host}:{path}")
        return results

    def download_file(self, remote_path: str, local_path: str) -> None:
        conn = self.config.get('connection', {})
        host = conn.get('host', 'unknown_host')
        logger.info(f"Downloading {remote_path} from FTP server: {host}")
        with _ftp_session(conn) as ftp, open(local_path, 'wb') as f:
            ftp.retrbinary(f"RETR {remote_path}", f.write)
        logger.info(f"Downloaded {remote_path} -> {local_path}")

    def get_metadata(self, remote_path: str) -> Dict[str, Any]:
        conn = self.config.get('connection', {})
        with _ftp_session(conn) as ftp:
            return {'size': ftp.size(remote_path), 'mtime': _mdtm(ftp, remote_path)}

    def delete_file(self, remote_path: str) -> None:
        with _ftp_session(self.config.get('connection', {})) as ftp:
            ftp.delete(remote_path)

    def move_file(self, remote_path: str, target_dir: str) -> str:
        with _ftp_session(self.config.get('connection', {})) as ftp:
            _ensure_remote_dir(ftp, target_dir)
            new_path = _join(target_dir, os.path.basename(remote_path))
            try:
                ftp.rename(remote_path, new_path)
            except ftplib.error_perm:
                # Some servers refuse to rename over an existing file — replace it, like SFTP/SCP do
                ftp.delete(new_path)
                ftp.rename(remote_path, new_path)
            return new_path


class FTPDestinationConnector(DestinationConnector):

    def upload_file(self, local_path: str, remote_path: str) -> None:
        conn = self.config.get('connection', {})
        host = conn.get('host', 'unknown_host')
        logger.info(f"Uploading file to FTP server: {host} at {remote_path}")

        with _ftp_session(conn) as ftp:
            remote_dir = os.path.dirname(remote_path)
            if remote_dir:
                _ensure_remote_dir(ftp, remote_dir)
            with open(local_path, 'rb') as f:
                ftp.storbinary(f"STOR {remote_path}", f)
        logger.info(f"Successfully uploaded {os.path.basename(local_path)} -> {host}:{remote_path}")

    def create_directories(self, path: str) -> None:
        conn = self.config.get('connection', {})
        with _ftp_session(conn) as ftp:
            _ensure_remote_dir(ftp, path)

    def verify_file(self, remote_path: str, expected_size: int, expected_checksum: Optional[str] = None) -> bool:
        """Verify the uploaded file exists (and optionally matches expected size).

        Retries up to 3 times with a 2-second sleep, mirroring the SFTP connector,
        for servers where a fresh upload isn't immediately visible.
        """
        conn = self.config.get('connection', {})
        host = conn.get('host', 'unknown_host')

        max_attempts = 3
        for attempt in range(1, max_attempts + 1):
            try:
                with _ftp_session(conn) as ftp:
                    actual_size = ftp.size(remote_path)
            except ftplib.error_perm:
                if attempt < max_attempts:
                    logger.warning(
                        f"Verify attempt {attempt}/{max_attempts}: {remote_path} not yet visible on "
                        f"{host} — retrying in 2s…"
                    )
                    time.sleep(2)
                    continue
                logger.warning(f"Verify failed after {max_attempts} attempts: {remote_path} not found on {host}")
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
