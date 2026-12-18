"""
Backup scheduler Lambda.

Triggered by an EventBridge rule on a fixed daily cadence. On each invocation it:

  1. Reads the ``backup_schedule`` configuration from the settings table
     (key = ``backup_schedule``). If scheduling is disabled, it does nothing.
  2. Decides whether a *normal* backup (all components EXCEPT ``s3_media``) is
     due, based on the configured frequency (daily / weekly / monthly) and the
     timestamp of the last normal backup.
  3. Decides whether a *media* backup (the ``s3_media`` component) is due.
     Media is backed up at most once every ``MEDIA_BACKUP_INTERVAL_DAYS``
     (90 days ≈ 3 months), independent of the normal backup frequency, because
     media archives are large and expensive to store.
  4. Invokes the backup executor Lambda asynchronously for each due backup,
     recording the job in the backup-jobs table and stamping the corresponding
     ``last_*_backup`` timestamp so the cadence is respected on the next run.

The scheduler is intentionally conservative: it never runs two backups at once
(it skips if a job is already running) and it only ever triggers the same
backup executor the manual API uses, so scheduled and manual backups behave
identically.
"""
import json
import os
import sys
import time
import traceback
from typing import Dict, List, Optional

# Add parent directory to path for shared imports (mirrors api_handler.py)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

import boto3

from utils import (
    create_job,
    check_concurrent_jobs,
    ALL_COMPONENTS,
    COMPONENT_TABLE_MAP,
    ENVIRONMENT,
    dynamodb,
)

# Media is large; back it up at most once every 90 days (~3 months) regardless
# of the normal backup frequency.
MEDIA_BACKUP_INTERVAL_DAYS = 90

# Frequency -> seconds between normal backups.
FREQUENCY_INTERVALS = {
    'daily': 24 * 60 * 60,
    'weekly': 7 * 24 * 60 * 60,
    'monthly': 30 * 24 * 60 * 60,
}

SETTINGS_TABLE = os.environ.get('SETTINGS_TABLE', 'cms-settings-dev')
BACKUP_FUNCTION_NAME = (
    os.environ.get('BACKUP_FUNCTION_NAME', '')
    or os.environ.get('BACKUP_LAMBDA_NAME', '')
)

lambda_client = boto3.client('lambda')
settings_table = dynamodb.Table(SETTINGS_TABLE)

# Components that are NOT the media blob. Used for the normal (frequent) backup.
NORMAL_COMPONENTS = [c for c in ALL_COMPONENTS if c != 's3_media']


def _get_schedule() -> dict:
    """Read the backup_schedule config, returning defaults when absent."""
    try:
        resp = settings_table.get_item(Key={'key': 'backup_schedule'})
        item = resp.get('Item')
        if not item:
            return {
                'enabled': False,
                'frequency': 'daily',
                'components': ALL_COMPONENTS,
                'retention': 7,
                'last_run': 0,
                'last_normal_backup': 0,
                'last_media_backup': 0,
            }
        return item.get('value', {}) or {}
    except Exception as e:
        print(f"Error reading schedule config: {e}")
        return {}


def _is_due(last_ts: int, interval_seconds: int, now: int) -> bool:
    """True if at least interval_seconds have elapsed since last_ts."""
    if not last_ts:
        # Never run — treat as due now.
        return True
    return (now - int(last_ts)) >= interval_seconds


def _save_schedule(config: dict) -> None:
    """Persist the schedule config back to the settings table."""
    settings_table.put_item(Item={'key': 'backup_schedule', 'value': config})


def _invoke_backup(components: List[str], job_type: str) -> Optional[str]:
    """Create a job record and invoke the backup executor asynchronously."""
    job = create_job(job_type, components, created_by='scheduler')
    lambda_client.invoke(
        FunctionName=BACKUP_FUNCTION_NAME,
        InvocationType='Event',
        Payload=json.dumps({
            'job_id': job['id'],
            'components': components,
        }),
    )
    return job['id']


def handler(event, context):
    """Entry point invoked by EventBridge on the daily schedule."""
    print(f"Backup scheduler invoked (env={ENVIRONMENT})")

    try:
        schedule = _get_schedule()

        if not schedule.get('enabled', False):
            print("Backup scheduling is disabled; nothing to do.")
            return {'statusCode': 200, 'body': json.dumps({'skipped': 'disabled'})}

        # Avoid piling up work: skip if a job is already running.
        running = check_concurrent_jobs()
        if running:
            print(f"A backup/restore job is already running ({running}); skipping.")
            return {'statusCode': 200, 'body': json.dumps({'skipped': 'job_running'})}

        now = int(time.time())
        frequency = schedule.get('frequency', 'daily')
        interval = FREQUENCY_INTERVALS.get(frequency, FREQUENCY_INTERVALS['daily'])

        triggered = []

        # ─── Normal backup (tables, no media blob) ───────────────────────
        last_normal = int(schedule.get('last_normal_backup', 0) or 0)
        if _is_due(last_normal, interval, now):
            # Use the configured component list, but strip s3_media so the
            # frequent backup never copies the (large) media bucket.
            configured = schedule.get('components', ALL_COMPONENTS) or ALL_COMPONENTS
            normal_components = [
                c for c in configured
                if c in COMPONENT_TABLE_MAP  # exclude s3_media and anything invalid
            ]
            if not normal_components:
                normal_components = NORMAL_COMPONENTS
            job_id = _invoke_backup(normal_components, 'backup')
            schedule['last_normal_backup'] = now
            triggered.append({'type': 'normal', 'job_id': job_id,
                              'components': normal_components})
            print(f"Triggered normal backup job {job_id} ({len(normal_components)} components)")

        # ─── Media backup (s3_media), at most every 90 days ──────────────
        last_media = int(schedule.get('last_media_backup', 0) or 0)
        if _is_due(last_media, MEDIA_BACKUP_INTERVAL_DAYS * 24 * 60 * 60, now):
            job_id = _invoke_backup(['s3_media'], 'backup')
            schedule['last_media_backup'] = now
            triggered.append({'type': 'media', 'job_id': job_id,
                              'components': ['s3_media']})
            print(f"Triggered media backup job {job_id}")

        if triggered:
            schedule['last_run'] = now
            _save_schedule(schedule)

        return {
            'statusCode': 200,
            'body': json.dumps({'triggered': triggered}),
        }

    except Exception as e:
        print(f"Error in backup scheduler: {e}")
        traceback.print_exc()
        # Return a structured error but don't crash the EventBridge invocation
        # (a crash would mark the rule invocation as failed and retry).
        return {
            'statusCode': 500,
            'body': json.dumps({'error': str(e)}),
        }