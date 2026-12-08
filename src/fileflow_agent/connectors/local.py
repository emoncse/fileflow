import os
import shutil
import subprocess
from fileflow_agent.utils.pattern import match_pattern
from typing import List, Dict, Any, Optional, Tuple
from fileflow_agent.connectors.base import SourceConnector, DestinationConnector
from fileflow_agent.logging.logger import get_logger

logger = get_logger("fileflow_agent.connectors.local")

class LocalSourceConnector(SourceConnector):
    def list_files(self, path: str, pattern: Optional[str] = None) -> List[Dict[str, Any]]:
        logger.debug(f"Listing files in local path: {path} with pattern: {pattern}")
        files = []
        if not os.path.exists(path) or not os.path.isdir(path):
            logger.warning(f"Source path {path} does not exist or is not a directory")
            return files
            
        for file_name in os.listdir(path):
            if not match_pattern(file_name, pattern):
                continue
            
            full_path = os.path.join(path, file_name)
            if os.path.isfile(full_path):
                st = os.stat(full_path)
                files.append({
                    "file_name": file_name,
                    "file_size": st.st_size,
                    "path": full_path,
                    # Birth time where the OS exposes it (macOS/BSD, Windows on Python 3.12+);
                    # Linux doesn't via os.stat. st_ctime is deliberately not used.
                    "created": getattr(st, "st_birthtime", None),
                    "modified": st.st_mtime,
                })
        return files

    def download_file(self, remote_path: str, local_path: str) -> None:
        logger.debug(f"Copying local file {remote_path} to {local_path}")
        # Ensure the destination directory exists
        os.makedirs(os.path.dirname(local_path), exist_ok=True)
        shutil.copy2(remote_path, local_path)

    def get_metadata(self, remote_path: str) -> Dict[str, Any]:
        if not os.path.exists(remote_path):
            raise FileNotFoundError(f"File {remote_path} not found")
            
        stat = os.stat(remote_path)
        return {
            "size": stat.st_size,
            "mtime": stat.st_mtime
        }

    def delete_file(self, remote_path: str) -> None:
        os.remove(remote_path)

    def move_file(self, remote_path: str, target_dir: str) -> str:
        os.makedirs(target_dir, exist_ok=True)
        new_path = os.path.join(target_dir, os.path.basename(remote_path))
        shutil.move(remote_path, new_path)
        return new_path

class LocalDestinationConnector(DestinationConnector):
    def upload_file(self, local_path: str, remote_path: str) -> None:
        logger.debug(f"Copying file {local_path} to {remote_path}")
        self.create_directories(os.path.dirname(remote_path))
        shutil.copy2(local_path, remote_path)

    def create_directories(self, path: str) -> None:
        if path:
            os.makedirs(path, exist_ok=True)

    def run_script(self, script_path: str, file_path: str, timeout: int) -> Tuple[int, str, str]:
        try:
            result = subprocess.run(['bash', script_path, file_path], capture_output=True, text=True, timeout=timeout)
        except subprocess.TimeoutExpired:
            raise TimeoutError(f"Script '{script_path}' timed out after {timeout} seconds")
        return result.returncode, result.stdout, result.stderr

    def verify_file(self, remote_path: str, expected_size: int, expected_checksum: Optional[str] = None) -> bool:
        if not os.path.exists(remote_path):
            logger.error(f"Verification failed: {remote_path} does not exist")
            return False
            
        actual_size = os.path.getsize(remote_path)
        if actual_size != expected_size:
            logger.error(f"Verification failed for {remote_path}: expected size {expected_size}, got {actual_size}")
            return False
            
        # Checksum validation is optional and usually done by the orchestrator
        return True
