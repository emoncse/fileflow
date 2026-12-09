from typing import List, Dict, Any, Optional, Tuple

import boto3
from botocore.exceptions import ClientError

from fileflow_agent.connectors.base import SourceConnector, DestinationConnector
from fileflow_agent.logging.logger import get_logger
from fileflow_agent.config.settings import load_settings
from fileflow_agent.utils.pattern import match_pattern

logger = get_logger("fileflow_agent.connectors.s3")


class _S3Client:
    """Shared S3 client setup and path handling.

    Credentials: per-job connection (access_key / secret_key / region / endpoint_url),
    then AWS_* from .env, then boto3's default chain (env vars, ~/.aws, IAM role).
    endpoint_url is for S3-compatible storage such as MinIO.

    Paths are either s3://bucket/key or a key inside the configured 'bucket'.
    """

    def __init__(self, config: Dict[str, Any]):
        super().__init__(config)
        conn = config.get('connection') or {}
        settings = load_settings()
        self.bucket = config.get('bucket') or conn.get('bucket')
        self.s3_client = boto3.client(
            's3',
            aws_access_key_id=conn.get('access_key') or settings.aws_access_key or None,
            aws_secret_access_key=conn.get('secret_key') or settings.aws_secret_key or None,
            region_name=conn.get('region') or settings.aws_region or None,
            endpoint_url=conn.get('endpoint_url') or None,
        )

    def _split(self, path: str) -> Tuple[str, str]:
        if path.startswith('s3://'):
            bucket, _, key = path[len('s3://'):].partition('/')
            return bucket, key
        if not self.bucket:
            raise ValueError(f"No S3 bucket configured for path {path!r} — set 'bucket' on the job")
        return self.bucket, path.lstrip('/')


def _is_not_found(e: ClientError) -> bool:
    return e.response.get('Error', {}).get('Code') in ('404', 'NoSuchKey', 'NotFound')


class S3SourceConnector(_S3Client, SourceConnector):

    def list_files(self, path: str, pattern: Optional[str] = None) -> List[Dict[str, Any]]:
        bucket, prefix = self._split(path)
        if prefix and not prefix.endswith('/'):
            prefix += '/'
        logger.info(f"Listing S3 files: s3://{bucket}/{prefix}{' (including subfolders)' if self.config.get('recursive') else ''}")

        results = []
        paginator = self.s3_client.get_paginator('list_objects_v2')
        # Delimiter='/' keeps the listing to this "folder" only, like the other connectors;
        # with recursive, subfolders are included and file_name keeps the relative path (e.g. "1/part-0.parquet")
        recursive = bool(self.config.get('recursive'))
        list_args = {'Bucket': bucket, 'Prefix': prefix, **({} if recursive else {'Delimiter': '/'})}
        for page in paginator.paginate(**list_args):
            for obj in page.get('Contents', []):
                name = obj['Key'][len(prefix):]
                if not name or name.endswith('/') or not match_pattern(name, pattern):
                    continue  # empty name / trailing slash = folder marker objects
                # Objects are immutable — LastModified is when this object was written,
                # i.e. its creation time (an overwrite creates a new object).
                written = obj['LastModified'].timestamp()
                results.append({
                    'file_name': name,
                    'file_size': obj['Size'],
                    'path': f"s3://{bucket}/{obj['Key']}",
                    'created': written,
                    'modified': written,
                })
        logger.info(f"Found {len(results)} file(s) in s3://{bucket}/{prefix}")
        return results

    def download_file(self, remote_path: str, local_path: str) -> None:
        bucket, key = self._split(remote_path)
        logger.info(f"Downloading S3 file: s3://{bucket}/{key} -> {local_path}")
        self.s3_client.download_file(bucket, key, local_path)

    def get_metadata(self, remote_path: str) -> Dict[str, Any]:
        bucket, key = self._split(remote_path)
        head = self.s3_client.head_object(Bucket=bucket, Key=key)
        return {'size': head['ContentLength'], 'mtime': head['LastModified'].timestamp()}

    def delete_file(self, remote_path: str) -> None:
        bucket, key = self._split(remote_path)
        self.s3_client.delete_object(Bucket=bucket, Key=key)

    def move_file(self, remote_path: str, target_dir: str) -> str:
        """S3 has no rename: copy to target_dir (a prefix, or s3://bucket/prefix), then delete."""
        bucket, key = self._split(remote_path)
        target_bucket, target_prefix = self._split(target_dir)
        target_key = f"{target_prefix.rstrip('/')}/{key.rsplit('/', 1)[-1]}".lstrip('/')
        # Managed copy: handles objects over 5 GB via multipart
        self.s3_client.copy({'Bucket': bucket, 'Key': key}, target_bucket, target_key)
        self.s3_client.delete_object(Bucket=bucket, Key=key)
        return f"s3://{target_bucket}/{target_key}"


class S3DestinationConnector(_S3Client, DestinationConnector):

    def upload_file(self, local_path: str, remote_path: str) -> None:
        bucket, key = self._split(remote_path)
        logger.info(f"Uploading file to S3: {local_path} -> s3://{bucket}/{key}")
        self.s3_client.upload_file(local_path, bucket, key)

    def create_directories(self, path: str) -> None:
        pass  # S3 has no directories; key prefixes are created implicitly on upload

    def verify_file(self, remote_path: str, expected_size: int, expected_checksum: Optional[str] = None) -> bool:
        bucket, key = self._split(remote_path)
        try:
            head = self.s3_client.head_object(Bucket=bucket, Key=key)
        except ClientError as e:
            if _is_not_found(e):
                logger.warning(f"Verify failed: s3://{bucket}/{key} not found")
                return False
            raise
        # expected_size == -1 means file_exists mode — just confirm presence
        if expected_size == -1:
            return True
        match = head['ContentLength'] == expected_size
        logger.debug(
            f"Verify s3://{bucket}/{key} — expected={expected_size}, "
            f"actual={head['ContentLength']}, match={match}"
        )
        return match
