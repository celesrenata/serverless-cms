"""
Media listing Lambda function.
Handles fetching paginated list of media items.
Updated: 2026-02-15 - Convert S3 URLs to CloudFront URLs
"""
import json
import os
import sys

# Add parent directory to path for imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from shared.db import MediaRepository
from shared.s3 import convert_s3_url_to_cdn


media_repo = MediaRepository()


def handler(event, context):
    """
    List media with pagination, search and type filtering.

    GET /api/v1/media

    Query parameters:
    - limit: Number of items to return (default: 20, max: 100)
    - last_key: Pagination token from previous response
    - search: Case-insensitive substring to match filename, alt text, caption
    - type: Filter by media type ('image', 'video', 'document')

    Returns paginated list of media items.
    """
    try:
        # Get query parameters
        params = event.get('queryStringParameters') or {}

        # Parse limit
        limit = int(params.get('limit', 20))
        if limit > 100:
            limit = 100

        # Parse search and type filters
        search = params.get('search') or None
        type_filter = params.get('type') or None

        # Parse last_key for pagination
        last_key = None
        if params.get('last_key'):
            try:
                last_key = json.loads(params['last_key'])
                # Ensure numeric keys are proper types for DynamoDB
                if last_key and 'uploaded_at' in last_key:
                    last_key['uploaded_at'] = int(last_key['uploaded_at'])
            except (json.JSONDecodeError, ValueError):
                return {
                    'statusCode': 400,
                    'headers': {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*',
                    },
                    'body': json.dumps({'error': 'Invalid last_key format'})
                }

        # Get total count (separate count query - no data transfer)
        count_response = media_repo.table.scan(Select='COUNT')
        total_count = count_response.get('Count', 0)
        # Handle pagination in count (if table has > 1MB of metadata)
        while 'LastEvaluatedKey' in count_response:
            count_response = media_repo.table.scan(
                Select='COUNT',
                ExclusiveStartKey=count_response['LastEvaluatedKey']
            )
            total_count += count_response.get('Count', 0)

        # Get media list
        result = media_repo.list_media(
            limit=limit,
            last_key=last_key,
            search=search,
            type_filter=type_filter
        )

        # Convert S3 URLs to CloudFront URLs
        for item in result['items']:
            if 's3_url' in item:
                item['s3_url'] = convert_s3_url_to_cdn(item['s3_url'])
            if 'thumbnails' in item:
                for size, url in item['thumbnails'].items():
                    item['thumbnails'][size] = convert_s3_url_to_cdn(url)
            # Strip internal search key from the response
            item.pop('search_key', None)

        # Ensure last_key values are JSON-serializable as correct types
        response_last_key = result['last_key']
        if response_last_key and 'uploaded_at' in response_last_key:
            response_last_key['uploaded_at'] = int(response_last_key['uploaded_at'])

        return {
            'statusCode': 200,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'items': result['items'],
                'last_key': response_last_key,
                'total_count': total_count
            }, default=str)
        }

    except Exception as e:
        print(f"Error listing media: {e}")
        return {
            'statusCode': 500,
            'headers': {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
            'body': json.dumps({'error': f'Failed to list media: {str(e)}'})
        }
