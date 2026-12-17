"""
Database repository classes for DynamoDB operations.
Provides CRUD operations and query methods for all CMS tables.
"""
import boto3
from boto3.dynamodb.conditions import Key, Attr
from typing import Dict, List, Any, Optional
import os
from decimal import Decimal

# Sentinel meaning "remove this attribute from the item" in update expressions.
# DynamoDB rejects empty strings as GSI key attribute values, so unassigning a
# GSI key attribute (e.g. section_id) must REMOVE it rather than SET ''.
_REMOVE_SENTINEL = '__remove__'


dynamodb = boto3.resource('dynamodb')


def get_dynamodb_resource():
    """Get the DynamoDB resource."""
    return dynamodb


class ContentRepository:
    """Repository for content management operations."""
    
    def __init__(self):
        table_name = os.environ.get('CONTENT_TABLE', 'cms-content-dev')
        self.table = dynamodb.Table(table_name)
    
    def create(self, item: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new content item."""
        try:
            self.table.put_item(Item=item)
            return item
        except Exception as e:
            raise Exception(f"Failed to create content: {str(e)}")
    
    def get_by_id(self, content_id: str) -> Optional[Dict[str, Any]]:
        """Get content by ID."""
        try:
            # Query with just partition key to get all items with this ID
            response = self.table.query(
                KeyConditionExpression=Key('id').eq(content_id),
                Limit=1
            )
            items = response.get('Items', [])
            return items[0] if items else None
        except Exception as e:
            raise Exception(f"Failed to get content: {str(e)}")
    
    def get_by_slug(self, slug: str) -> Optional[Dict[str, Any]]:
        """Get content by slug using GSI."""
        try:
            response = self.table.query(
                IndexName='slug-index',
                KeyConditionExpression=Key('slug').eq(slug),
                Limit=1
            )
            items = response.get('Items', [])
            return items[0] if items else None
        except Exception as e:
            raise Exception(f"Failed to get content by slug: {str(e)}")
    
    # Key schemas for the content table's GSIs (partition key, sort key).
    _GSI_KEY_SCHEMAS = {
        'type-published_at-index': ('type', 'published_at'),
        'status-published_at-index': ('status', 'published_at'),
        'section_id-published_at-index': ('section_id', 'published_at'),
    }

    # Base table key attributes
    _TABLE_KEY_ATTRS = ('id', 'created_at')

    # Attributes that must be numeric in a DynamoDB key
    _NUMERIC_KEY_ATTRS = ('published_at', 'scheduled_at', 'created_at', 'uploaded_at')

    @staticmethod
    def _to_number(value: Any) -> Any:
        """Coerce numeric-valued key attributes to int.

        DynamoDB rejects string values for NUMBER-typed key attributes
        ("Validate parameter: numeric attribute value expected, given:
        '...'"), which happens when a key round-trips through JSON.
        """
        if isinstance(value, str) and not isinstance(value, bool):
            try:
                as_float = float(value)
            except ValueError:
                return value
            return int(as_float) if as_float.is_integer() else as_float
        if isinstance(value, Decimal):
            return int(value) if value == value.to_integral_value() else value
        return value

    @classmethod
    def _index_start_key(cls, last_key: Dict, index_name: str) -> Dict[str, Any]:
        """
        Build a valid DynamoDB ExclusiveStartKey for a GSI query.

        The LastEvaluatedKey returned by a GSI query contains the base
        table keys (id, created_at) in addition to the index keys. DynamoDB
        requires ALL of those attributes to be present and type-correct in
        ExclusiveStartKey; partial or string-encoded numeric keys are
        rejected with a ValidationException ("The provided starting key is
        invalid" / "numeric attribute value expected").

        Keep the base table keys plus the index key attributes and coerce
        numeric attributes to int so client-supplied keys (which survive a
        JSON round-trip as strings) also work.
        """
        key_attrs = cls._GSI_KEY_SCHEMAS.get(index_name)
        if not key_attrs:
            return dict(last_key)
        start_key = {}
        for attr in (*cls._TABLE_KEY_ATTRS, *key_attrs):
            if attr in last_key:
                value = last_key[attr]
                if attr in cls._NUMERIC_KEY_ATTRS:
                    value = cls._to_number(value)
                start_key[attr] = value
        return start_key

    def list_by_type(
        self,
        content_type: str,
        status: Optional[str] = None,
        limit: int = 20,
        last_key: Optional[Dict] = None
    ) -> Dict[str, Any]:
        """List content by type with pagination."""
        try:
            # For draft/archived content, use status-scheduled_at-index
            # For published content, use type-published_at-index
            # For all statuses (None), use type-published_at-index without filter
            if status in ['draft', 'archived']:
                index_name = 'status-published_at-index'
                query_params = {
                    'IndexName': index_name,
                    'KeyConditionExpression': Key('status').eq(status),
                    'FilterExpression': Attr('type').eq(content_type),
                    'ScanIndexForward': False,  # Descending order
                    'Limit': limit
                }
            else:
                # Use type-published_at-index for published or all statuses
                index_name = 'type-published_at-index'
                query_params = {
                    'IndexName': index_name,
                    'KeyConditionExpression': Key('type').eq(content_type),
                    'ScanIndexForward': False,  # Descending order
                    'Limit': limit
                }
                # Only filter by status if a specific status is requested
                if status:
                    query_params['FilterExpression'] = Attr('status').eq(status)

            if last_key:
                query_params['ExclusiveStartKey'] = self._index_start_key(
                    last_key, index_name
                )
            
            response = self.table.query(**query_params)
            return {
                'items': response.get('Items', []),
                'last_key': response.get('LastEvaluatedKey')
            }
        except Exception as e:
            raise Exception(f"Failed to list content: {str(e)}")
    
    def update(self, content_id: str, created_at: int, updates: Dict[str, Any]) -> Dict[str, Any]:
        """Update content item.

        Values equal to the module-level _REMOVE_SENTINEL cause the attribute
        to be REMOVEd from the item (needed for unassigning GSI key attributes,
        which DynamoDB rejects as empty strings).
        """
        try:
            # Build update expression dynamically
            update_expr_parts = []
            remove_expr_parts = []
            expr_attr_names = {}
            expr_attr_values = {}

            for idx, (key, value) in enumerate(updates.items()):
                # Use sanitized aliases to handle keys with special characters
                safe_alias = f"#attr{idx}"
                if value is _REMOVE_SENTINEL:
                    remove_expr_parts.append(safe_alias)
                    expr_attr_names[safe_alias] = key
                    continue
                safe_value = f":val{idx}"
                update_expr_parts.append(f"{safe_alias} = {safe_value}")
                expr_attr_names[safe_alias] = key
                expr_attr_values[safe_value] = value

            expr_clauses = []
            if update_expr_parts:
                expr_clauses.append("SET " + ", ".join(update_expr_parts))
            if remove_expr_parts:
                expr_clauses.append("REMOVE " + ", ".join(remove_expr_parts))
            update_expr = " ".join(expr_clauses)

            if not update_expr:
                # Nothing to update — return the current item
                response = self.table.get_item(
                    Key={'id': content_id, 'created_at': created_at}
                )
                return response.get('Item', {})

            response = self.table.update_item(
                Key={
                    'id': content_id,
                    'created_at': created_at
                },
                UpdateExpression=update_expr,
                ExpressionAttributeNames=expr_attr_names,
                ExpressionAttributeValues=expr_attr_values or None,
                ReturnValues='ALL_NEW'
            )
            return response.get('Attributes')
        except Exception as e:
            raise Exception(f"Failed to update content: {str(e)}")
    
    def delete(self, content_id: str, created_at: int) -> None:
        """Delete content item."""
        try:
            self.table.delete_item(
                Key={
                    'id': content_id,
                    'created_at': created_at
                }
            )
        except Exception as e:
            raise Exception(f"Failed to delete content: {str(e)}")
    
    def get_scheduled_content(self, current_time: int) -> List[Dict[str, Any]]:
        """Get content scheduled for publication."""
        try:
            response = self.table.query(
                IndexName='status-scheduled_at-index',
                KeyConditionExpression=Key('status').eq('draft') & Key('scheduled_at').lte(current_time)
            )
            return response.get('Items', [])
        except Exception as e:
            raise Exception(f"Failed to get scheduled content: {str(e)}")


class MediaRepository:
    """Repository for media management operations."""

    def __init__(self):
        table_name = os.environ.get('MEDIA_TABLE', 'cms-media-dev')
        self.table = dynamodb.Table(table_name)

    @staticmethod
    def _build_search_key(item: Dict[str, Any]) -> str:
        """Build a lowercased search key from filename, alt_text, caption and tags."""
        parts = []
        if item.get('filename'):
            parts.append(str(item['filename']))
        metadata = item.get('metadata') or {}
        if metadata.get('alt_text'):
            parts.append(str(metadata['alt_text']))
        if metadata.get('caption'):
            parts.append(str(metadata['caption']))
        if metadata.get('tags'):
            tags = metadata['tags']
            if isinstance(tags, (list, tuple)):
                parts.extend(str(t) for t in tags)
            elif tags:
                parts.append(str(tags))
        return ' '.join(parts).lower()

    def create(self, item: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new media item."""
        try:
            # Maintain a denormalized lowercased search key for server-side
            # case-insensitive substring search (DynamoDB contains is case-sensitive).
            item['search_key'] = self._build_search_key(item)
            self.table.put_item(Item=item)
            return item
        except Exception as e:
            raise Exception(f"Failed to create media: {str(e)}")
    
    def get_by_id(self, media_id: str) -> Optional[Dict[str, Any]]:
        """
        Get media by ID.

        The table has a composite key (id + uploaded_at), so get_item with
        only the hash key raises ValidationException. Query the id partition
        and return the first (only) item instead.
        """
        try:
            response = self.table.query(
                KeyConditionExpression=Key('id').eq(media_id),
                Limit=1,
            )
            items = response.get('Items', [])
            return items[0] if items else None
        except Exception as e:
            raise Exception(f"Failed to get media: {str(e)}")
    
    def list_media(
        self,
        limit: int = 20,
        last_key: Optional[Dict] = None,
        search: Optional[str] = None,
        type_filter: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        List media with pagination, optional search and type filtering.

        Args:
            limit: Max items per page (DynamoDB applies Limit before filtering,
                   so with a filter we scan until we have enough matches).
            last_key: DynamoDB ExclusiveStartKey from a previous response.
            search: Case-insensitive substring to match against filename,
                    alt_text, caption and tags (server-side, DynamoDB contains).
            type_filter: One of 'image', 'video', 'document' (mime prefix match).
        """
        try:
            scan_params: Dict[str, Any] = {}

            if last_key:
                scan_params['ExclusiveStartKey'] = last_key

            has_filter = bool(search or type_filter)

            if not has_filter:
                # Fast path: no filtering, single scan page.
                scan_params['Limit'] = limit
                response = self.table.scan(**scan_params)
                return {
                    'items': response.get('Items', []),
                    'last_key': response.get('LastEvaluatedKey')
                }

            # Filtered path: build a FilterExpression.
            # DynamoDB applies Limit to items *scanned*, not returned, so we
            # scan page by page until we have `limit` matches (or the table
            # is exhausted), and pass LastEvaluatedKey through for pagination.
            expr_parts = []
            expr_names = {}
            expr_values = {}

            if search:
                terms = search.strip().lower().split()
                if terms:
                    term_parts = []
                    for i, term in enumerate(terms):
                        # Match filename, alt_text or caption against the term.
                        # search_key holds the lowercased concatenation.
                        attr = f"#sk{i}"
                        val = f":sk{i}"
                        expr_names[attr] = 'search_key'
                        expr_values[val] = term
                        term_parts.append(f"contains({attr}, {val})")
                    # AND across terms: every term must match somewhere.
                    expr_parts.append("(" + " AND ".join(term_parts) + ")")

            if type_filter:
                attr = "#type"
                val = ":type"
                expr_names[attr] = 'mime_type'
                # Map friendly type names to mime prefixes
                type_prefix_map = {
                    'image': 'image/',
                    'video': 'video/',
                    'document': 'application/',
                }
                prefix = type_prefix_map.get(type_filter.lower(), type_filter.lower())
                expr_values[val] = prefix
                expr_parts.append(f"begins_with({attr}, {val})")

            filter_expr = " AND ".join(expr_parts)

            items: List[Dict[str, Any]] = []
            next_key = None
            scanned_last_key = last_key

            while len(items) < limit:
                page_params = dict(scan_params)
                page_params['FilterExpression'] = filter_expr
                page_params['ExpressionAttributeNames'] = expr_names
                page_params['ExpressionAttributeValues'] = expr_values
                if scanned_last_key:
                    page_params['ExclusiveStartKey'] = scanned_last_key

                response = self.table.scan(**page_params)
                items.extend(response.get('Items', []))
                scanned_last_key = response.get('LastEvaluatedKey')

                if not scanned_last_key:
                    break

            # Truncate to the requested page size and build the pagination key
            # from the last item actually returned (not the scan boundary).
            items = items[:limit]
            if len(items) < limit:
                next_key = scanned_last_key
            else:
                # More matches may exist past this page; continue scanning from
                # the item right after the last one we returned.
                last_item = items[-1]
                next_key = {'id': last_item['id']}

            # Keep pagination keys JSON-serializable (DynamoDB Decimals).
            def _serialize_key(key):
                if not key:
                    return None
                return {k: (int(v) if isinstance(v, Decimal) else v) for k, v in key.items()}

            return {
                'items': items,
                'last_key': _serialize_key(next_key)
            }
        except Exception as e:
            raise Exception(f"Failed to list media: {str(e)}")

    @staticmethod
    def _serialize_item(item):
        """Convert Decimal values in an item to int for JSON serialization."""
        result = {}
        for k, v in item.items():
            if isinstance(v, Decimal):
                result[k] = int(v) if v % 1 == 0 else float(v)
            elif isinstance(v, dict):
                result[k] = MediaRepository._serialize_item(v)
            elif isinstance(v, list):
                result[k] = [
                    (int(x) if isinstance(x, Decimal) and x % 1 == 0 else (float(x) if isinstance(x, Decimal) else x))
                    for x in v
                ]
            else:
                result[k] = v
        return result
    
    def update(self, media_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        """Update media item."""
        try:
            updates = dict(updates)

            # Fetch the current item once: needed for the composite range key
            # (uploaded_at) and to recompute the denormalized search key when a
            # searchable field changes.
            current = self.get_by_id(media_id)
            if not current:
                raise Exception(f"Media not found: {media_id}")

            if 'metadata' in updates or 'filename' in updates:
                merged = dict(current)
                for key, value in updates.items():
                    if key != 'search_key':
                        merged[key] = value
                merged['search_key'] = self._build_search_key(merged)
                updates['search_key'] = merged['search_key']

            update_expr_parts = []
            expr_attr_names = {}
            expr_attr_values = {}

            for key, value in updates.items():
                attr_name = f"#{key}"
                attr_value = f":{key}"
                update_expr_parts.append(f"{attr_name} = {attr_value}")
                expr_attr_names[attr_name] = key
                expr_attr_values[attr_value] = value

            update_expr = "SET " + ", ".join(update_expr_parts)

            response = self.table.update_item(
                Key={
                    'id': media_id,
                    'uploaded_at': current['uploaded_at'],
                },
                UpdateExpression=update_expr,
                ExpressionAttributeNames=expr_attr_names,
                ExpressionAttributeValues=expr_attr_values,
                ReturnValues='ALL_NEW'
            )
            return self._serialize_item(response.get('Attributes') or {})
        except Exception as e:
            raise Exception(f"Failed to update media: {str(e)}")

    def delete(self, media_id: str) -> None:
        """
        Delete media item.

        The table key is composite (id + uploaded_at); look up the range key
        first so delete_item gets the full key.
        """
        try:
            media = self.get_by_id(media_id)
            if not media:
                return
            self.table.delete_item(Key={'id': media_id, 'uploaded_at': media['uploaded_at']})
        except Exception as e:
            raise Exception(f"Failed to delete media: {str(e)}")


class UserRepository:
    """Repository for user management operations."""
    
    def __init__(self):
        table_name = os.environ.get('USERS_TABLE', 'cms-users-dev')
        self.table = dynamodb.Table(table_name)
    
    def create(self, item: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new user."""
        try:
            self.table.put_item(Item=item)
            return item
        except Exception as e:
            raise Exception(f"Failed to create user: {str(e)}")
    
    def get_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        """Get user by ID."""
        try:
            response = self.table.get_item(Key={'id': user_id})
            return response.get('Item')
        except Exception as e:
            raise Exception(f"Failed to get user: {str(e)}")
    
    def list_users(
        self, 
        limit: int = 50, 
        last_key: Optional[Dict] = None
    ) -> Dict[str, Any]:
        """List users with pagination."""
        try:
            scan_params = {
                'Limit': limit
            }
            
            if last_key:
                scan_params['ExclusiveStartKey'] = last_key
            
            response = self.table.scan(**scan_params)
            return {
                'items': response.get('Items', []),
                'last_key': response.get('LastEvaluatedKey')
            }
        except Exception as e:
            raise Exception(f"Failed to list users: {str(e)}")
    
    def update(self, user_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        """Update user."""
        try:
            update_expr_parts = []
            expr_attr_names = {}
            expr_attr_values = {}
            
            for key, value in updates.items():
                attr_name = f"#{key}"
                attr_value = f":{key}"
                update_expr_parts.append(f"{attr_name} = {attr_value}")
                expr_attr_names[attr_name] = key
                expr_attr_values[attr_value] = value
            
            update_expr = "SET " + ", ".join(update_expr_parts)
            
            response = self.table.update_item(
                Key={'id': user_id},
                UpdateExpression=update_expr,
                ExpressionAttributeNames=expr_attr_names,
                ExpressionAttributeValues=expr_attr_values,
                ReturnValues='ALL_NEW'
            )
            return response.get('Attributes')
        except Exception as e:
            raise Exception(f"Failed to update user: {str(e)}")
    
    def delete(self, user_id: str) -> None:
        """Delete user."""
        try:
            self.table.delete_item(Key={'id': user_id})
        except Exception as e:
            raise Exception(f"Failed to delete user: {str(e)}")


class SettingsRepository:
    """Repository for settings management operations."""
    
    def __init__(self):
        table_name = os.environ.get('SETTINGS_TABLE', 'cms-settings-dev')
        self.table = dynamodb.Table(table_name)
    
    def get(self, key: str) -> Optional[Dict[str, Any]]:
        """Get setting by key."""
        try:
            response = self.table.get_item(Key={'key': key})
            return response.get('Item')
        except Exception as e:
            raise Exception(f"Failed to get setting: {str(e)}")
    
    def get_setting(self, key: str) -> Optional[Dict[str, Any]]:
        """Alias for get() method for backwards compatibility."""
        return self.get(key)
    
    def set(self, key: str, value: Any, updated_by: str, updated_at: int) -> Dict[str, Any]:
        """Set or update a setting."""
        try:
            item = {
                'key': key,
                'value': value,
                'updated_by': updated_by,
                'updated_at': updated_at
            }
            self.table.put_item(Item=item)
            return item
        except Exception as e:
            raise Exception(f"Failed to set setting: {str(e)}")
    
    def update_setting(self, key: str, value: Any, updated_by: str, updated_at: int) -> Dict[str, Any]:
        """Alias for set() method for backwards compatibility."""
        return self.set(key, value, updated_by, updated_at)
    
    def get_all(self) -> List[Dict[str, Any]]:
        """Get all settings."""
        try:
            response = self.table.scan()
            return response.get('Items', [])
        except Exception as e:
            raise Exception(f"Failed to get all settings: {str(e)}")
    
    def delete(self, key: str) -> None:
        """Delete a setting."""
        try:
            self.table.delete_item(Key={'key': key})
        except Exception as e:
            raise Exception(f"Failed to delete setting: {str(e)}")


class PluginRepository:
    """Repository for plugin management operations."""
    
    def __init__(self):
        table_name = os.environ.get('PLUGINS_TABLE', 'cms-plugins-dev')
        self.table = dynamodb.Table(table_name)
    
    def create(self, item: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new plugin."""
        try:
            self.table.put_item(Item=item)
            return item
        except Exception as e:
            raise Exception(f"Failed to create plugin: {str(e)}")
    
    def get_by_id(self, plugin_id: str) -> Optional[Dict[str, Any]]:
        """Get plugin by ID."""
        try:
            response = self.table.get_item(Key={'id': plugin_id})
            return response.get('Item')
        except Exception as e:
            raise Exception(f"Failed to get plugin: {str(e)}")
    
    def list_plugins(
        self, 
        active_only: bool = False,
        limit: int = 50, 
        last_key: Optional[Dict] = None
    ) -> Dict[str, Any]:
        """List plugins with optional filtering."""
        try:
            scan_params = {
                'Limit': limit
            }
            
            if active_only:
                scan_params['FilterExpression'] = Attr('active').eq(True)
            
            if last_key:
                scan_params['ExclusiveStartKey'] = last_key
            
            response = self.table.scan(**scan_params)
            return {
                'items': response.get('Items', []),
                'last_key': response.get('LastEvaluatedKey')
            }
        except Exception as e:
            raise Exception(f"Failed to list plugins: {str(e)}")
    
    def update(self, plugin_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        """Update plugin."""
        try:
            update_expr_parts = []
            expr_attr_names = {}
            expr_attr_values = {}
            
            for key, value in updates.items():
                attr_name = f"#{key}"
                attr_value = f":{key}"
                update_expr_parts.append(f"{attr_name} = {attr_value}")
                expr_attr_names[attr_name] = key
                expr_attr_values[attr_value] = value
            
            update_expr = "SET " + ", ".join(update_expr_parts)
            
            response = self.table.update_item(
                Key={'id': plugin_id},
                UpdateExpression=update_expr,
                ExpressionAttributeNames=expr_attr_names,
                ExpressionAttributeValues=expr_attr_values,
                ReturnValues='ALL_NEW'
            )
            return response.get('Attributes')
        except Exception as e:
            raise Exception(f"Failed to update plugin: {str(e)}")
    
    def delete(self, plugin_id: str) -> None:
        """Delete plugin."""
        try:
            self.table.delete_item(Key={'id': plugin_id})
        except Exception as e:
            raise Exception(f"Failed to delete plugin: {str(e)}")



class CommentRepository:
    """Repository for comment management operations (Phase 2)."""
    
    def __init__(self):
        table_name = os.environ.get('COMMENTS_TABLE', 'cms-comments-dev')
        self.table = dynamodb.Table(table_name)
    
    def create(self, item: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new comment."""
        try:
            self.table.put_item(Item=item)
            return item
        except Exception as e:
            raise Exception(f"Failed to create comment: {str(e)}")
    
    def get_by_id(self, comment_id: str, created_at: Optional[int] = None) -> Optional[Dict[str, Any]]:
        """
        Get comment by ID.
        If created_at is not provided, will scan to find the comment (less efficient).
        """
        try:
            if created_at is not None:
                # Efficient get with both keys
                response = self.table.get_item(
                    Key={
                        'id': comment_id,
                        'created_at': created_at
                    }
                )
                return response.get('Item')
            else:
                # Fallback: scan to find by ID only (less efficient)
                # Use query on GSI if available, otherwise scan
                import logging
                logger = logging.getLogger()
                logger.info(f"Scanning for comment_id: {comment_id}")
                response = self.table.scan(
                    FilterExpression=Attr('id').eq(comment_id),
                    Limit=1,
                    ConsistentRead=False  # Eventually consistent for better performance
                )
                items = response.get('Items', [])
                logger.info(f"Scan response: Count={response.get('Count')}, Items={len(items)}")
                return items[0] if items else None
        except Exception as e:
            raise Exception(f"Failed to get comment: {str(e)}")
    
    def list_by_content(self, content_id: str, status: str = 'approved', limit: int = 50, last_key: Optional[Dict] = None) -> Dict[str, Any]:
        """List comments for a specific content item."""
        try:
            query_params = {
                'IndexName': 'content_id-created_at-index',
                'KeyConditionExpression': Key('content_id').eq(content_id),
                'Limit': limit,
                'ScanIndexForward': False  # Most recent first
            }
            
            if status:
                query_params['FilterExpression'] = Attr('status').eq(status)
            
            if last_key:
                query_params['ExclusiveStartKey'] = last_key
            
            response = self.table.query(**query_params)
            return {
                'items': response.get('Items', []),
                'last_key': response.get('LastEvaluatedKey')
            }
        except Exception as e:
            raise Exception(f"Failed to list comments by content: {str(e)}")
    
    def list_by_status(self, status: str, limit: int = 50, last_key: Optional[Dict] = None) -> Dict[str, Any]:
        """List comments by status for moderation."""
        try:
            query_params = {
                'IndexName': 'status-created_at-index',
                'KeyConditionExpression': Key('status').eq(status),
                'Limit': limit,
                'ScanIndexForward': False  # Most recent first
            }
            
            if last_key:
                query_params['ExclusiveStartKey'] = last_key
            
            response = self.table.query(**query_params)
            return {
                'items': response.get('Items', []),
                'last_key': response.get('LastEvaluatedKey')
            }
        except Exception as e:
            raise Exception(f"Failed to list comments by status: {str(e)}")
    
    def update(self, comment_id: str, updates: Dict[str, Any], created_at: Optional[int] = None) -> Dict[str, Any]:
        """
        Update comment (typically for moderation).
        If created_at is not provided, will first fetch the comment to get it.
        """
        try:
            # If created_at not provided, fetch it first
            if created_at is None:
                comment = self.get_by_id(comment_id)
                if not comment:
                    raise Exception(f"Comment {comment_id} not found")
                created_at = comment['created_at']
            
            update_expr_parts = []
            expr_attr_names = {}
            expr_attr_values = {}
            
            for key, value in updates.items():
                attr_name = f"#{key}"
                attr_value = f":{key}"
                update_expr_parts.append(f"{attr_name} = {attr_value}")
                expr_attr_names[attr_name] = key
                expr_attr_values[attr_value] = value
            
            update_expr = "SET " + ", ".join(update_expr_parts)
            
            response = self.table.update_item(
                Key={
                    'id': comment_id,
                    'created_at': created_at
                },
                UpdateExpression=update_expr,
                ExpressionAttributeNames=expr_attr_names,
                ExpressionAttributeValues=expr_attr_values,
                ReturnValues='ALL_NEW'
            )
            return response.get('Attributes')
        except Exception as e:
            raise Exception(f"Failed to update comment: {str(e)}")
    
    def delete(self, comment_id: str, created_at: Optional[int] = None) -> None:
        """
        Delete comment.
        If created_at is not provided, will first fetch the comment to get it.
        """
        try:
            # If created_at not provided, fetch it first
            if created_at is None:
                comment = self.get_by_id(comment_id)
                if not comment:
                    raise Exception(f"Comment {comment_id} not found")
                created_at = comment['created_at']
            
            self.table.delete_item(
                Key={
                    'id': comment_id,
                    'created_at': created_at
                }
            )
        except Exception as e:
            raise Exception(f"Failed to delete comment: {str(e)}")
