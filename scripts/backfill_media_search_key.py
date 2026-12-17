#!/usr/bin/env python3
"""
One-time backfill: add search_key to existing media items.

The media search feature added a denormalized lowercased `search_key`
attribute (filename + alt_text + caption + tags). Items created before
this change have no search_key, so they are invisible to search.

This script scans the media table and updates every item missing
search_key. Safe to re-run (idempotent).

Usage:
    python3 scripts/backfill_media_search_key.py [dev|prod] [--dry-run]
"""
import os
import sys
import json
import boto3

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'lambda'))

from shared.db import MediaRepository


def main():
    env = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else 'prod'
    dry_run = '--dry-run' in sys.argv

    # Read table name from CDK outputs if available
    outputs_file = f'cdk.out/outputs-{env}.json'
    table_name = os.environ.get('MEDIA_TABLE')
    if not table_name and os.path.exists(outputs_file):
        with open(outputs_file) as f:
            outputs = json.load(f)
        # CDK outputs file may nest outputs under the stack name
        if 'ServerlessCmsStack-prod' in outputs:
            outputs = outputs['ServerlessCmsStack-prod']
        table_name = outputs.get('MediaTableName')

    if not table_name:
        print("ERROR: Could not determine media table name.")
        print("Set MEDIA_TABLE env var or run from repo root with cdk.out/outputs-{env}.json present.")
        sys.exit(1)

    print(f"Backfilling search_key in table: {table_name} (env={env}, dry_run={dry_run})")

    dynamodb = boto3.resource('dynamodb')
    table = dynamodb.Table(table_name)

    # Build search key the same way the repository does
    def build_search_key(item):
        return MediaRepository._build_search_key(item)

    scanned = 0
    updated = 0
    last_key = None

    while True:
        scan_params = {'Limit': 100}
        if last_key:
            scan_params['ExclusiveStartKey'] = last_key

        response = table.scan(**scan_params)
        items = response.get('Items', [])
        scanned += len(items)

        for item in items:
            if 'search_key' in item:
                continue
            new_key = build_search_key(item)
            if not dry_run:
                table.update_item(
                    Key={'id': item['id'], 'uploaded_at': item['uploaded_at']},
                    UpdateExpression='SET search_key = :k',
                    ExpressionAttributeValues={':k': new_key},
                )
            updated += 1
            print(f"  {'[dry-run] would set' if dry_run else 'set'} search_key for {item.get('filename', item['id'])}")

        last_key = response.get('LastEvaluatedKey')
        if not last_key:
            break

    print(f"Done. Scanned {scanned} items, {'would update' if dry_run else 'updated'} {updated}.")


if __name__ == '__main__':
    main()