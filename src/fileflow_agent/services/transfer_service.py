import os
import tempfile
from typing import Dict, Any, Optional
from fileflow_agent.logging.logger import get_logger
from fileflow_agent.config.models import JobDefinition, ConnectorType, PostTransferAction
from fileflow_agent.connectors.factory import ConnectorFactory
from fileflow_agent.processing.pipeline import ProcessingPipeline
from fileflow_agent.tracking.repository import TrackingRepository, TransferStatus, VerificationStatus
from fileflow_agent.services.verification_service import VerificationService
from fileflow_agent.services.backup_service import BackupService
from fileflow_agent.services.retention_service import RetentionService
from fileflow_agent.utils.checksum import calculate_checksum
from fileflow_agent.utils.time_filter import apply_time_filter
from fileflow_agent.utils.path_template import render_path
from fileflow_agent.services.notification_service import NotificationService, JobRunSummary

logger = get_logger("fileflow_agent.services.transfer_service")

POST_UPLOAD_SCRIPT_TIMEOUT = 300  # seconds, same limit as local pipeline scripts

class TransferService:
    def __init__(self):
        self.repo = TrackingRepository()
        self.processing = ProcessingPipeline()
        self.verification = VerificationService()
        self.backup = BackupService()
        self.retention = RetentionService()
        self.notifications = NotificationService()

    def execute_job(self, job: JobDefinition, app_config: Dict[str, Any] = None):
        """Executes a single job from start to finish."""
        logger.info(f"Starting execution for job: {job.job_id}")
        app_config = app_config or {}
        summary = JobRunSummary(job=job)

        try:
            job = self._resolve_path_dates(job)
            summary.job = job  # alert shows this run's resolved paths

            # Merge per-job connection details into the config so connectors
            # (e.g. SFTP) can read host/port/username from self.config['connection'].
            # 'bucket' and 'recursive' are used by the S3 connectors.
            source_config = {**app_config, 'connection': (job.source.connection or {}), 'bucket': job.source.bucket,
                             'recursive': job.source.recursive}
            dest_config = {**app_config, 'connection': (job.destination.connection or {}), 'bucket': job.destination.bucket}

            source = ConnectorFactory.get_source_connector(job.source.type, source_config)
            dest = ConnectorFactory.get_destination_connector(job.destination.type, dest_config)
            
            files = source.list_files(job.source.path, job.source.file_pattern)
            summary.scanned = len(files)
            # Time filter runs on listing metadata, before anything is downloaded
            files = apply_time_filter(files, job.source.time_filter, job.job_id)
            summary.matched = len(files)

            if not files:
                logger.info(f"No files found for job: {job.job_id} (scanned {summary.scanned})")
            for file_info in files:
                try:
                    self._process_single_file(job, file_info, source, dest, summary)
                except Exception as e:
                    # One bad file shouldn't stop the rest of the run
                    logger.error(f"Unexpected error processing {file_info.get('file_name')}: {e}")
                    summary.failed.append((file_info.get('file_name'), str(e)))
            if files:
                logger.info(
                    f"Job {job.job_id} finished: scanned {summary.scanned}, matched {summary.matched}, "
                    f"transferred {len(summary.transferred)}, skipped {len(summary.skipped)}, failed {len(summary.failed)}"
                )

        except Exception as e:
            logger.error(f"Job execution failed for {job.job_id}: {e}")
            summary.error = str(e)

        self.notifications.notify(summary)

    def _resolve_path_dates(self, job: JobDefinition) -> JobDefinition:
        """Copy of the job with date placeholders (%Y-%m-%d ...) in its paths filled in for this run.
        The scheduler's job keeps the templates, so every run gets that day's folders."""
        tz = job.path_timezone
        source_path = render_path(job.source.path, tz)
        move_to = render_path(job.source.move_to, tz)
        dest_path = render_path(job.destination.path, tz)
        if (source_path, move_to, dest_path) == (job.source.path, job.source.move_to, job.destination.path):
            return job
        logger.info(
            f"[{job.job_id}] Paths for this run ({tz}): source={source_path} destination={dest_path}"
            + (f" move_to={move_to}" if move_to else "")
        )
        return job.model_copy(update={
            'source': job.source.model_copy(update={'path': source_path, 'move_to': move_to}),
            'destination': job.destination.model_copy(update={'path': dest_path}),
        })

    def _process_single_file(self, 
                             job: JobDefinition, 
                             file_info: Dict[str, Any], 
                             source,
                             dest,
                             summary: Optional[JobRunSummary] = None) -> bool:
        """Transfer one file. Returns True if it was uploaded, False if skipped or failed.
        The outcome is also recorded on summary (for the run's alert)."""
        summary = summary or JobRunSummary(job=job)

        file_name = file_info["file_name"]
        file_size = file_info["file_size"]
        remote_source_path = file_info["path"]
        
        logger.info(f"Processing file: {file_name}")
        
        # Pre-compute the expected destination path (based on original filename, before processing).
        # Used for SKIPPED records where we never reach upload, and as the initial value for PENDING.
        expected_dest_path = f"{job.destination.path.rstrip('/')}/{file_name}"
        if job.destination.bucket and job.destination.type == ConnectorType.S3:
            expected_dest_path = f"s3://{job.destination.bucket}/{expected_dest_path.lstrip('/')}"

        # Check database for duplicate BEFORE doing heavy work (checksum might be None here)
        if self.repo.is_duplicate(job.job_id, file_name, file_size, None):
            logger.info(f"File {file_name} skipped as duplicate (size match)")
            self.repo.record_transfer(
                job.job_id, job.source.type.value, remote_source_path,
                job.destination.type.value, expected_dest_path,
                file_name, file_size, None, TransferStatus.SKIPPED
            )
            summary.skipped.append(file_name)
            return False

        with tempfile.TemporaryDirectory() as temp_dir:
            local_download_path = os.path.join(temp_dir, file_name)
            # file_name may include subfolders (recursive S3 listing)
            os.makedirs(os.path.dirname(local_download_path), exist_ok=True)
            
            # 1. Download File
            try:
                source.download_file(remote_source_path, local_download_path)
            except Exception as e:
                logger.error(f"Failed to download {file_name}: {e}")
                summary.failed.append((file_name, f"Download failed: {e}"))
                return False

            # Calculate Checksum
            checksum = calculate_checksum(local_download_path)
            
            # Check duplicate again (with checksum)
            if self.repo.is_duplicate(job.job_id, file_name, file_size, checksum):
                logger.info(f"File {file_name} skipped as duplicate (checksum match)")
                self.repo.record_transfer(
                    job.job_id, job.source.type.value, remote_source_path,
                    job.destination.type.value, expected_dest_path,
                    file_name, file_size, checksum, TransferStatus.SKIPPED
                )
                summary.skipped.append(file_name)
                return False

            # 2. Record Pending Transfer (dest path uses original filename as placeholder;
            #    it will be updated to the real resolved path after upload in step 4).
            transfer_id = self.repo.record_transfer(
                job.job_id, job.source.type.value, remote_source_path,
                job.destination.type.value, expected_dest_path,
                file_name, file_size, checksum, TransferStatus.PENDING
            )

            # 3. Processing Pipeline
            current_local_path = local_download_path
            out_file_name = file_name
            if job.processing and job.processing.enabled:
                try:
                    current_local_path = self.processing.execute_pipeline(
                        job.processing.steps, current_local_path, {"rename_prefix": f"{job.job_id}_"}
                    )
                    out_file_name = os.path.basename(current_local_path)
                except Exception as e:
                    logger.error(f"Processing failed for {file_name}: {e}")
                    self.repo.update_transfer_status(transfer_id, TransferStatus.FAILED, str(e))
                    summary.failed.append((file_name, f"Processing failed: {e}"))
                    return False

            # 4. Upload File
            try:
                # Resolve final dest path (out_file_name may differ from file_name if processing renamed it)
                remote_dest_path = f"{job.destination.path.rstrip('/')}/{out_file_name}"
                if job.destination.bucket and job.destination.type == ConnectorType.S3:
                    remote_dest_path = f"s3://{job.destination.bucket}/{remote_dest_path.lstrip('/')}"

                dest.upload_file(current_local_path, remote_dest_path)
                # Update the record with the real resolved destination path.
                self.repo.update_destination_path(transfer_id, remote_dest_path)
                # Mark as UPLOADED immediately — file is physically on destination.
                # This prevents re-upload if verification fails (UNVERIFIED != FAILED).
                self.repo.update_transfer_status(transfer_id, TransferStatus.UPLOADED)
            except Exception as e:
                logger.error(f"Upload failed for {file_name}: {e}")
                self.repo.update_transfer_status(transfer_id, TransferStatus.FAILED, str(e))
                summary.failed.append((file_name, f"Upload failed: {e}"))
                return False

            # 5. Verification
            is_verified = False
            try:
                is_verified = self.verification.verify(
                    remote_dest_path, current_local_path, dest, job.verification
                )
                if not is_verified:
                    raise ValueError("Verification step returned False")
                self.repo.update_verification_status(transfer_id, VerificationStatus.SUCCESS)
            except Exception as e:
                logger.warning(
                    f"Verification could not confirm {file_name} on destination: {e}. "
                    f"File was physically uploaded (status=UNVERIFIED) — will NOT re-upload."
                )
                # UNVERIFIED = uploaded but not confirmed. is_duplicate() treats this as sent.
                self.repo.update_transfer_status(
                    transfer_id, TransferStatus.UNVERIFIED, f"Verification failed: {e}"
                )
                self.repo.update_verification_status(transfer_id, VerificationStatus.FAILED)
                # Still proceed to backup — the file was transferred.

            # 6. Mark Success
            self.repo.update_transfer_status(transfer_id, TransferStatus.SUCCESS)

            # 7. Backup and Retention
            # For LOCAL sources: move the original source file to backup (archives it out of source dir),
            # or copy it when a post-transfer action will handle the original.
            # For remote sources (SFTP, S3, etc.): move the temp downloaded copy to backup
            # (the remote original is handled by the post-transfer action in step 8).
            action = job.source.post_transfer_action
            if job.backup and job.backup.enabled:
                try:
                    if job.source.type == ConnectorType.LOCAL:
                        self.backup.perform_backup(
                            remote_source_path, job.job_id, job.backup,
                            keep_original=action != PostTransferAction.NONE,
                        )
                    else:
                        self.backup.perform_backup(local_download_path, job.job_id, job.backup)
                    self.retention.apply_retention(job.job_id, job.backup)
                except Exception as e:
                    logger.error(f"Backup/Retention failed for {file_name}: {e}")

            # Problems after a successful upload; recorded on the transfer, which stays SUCCESS
            notes = []

            # 8. Script on the destination host — only on a verified upload, so it runs on the real file.
            script = job.destination.post_upload_script
            if script:
                if not is_verified:
                    logger.warning(f"Not running destination script {script} on {remote_dest_path}: upload is unverified")
                    notes.append("Destination script skipped: upload unverified")
                else:
                    notes.append(self._run_post_upload_script(dest, script, remote_dest_path))

            # 9. Post-transfer action on the source file — only once the destination copy is verified,
            # so an unconfirmed upload never costs the original.
            if action != PostTransferAction.NONE:
                if not is_verified:
                    logger.warning(f"Not applying '{action.value}' to source {remote_source_path}: upload is unverified")
                else:
                    notes.append(self._apply_post_transfer_action(job, source, remote_source_path))

            notes = [n for n in notes if n]
            if notes:
                self.repo.update_transfer_status(transfer_id, TransferStatus.SUCCESS, "; ".join(notes))
            summary.transferred.append(file_name)
            if not is_verified:
                notes.insert(0, "upload could not be verified")
            if notes:
                summary.warnings.append((file_name, "; ".join(notes)))
            return True

    def _run_post_upload_script(self, dest, script: str, remote_dest_path: str) -> Optional[str]:
        """Run the destination script on the uploaded file; returns an error note, or None on success."""
        logger.info(f"Running destination script: bash {script} {remote_dest_path}")
        try:
            code, out, err = dest.run_script(script, remote_dest_path, POST_UPLOAD_SCRIPT_TIMEOUT)
        except Exception as e:
            logger.error(f"Destination script {script} could not run on {remote_dest_path}: {e}")
            return f"Destination script failed: {e}"
        if out.strip():
            logger.info(f"Destination script output: {out.strip()}")
        if code != 0:
            detail = err.strip() or out.strip() or "(no output)"
            logger.error(f"Destination script {script} exited with code {code} on {remote_dest_path}: {detail}")
            return f"Destination script exited with code {code}: {detail}"
        logger.info(f"Destination script {script} completed for {remote_dest_path}")
        return None

    def _apply_post_transfer_action(self, job: JobDefinition, source, remote_source_path: str) -> Optional[str]:
        """Move/delete the source file; returns an error note, or None on success."""
        action = job.source.post_transfer_action
        try:
            if action == PostTransferAction.DELETE:
                source.delete_file(remote_source_path)
                logger.info(f"Deleted source file {remote_source_path}")
            elif action == PostTransferAction.MOVE:
                new_path = source.move_file(remote_source_path, job.source.move_to)
                logger.info(f"Moved source file {remote_source_path} -> {new_path}")
            return None
        except Exception as e:
            # The transfer itself succeeded; record why the source file is still in place.
            logger.error(f"Post-transfer '{action.value}' failed for source {remote_source_path}: {e}")
            return f"Source {action.value} failed: {e}"
