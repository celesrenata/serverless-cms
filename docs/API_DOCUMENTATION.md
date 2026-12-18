# Serverless CMS API Documentation

## Overview

The Serverless CMS API is a RESTful API built on AWS API Gateway and Lambda. All endpoints return JSON responses and use standard HTTP status codes.

**Base URL:** `https://api.your-domain.com/api/v1`

**Authentication:** Most endpoints require a JWT token obtained from AWS Cognito. Include the token in the `Authorization` header:

```
Authorization: Bearer <your-jwt-token>
```

## Table of Contents

- [Authentication](#authentication)
- [Content Endpoints](#content-endpoints)
- [Media Endpoints](#media-endpoints)
- [User Endpoints](#user-endpoints)
- [User Management Endpoints](#user-management-endpoints)
- [Comment Endpoints](#comment-endpoints)
- [Registration Endpoints](#registration-endpoints)
- [Section Endpoints](#section-endpoints)
- [Settings Endpoints](#settings-endpoints)
- [Theme Endpoints](#theme-endpoints)
- [Plugin Endpoints](#plugin-endpoints)
- [Backup Endpoints](#backup-endpoints)
- [Error Responses](#error-responses)

---

## Authentication

Authentication is handled by AWS Cognito. Use the Cognito SDK or API to obtain JWT tokens (there is no `/auth/login` API endpoint — login goes directly to Cognito).

**Token Expiration:** 24 hours

**Roles:**
- `admin` - Full system access
- `editor` - Content and media management
- `author` - Create and edit own content
- `viewer` - Read-only access

Roles are enforced in the Lambda handlers (not by API Gateway) using a hierarchy: `admin` > `editor` > `author` > `viewer`. A user satisfies a requirement of role X if their role is X or higher in the hierarchy. Users not present in the users table default to `viewer`.

**Error responses:** all errors return JSON bodies of the form `{"error": "...", "message": "..."}`:
- `401 Unauthorized` — missing or invalid token
- `403 Forbidden` — valid token but insufficient role

---

## Content Endpoints

### Create Content

Create a new content item (post, page, gallery, or project).

**Endpoint:** `POST /content`

**Authentication:** Required (author, editor, or admin)

**Request Body:**

```json
{
  "title": "My First Blog Post",
  "slug": "my-first-blog-post",
  "content": "<p>This is the content of my post.</p>",
  "excerpt": "A brief summary of the post",
  "type": "post",
  "status": "draft",
  "featured_image": "https://s3.amazonaws.com/bucket/image.jpg",
  "metadata": {
    "seo_title": "My First Blog Post - SEO Title",
    "seo_description": "SEO description for search engines",
    "tags": ["technology", "tutorial"],
    "categories": ["blog"],
    "custom_fields": {
      "reading_time": "5 min"
    }
  },
  "scheduled_at": 1736944800  // Unix timestamp for scheduled publishing
}
```

**Request Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| title | string | Yes | Content title |
| slug | string | No | URL-friendly identifier (auto-generated from title if omitted) |
| content | string | Yes | HTML or Markdown content |
| excerpt | string | No | Brief summary |
| type | string | No | Content type: "post", "page", "gallery", "project" (default: "post") |
| status | string | No | "draft", "published", "archived" (default: "draft") |
| featured_image | string | No | S3 URL of featured image |
| metadata | object | No | Additional metadata |
| scheduled_at | number | No | Unix timestamp for scheduled publishing |

**Response:** `201 Created`

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "type": "post",
  "title": "My First Blog Post",
  "slug": "my-first-blog-post",
  "content": "<p>This is the content of my post.</p>",
  "excerpt": "A brief summary of the post",
  "author": "user-123",
  "status": "draft",
  "featured_image": "https://s3.amazonaws.com/bucket/image.jpg",
  "metadata": {
    "seo_title": "My First Blog Post - SEO Title",
    "seo_description": "SEO description for search engines",
    "tags": ["technology", "tutorial"],
    "categories": ["blog"],
    "custom_fields": {
      "reading_time": "5 min"
    }
  },
  "created_at": 1736944800,
  "updated_at": 1736944800
}
```

**Error Responses:**

- `400 Bad Request` - Missing required fields or invalid data
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions
- `409 Conflict` - Slug already exists

---

### Get Content by ID

Retrieve a specific content item by its ID.

**Endpoint:** `GET /content/{id}`

**Authentication:** Optional (required for draft content)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Content UUID |

**Response:** `200 OK`

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "type": "post",
  "title": "My First Blog Post",
  "slug": "my-first-blog-post",
  "content": "<p>This is the content of my post.</p>",
  "excerpt": "A brief summary of the post",
  "author": "user-123",
  "status": "published",
  "featured_image": "https://s3.amazonaws.com/bucket/image.jpg",
  "metadata": {
    "seo_title": "My First Blog Post - SEO Title",
    "seo_description": "SEO description for search engines",
    "tags": ["technology", "tutorial"],
    "categories": ["blog"]
  },
  "created_at": 1736944800,
  "updated_at": 1736944800,
  "published_at": 1736944800
}
```

**Error Responses:**

- `401 Unauthorized` - Missing authentication token when accessing draft content
- `403 Forbidden` - Authenticated as a user who is neither the author nor an editor/admin, or draft access denied
- `404 Not Found` - Content not found

---

### Get Content by Slug

Retrieve a specific content item by its URL slug.

**Endpoint:** `GET /content/slug/{slug}`

**Authentication:** Optional (required for draft content)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| slug | string | URL-friendly content identifier |

**Response:** `200 OK`

Same response format as "Get Content by ID"

**Error Responses:**

- `401 Unauthorized` - Missing authentication token when accessing draft content
- `403 Forbidden` - Authenticated as a user who is neither the author nor an editor/admin, or draft access denied
- `404 Not Found` - Content not found

---

### List Content

Retrieve a paginated list of content items with optional filters.

**Endpoint:** `GET /content`

**Authentication:** Not required (public endpoint, no API Gateway authorizer)

> **Security:** This endpoint is public, but the `status` parameter is
> access-controlled. Unauthenticated callers (and callers whose role is below
> `editor`) are forced to `status=published` — they cannot list `draft` or
> `archived` content. Only authenticated `editor`/`admin` users can request
> non-published statuses. This is enforced in `lambda/content/list.py`.

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| type | string | (all) | Filter by content type |
| status | string | (all) | Filter by status. Non-`published` values require an authenticated editor/admin (otherwise forced to `published`) |
| limit | number | 20 | Number of items per page (max: 200) |
| last_key | string | - | JSON-encoded pagination cursor from previous response |
| category | string | - | Filter by category |
| tag | string | - | Filter by tag |
| author | string | - | Filter by author user ID |
| search | string | - | Search in title/content |

**Response:** `200 OK`

```json
{
  "items": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "type": "post",
      "title": "My First Blog Post",
      "slug": "my-first-blog-post",
      "excerpt": "A brief summary of the post",
      "author": "user-123",
      "status": "published",
      "featured_image": "https://s3.amazonaws.com/bucket/image.jpg",
      "created_at": 1736944800,
      "updated_at": 1736944800,
      "published_at": 1736944800
    }
  ],
  "count": 20,
  "last_key": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "created_at": 1736944800
  },
  "total_count": 137,
  "published_count": 120
}
```

**Known pagination limitations** (current implementation):

- When no `type` filter is given, the handler scans the whole table and does not return a usable `last_key` (always `null`), so paging past the first page is not possible.
- `category`/`tag`/`author`/`search` filters are applied in memory *after* fetching only `limit` items, so a page may return fewer items than requested.

**Performance note:** every list request performs two full-table `COUNT` scans (total + published), even on paginated follow-ups.

**Pagination:**

To retrieve the next page, URL-encode the `last_key` object from the response and pass it back verbatim as a query parameter:

```
GET /content?type=post&limit=20&last_key=%7B%22id%22%3A%22550e8400-e29b-41d4-a716-446655440000%22%2C%22created_at%22%3A1736944800%7D
```

---

### Update Content

Update an existing content item.

**Endpoint:** `PUT /content/{id}`

**Authentication:** Required (author of content, editor, or admin)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Content UUID |

**Request Body:**

```json
{
  "title": "Updated Title",
  "content": "<p>Updated content</p>",
  "status": "published",
  "metadata": {
    "tags": ["updated", "technology"]
  }
}
```

All fields are optional. Only provided fields will be updated.

**Response:** `200 OK`

Returns the updated content item (same format as "Get Content by ID").

**Error Responses:**

- `400 Bad Request` - Invalid data
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Content not found
- `409 Conflict` - Slug conflict if updating slug

---

### Delete Content

Delete a content item.

**Endpoint:** `DELETE /content/{id}`

**Authentication:** Required (editor or admin)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Content UUID |

**Response:** `200 OK`

```json
{
  "message": "Content deleted successfully"
}
```

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Content not found

---

## Media Endpoints

### Upload Media

Upload a media file (image, video, or document). Images get thumbnails generated. The request must be `multipart/form-data`; raw binary uploads are not accepted.

**Endpoint:** `POST /media/upload`

**Authentication:** Required (author, editor, or admin)

**Request:** `multipart/form-data`

**Form Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| file | file | Yes | Media file to upload (max 10 MB) |

The file part must include a filename; its `Content-Type` becomes the media's MIME type. Alt text and captions default to empty strings.

**Example Request:**

```bash
curl -X POST https://api.your-domain.com/api/v1/media/upload \
  -H "Authorization: Bearer <token>" \
  -F "file=@/path/to/image.jpg"
```

**Response:** `201 Created`

Returns the created media item:

```json
{
  "id": "media-123",
  "filename": "image.jpg",
  "s3_key": "uploads/image-abc123.jpg",
  "s3_url": "https://cdn.example.com/uploads/image-abc123.jpg",
  "mime_type": "image/jpeg",
  "size": 1048576,
  "dimensions": {
    "width": 1920,
    "height": 1080
  },
  "thumbnails": {
    "small": "https://cdn.example.com/thumbnails/small/image-abc123.jpg",
    "medium": "https://cdn.example.com/thumbnails/medium/image-abc123.jpg",
    "large": "https://cdn.example.com/thumbnails/large/image-abc123.jpg"
  },
  "metadata": {
    "alt_text": "",
    "caption": ""
  },
  "uploaded_by": "user-123",
  "uploaded_at": 1736944800
}
```

Notes:

- Files are uploaded to the media bucket under `uploads/{uuid}{ext}` with a 1-year cache header. URLs are rewritten to the CloudFront domain when `MEDIA_CDN_URL` is set (it is, in the current stack).
- Thumbnail generation applies only to `image/*` files; failures are non-fatal (the item is created without thumbnails).
- ⚠️ Known bug: `s3_key` is derived by splitting the returned URL, so when the CDN URL is configured the stored `s3_key` ends up being the full URL. This breaks thumbnail generation (silently skipped) and prevents `DELETE /media/{id}` from removing the S3 object (the file is orphaned). Tracked for fix.

**Thumbnail Sizes:**
- Small: 300x300px (max)
- Medium: 600x600px (max)
- Large: 1200x1200px (max)

**Error Responses:**

- `400 Bad Request` - Missing `multipart/form-data` Content-Type, unparseable upload, or file exceeds the 10 MB limit
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (author, editor, or admin required)

---

### Get Media

Retrieve media metadata by ID.

**Endpoint:** `GET /media/{id}`

**Authentication:** Required (Cognito authorizer at the API Gateway)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Media UUID |

**Response:** `200 OK`

Same response format as "Upload Media"

**Error Responses:**

- `404 Not Found` - Media not found

---

### List Media

Retrieve a paginated list of media items with search and type filtering.

**Endpoint:** `GET /media`

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| limit | number | 20 | Number of items per page (max: 100) |
| last_key | string | - | JSON-encoded pagination token from previous response |
| search | string | - | Case-insensitive substring to match filename, alt text, or caption |
| type | string | - | Filter by media type ('image', 'video', 'document') |

**Response:** `200 OK`

```json
{
  "items": [
    {
      "id": "media-123",
      "filename": "image.jpg",
      "s3_url": "https://s3.amazonaws.com/bucket/uploads/[YEAR]/01/image-abc123.jpg",
      "mime_type": "image/jpeg",
      "size": 1048576,
      "thumbnails": {
        "small": "https://s3.amazonaws.com/bucket/thumbnails/small/image-abc123.jpg",
        "medium": "https://s3.amazonaws.com/bucket/thumbnails/medium/image-abc123.jpg",
        "large": "https://s3.amazonaws.com/bucket/thumbnails/large/image-abc123.jpg"
      },
      "uploaded_at": 1736944800
    }
  ],
  "last_key": { /* pagination cursor, or null when exhausted */ },
  "total_count": 946
}
```

---

### Delete Media

Delete a media file and its thumbnails. The handler resolves the composite DynamoDB key (id + uploaded_at) internally, so only the media ID is needed.

**Endpoint:** `DELETE /media/{id}`

**Authentication:** Required (editor or admin)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Media UUID |

**Response:** `200 OK`

```json
{
  "message": "Media deleted successfully"
}
```

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Media not found

---

## User Endpoints

### Get Current User

Retrieve the authenticated user's profile.

**Endpoint:** `GET /users/me`

**Authentication:** Required

**Response:** `200 OK`

```json
{
  "id": "user-123",
  "email": "user@example.com",
  "username": "johndoe",
  "display_name": "John Doe",
  "role": "author",
  "avatar_url": "https://s3.amazonaws.com/bucket/avatars/user-123.jpg",
  "bio": "Content creator and developer",
  "created_at": 1736944800,
  "last_login": 1736944800
}
```

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token

---

### Update Current User

Update the authenticated user's profile.

**Endpoint:** `PUT /users/me`

**Authentication:** Required

**Request Body:**

```json
{
  "display_name": "John Smith",
  "bio": "Updated bio",
  "avatar_url": "https://s3.amazonaws.com/bucket/avatars/new-avatar.jpg"
}
```

All fields are optional.

**Response:** `200 OK`

Returns the updated user profile (same format as "Get Current User").

**Error Responses:**

- `400 Bad Request` - Invalid data
- `401 Unauthorized` - Missing or invalid authentication token

---

### List Users

Retrieve a list of all users (admin only).

**Endpoint:** `GET /users`

**Authentication:** Required (admin only)

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| limit | number | 50 | Number of items per page (max: 100) |
| last_key | string | - | JSON-encoded pagination cursor from previous response |

**Response:** `200 OK`

```json
{
  "items": [
    {
      "id": "user-123",
      "email": "user@example.com",
      "username": "johndoe",
      "display_name": "John Doe",
      "role": "author",
      "created_at": 1736944800,
      "last_login": 1736944800
    }
  ],
  "last_key": { /* pagination cursor, or null when exhausted */ }
}
```

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not admin)

---

## User Management Endpoints

### Create User

Create a new user account (admin only).

**Endpoint:** `POST /users`

**Authentication:** Required (admin only)

**Request Body:**

```json
{
  "email": "newuser@example.com",
  "name": "Jane Smith",
  "role": "author"
}
```

**Request Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| email | string | Yes | User's email address (must be valid format) |
| name | string | Yes | User's display name |
| role | string | No | User role: "admin", "editor", "author", "viewer" (default: "viewer") |
| avatar_url | string | No | Avatar URL |
| bio | string | No | Short bio |

**Response:** `201 Created`

Returns the created user record. The temporary password is generated server-side and is NOT accepted from the request; it is delivered to the user via the welcome email (email failures don't fail the request).

```json
{
  "id": "user-456",
  "email": "newuser@example.com",
  "name": "Jane Smith",
  "display_name": "Jane Smith",
  "role": "author",
  "avatar_url": "",
  "bio": "",
  "created_at": 1736944800,
  "last_login": 0
}
```

**Email Notification:**

A welcome email is automatically sent to the new user with:
- Temporary password (auto-generated)
- Login instructions

**Error Responses:**

- `400 Bad Request` - Invalid email format, missing required fields, or invalid role
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not admin)
- `409 Conflict` - User with email already exists

---

### Update User

Update an existing user's details (admin only).

**Endpoint:** `PUT /users/{id}`

**Authentication:** Required (admin only)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | User UUID |

**Request Body:**

```json
{
  "name": "Jane Doe",
  "role": "editor",
  "email": "updated@example.com"
}
```

At least one of `name`, `email`, `role`, `avatar_url`, or `bio` must be provided.

**Request Fields:**

| Field | Type | Description |
|-------|------|-------------|
| name | string | User's display name |
| role | string | User role: "admin", "editor", "author", "viewer" |
| email | string | User's email address |
| avatar_url | string | Avatar URL |
| bio | string | Short bio |

**Response:** `200 OK`

```json
{
  "id": "user-456",
  "email": "updated@example.com",
  "name": "Jane Doe",
  "role": "editor",
  "created_at": 1736944800,
  "last_login": 0
}
```

**Error Responses:**

- `400 Bad Request` - No updatable fields provided, invalid data, or invalid role
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not admin)
- `404 Not Found` - User not found

---

### Delete User

Delete a user account (admin only).

**Endpoint:** `DELETE /users/{id}`

**Authentication:** Required (admin only)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | User UUID |

**Response:** `200 OK`

```json
{
  "message": "User deleted successfully"
}
```

**Important Notes:**

- Users cannot delete themselves
- User's content is marked as orphaned (author field remains but user is deleted)
- This action is irreversible

**Error Responses:**

- `400 Bad Request` - Attempting to delete self
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not admin)
- `404 Not Found` - User not found

---

### Reset User Password

Trigger a password reset for a user (admin only). The reset code itself is sent by Cognito; this endpoint additionally sends a notification email for better UX (email failures don't fail the request).

**Endpoint:** `POST /users/{id}/reset-password`

**Authentication:** Required (admin only)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | User UUID |

**Response:** `200 OK`

```json
{
  "message": "Password reset initiated. User will receive an email with instructions."
}
```

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not admin)
- `404 Not Found` - User not found in the users table or in Cognito

---

## Comment Endpoints

### List Comments by Content

Retrieve comments for a specific content item (public endpoint).

**Endpoint:** `GET /content/{id}/comments`

**Authentication:** Not required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Content UUID |

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| limit | number | 50 | Number of comments to return (max: 100) |
| last_key | string | - | Pagination token from previous response |

**Response:** `200 OK`

```json
{
  "comments": [
    {
      "id": "comment-123",
      "content_id": "550e8400-e29b-41d4-a716-446655440000",
      "author_name": "John Commenter",
      "comment_text": "Great article! Very informative.",
      "parent_id": null,
      "status": "approved",
      "created_at": 1736944800,
      "replies": [
        {
          "id": "comment-124",
          "content_id": "550e8400-e29b-41d4-a716-446655440000",
          "author_name": "Jane Reply",
          "comment_text": "I agree!",
          "parent_id": "comment-123",
          "status": "approved",
          "created_at": 1736944800
        }
      ]
    }
  ],
  "count": 2,
  "last_key": "..."
}
```

The response object uses the key `comments` (not `items`). `last_key` is only present when more results exist; pass it back as the `last_key` query parameter.

**Notes:**

- Only approved comments are returned
- Comments are sorted by creation date, newest first (`ScanIndexForward: False` on the `content_id-created_at-index` GSI)
- Threaded replies are nested under parent comments (tree built in-handler)
- Author email and IP address are never exposed
- ⚠️ Known limitation: the public listing performs a single query with no pagination loop and returns at most `limit` (max 100) comments for a content item; high-traffic posts may need pagination to see all comments

---

### List Comments (Moderation)

List comments filtered by status (moderation endpoint).

**Endpoint:** `GET /comments?status={status}`

**Authentication:** Required (Cognito authorizer at the API Gateway; the handler relies on the gateway check — no additional role check is implemented)

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| status | string | - | Filter by status: "pending", "approved", "rejected", or "spam" |
| limit | number | 50 | Number of comments to return (max: 100) |
| last_key | string | - | JSON-encoded pagination token from previous response |

**Response:** `200 OK`

Same response format as "List Comments by Content" (keyed under `comments`). All statuses are visible when filtering by status.

---

### Create Comment

Submit a new comment on a content item. Rate limited to 5 comments per hour per IP (skipped when CAPTCHA is enabled and verified via the `x-captcha-verified` header set by the WAF).

**Endpoint:** `POST /content/{id}/comments`

**Authentication:** Not required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Content UUID |

**Request Body:**

```json
{
  "author_name": "John Commenter",
  "author_email": "john@example.com",
  "comment_text": "Great article! Very informative.",
  "parent_id": null
}
```

**Request Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| author_name | string | Yes | Commenter's name (no server-side length check; UI limits to 100 chars) |
| author_email | string | Yes | Commenter's email (must contain `@` and `.`; HTML-escaped before storage) |
| comment_text | string | Yes | Comment content (1–5000 chars; HTML-escaped before storage) |
| parent_id | string | No | Parent comment ID for threaded replies |

**Response:** `201 Created`

```json
{
  "id": "comment-125",
  "content_id": "550e8400-e29b-41d4-a716-446655440000",
  "author_name": "John Commenter",
  "comment_text": "Great article! Very informative.",
  "parent_id": null,
  "status": "pending",
  "created_at": 1736944800,
  "message": "Comment submitted successfully. It will appear after moderation."
}
```

The `message` field is only present when comment moderation is enabled and the comment was created with status `pending`.

**Rate Limiting:**

- 5 comments per hour per IP address
- Returns `429 Too Many Requests` if limit exceeded

**CAPTCHA Protection:**

If CAPTCHA is enabled in site settings (default: false), this endpoint requires AWS WAF CAPTCHA token validation. Admins can disable CAPTCHA for public comment submission through the settings panel.

**Content Sanitization:**

All comment text is automatically sanitized to prevent XSS attacks:
- HTML tags are escaped
- Scripts are removed
- URLs are preserved but sanitized

**Error Responses:**

- `400 Bad Request` - Missing required fields, invalid email, or comment text exceeds 5000 characters
- `403 Forbidden` - Comments disabled in site settings, or target content is not published
- `404 Not Found` - Content not found (or parent comment not found)
- `429 Too Many Requests` - Rate limit exceeded

---

### List All Comments (Moderation)

Retrieve all comments for moderation.

**Endpoint:** `GET /comments`

**Authentication:** Required (Cognito authorizer at the API Gateway; no additional role check is implemented in the handler — see note under List Comments (Moderation))

> **Note:** There are two overlapping moderation list endpoints: `GET /comments` (this one — scans the whole table; the `status` param has no default, so omitting it lists all statuses) and `GET /comments?status={status}` (uses the `status-created_at-index` GSI). The admin panel uses the GSI variant.

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| status | string | (none — lists all statuses) | Filter by status: "pending", "approved", "rejected", "spam" |
| limit | number | 50 | Number of comments to return (max: 100) |
| last_key | string | - | Pagination token from previous response |

**Response:** `200 OK`

```json
{
  "comments": [
    {
      "id": "comment-126",
      "content_id": "550e8400-e29b-41d4-a716-446655440000",
      "author_name": "Suspicious User",
      "author_email": "spam@example.com",
      "comment_text": "Check out my website!",
      "status": "pending",
      "created_at": 1736944800
    }
  ],
  "count": 1,
  "last_key": "..."
}
```

**Notes:**

- Response is keyed under `comments` (not `items`); `last_key` is only present when more results exist
- Returns comments of all statuses based on filter
- Includes author email for moderation purposes
- Sorted by creation date (newest first)

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not editor or admin)

---

### Update Comment Status

Update a comment's moderation status (admin/editor only).

**Endpoint:** `PUT /comments/{id}`

**Authentication:** Required (editor or admin)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Comment UUID |

**Request Body:**

```json
{
  "status": "approved"
}
```

**Request Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| status | string | Yes | New status: "pending", "approved", "rejected", or "spam" |

**Response:** `200 OK`

Returns the updated comment with `moderated_by` set to the moderating user's ID:

```json
{
  "id": "comment-126",
  "content_id": "550e8400-e29b-41d4-a716-446655440000",
  "status": "approved",
  "moderated_by": "user-123",
  "updated_at": 1736944800
}
```

**Error Responses:**

- `400 Bad Request` - Missing or invalid status
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not editor or admin)
- `404 Not Found` - Comment not found

---

### Delete Comment

Delete a comment permanently (admin/editor only).

**Endpoint:** `DELETE /comments/{id}`

**Authentication:** Required (editor or admin)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Comment UUID |

**Response:** `200 OK`

```json
{
  "message": "Comment deleted successfully"
}
```

**Notes:**

- This action is irreversible
- Deleting a parent comment does not delete replies

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not editor or admin)
- `404 Not Found` - Comment not found

---

## Registration Endpoints

### Register New User

Create a new user account via self-registration (public endpoint if enabled).

**Endpoint:** `POST /auth/register`

**Authentication:** Not required

**Request Body:**

```json
{
  "email": "newuser@example.com",
  "password": "SecurePass123!",
  "name": "New User"
}
```

**Request Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| email | string | Yes | Valid email address |
| password | string | Yes | Password (min 8 chars, must include uppercase, lowercase, number, special char) |
| name | string | Yes | User's display name |

**Password Requirements:**

- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character from `@$!%*?&`

**Response:** `201 Created`

```json
{
  "message": "Registration successful",
  "user": {
    "id": "cognito-sub-uuid",
    "email": "newuser@example.com",
    "name": "New User",
    "role": "viewer"
  }
}
```

**Email Notification:**

A welcome email is sent after registration (email failures don't fail the registration).

**Default Role:**

All self-registered users are assigned the "viewer" role by default. Admins can upgrade roles later through the admin panel or API.

**Error Responses:**

- `400 Bad Request` - Missing fields, invalid email, or weak password
- `403 Forbidden` - Registration disabled in site settings
- `409 Conflict` - Email already registered
- `500 Internal Server Error` - Failed to create account

---

### Verify Email

Verify a user's email address after registration.

**Endpoint:** `POST /auth/verify-email`

**Authentication:** Not required

**Request Body:**

```json
{
  "email": "newuser@example.com",
  "code": "123456"
}
```

**Request Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| email | string | Yes | User's email address |
| code | string | Yes | 6-digit verification code from email |

**Response:** `200 OK`

```json
{
  "message": "Email verified successfully",
  "email": "newuser@example.com"
}
```

**Notes:**

- Verification codes expire after 24 hours
- Users cannot log in until email is verified
- After verification, users can log in with their credentials

**Error Responses:**

- `400 Bad Request` - Missing fields, invalid verification code, or expired code
- `404 Not Found` - User not found
- `500 Internal Server Error` - Verification failed

---

## Section Endpoints

Sections hierarchically organize blog content (max nesting depth 5). Sections can carry an optional landing page (`page_id`) and a `show_posts` toggle.

### Public Section Endpoints (no auth)

#### Get Section Tree

**Endpoint:** `GET /public/sections/tree`

**Response:** `200 OK`

```json
{
  "items": [
    {
      "id": "section-uuid",
      "name": "Technology",
      "slug": "technology",
      "parent_id": "ROOT",
      "depth": 1,
      "sort_order": 0,
      "show_posts": true,
      "page_id": null,
      "children": [ /* nested sections */ ]
    }
  ]
}
```

Children are sorted by `sort_order` ascending, then name, then id. `slug_lock` items are filtered out.

#### Resolve Section by Path

**Endpoint:** `GET /public/sections/path/{path+}`

Resolves a slash-separated slug path (e.g. `technology/web-development`) by walking from the root and matching each segment to a child of the previous section.

**Response:** `200 OK` — the matching section object.

**Error Responses:**

- `400 Bad Request` - Path is required
- `404 Not Found` - Section not found

#### Get Section Posts

**Endpoint:** `GET /public/sections/{id}/posts`

Returns published posts for the section **including descendant sections**, sorted by `published_at` descending. Each post is enriched with `author_name`.

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| page | number | 1 | Page number (20 posts per page) |

**Response:** `200 OK`

```json
{
  "items": [ /* published posts */ ],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 42,
    "total_pages": 3
  },
  "landing_page": { /* included only if the section has a published page_id */ }
}
```

**Error Responses:**

- `400 Bad Request` - Section id is required
- `404 Not Found` - Section not found

### Authenticated Section Endpoints

All authenticated section endpoints require the `admin` or `editor` role.

#### List Sections

**Endpoint:** `GET /sections`

**Response:** `200 OK` — `{"items": [ /* section tree */ ]}` (same tree format as the public endpoint).

#### Get Section

**Endpoint:** `GET /sections/{id}`

**Response:** `200 OK` — the section object. `404 Not Found` if missing.

#### Create Section

**Endpoint:** `POST /sections`

**Request Body:**

```json
{
  "name": "Web Development",
  "slug": "web-development",
  "parent_id": "section-uuid-or-ROOT",
  "sort_order": 0,
  "show_posts": true,
  "page_id": null
}
```

**Request Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| name | string | Yes | Section name (max 100 chars) |
| slug | string | Yes | URL slug (max 120 chars, pattern `^[a-z0-9-]+$`) |
| parent_id | string | No | Parent section ID (defaults to root) |
| sort_order | number | No | Sort order 0–1000 (default 0) |
| show_posts | boolean | No | Whether the section landing page shows posts (default false) |
| page_id | string | No | Landing page content ID (must reference a published page) |
| description | string | No | Section description |

The stored section also gets server-computed `depth`, `path`, and `path_ids` fields.

**Response:** `201 Created` — the created section.

**Error Responses:**

- `400 Bad Request` - Validation errors (returned as `{"error": "Validation error", "messages": [...]}`), invalid slug, invalid page_id, or nesting depth would exceed 5 / cycle detected
- `401 Unauthorized` / `403 Forbidden`
- `409 Conflict` - Slug already in use

#### Update Section

**Endpoint:** `PUT /sections/{id}`

All fields optional; same validation rules as create (plus `parent_id` cannot be the section itself, and a cycle/depth check is performed when moving).

**Error Responses:**

- `400 Bad Request` - Validation error, section cannot be its own parent, or parent not found
- `404 Not Found` - Section not found

#### Delete Section

**Endpoint:** `DELETE /sections/{id}`

**Response:** `200 OK` — `{"message": "Section deleted successfully"}`

**Error Responses:**

- `400 Bad Request` - Section has children (returns `children_count`) or still has content
- `404 Not Found` - Section not found

---

## Settings Endpoints

### Get Settings

Retrieve all site settings.

**Endpoint:** `GET /settings`

**Authentication:** Required (Cognito authorizer at the API Gateway). For a public-safe subset that requires no auth, use `GET /settings/public` instead.

**Response:** `200 OK`

Returns a flat key/value object of all settings that have been saved:

```json
{
  "site_title": "My Awesome Blog",
  "site_description": "A blog about technology and life",
  "theme": "default",
  "registration_enabled": false,
  "comments_enabled": true,
  "comment_moderation_enabled": true,
  "captcha_enabled": false
}
```

**Settings Fields:**

| Field | Type | Description |
|-------|------|-------------|
| site_title | string | Website title displayed in header and meta tags |
| site_description | string | Website description for SEO |
| theme | string | Active theme identifier |
| registration_enabled | boolean | Allow new user self-registration (default: false) |
| comments_enabled | boolean | Allow public comments on content (default: false) |
| comment_moderation_enabled | boolean | Hold new comments as pending until moderated (default: **true** — comments require moderation unless this is explicitly set to false) |
| captcha_enabled | boolean | Require CAPTCHA for comment submission (default: false) |

Defaults shown apply when the setting key has never been saved (`init-default-settings.sh` seeds `registration_enabled`, `comments_enabled`, and `captcha_enabled` as `false`; `comment_moderation_enabled` is not seeded, and both the comments Lambda and the admin UI treat a missing key as `true`).

### Get Public Settings

Retrieve only the settings that are safe to expose publicly.

**Endpoint:** `GET /settings/public`

**Authentication:** Not required

**Response:** `200 OK`

Returns only: `site_title`, `site_description`, `theme`, `registration_enabled`, `comments_enabled`, `captcha_enabled` (with defaults applied).

---

### Update Settings

Update site settings (admin only).

**Endpoint:** `PUT /settings`

**Authentication:** Required (admin only)

**Request Body:**

```json
{
  "site_title": "Updated Blog Title",
  "site_description": "Updated description",
  "theme": "dark",
  "registration_enabled": true,
  "comments_enabled": true,
  "comment_moderation_enabled": false,
  "captcha_enabled": true
}
```

Only the allowed keys listed under "Settings Fields" (Get Settings) are accepted; unknown keys are rejected with `400`.

**Response:** `200 OK`

```json
{
  "message": "Settings updated successfully",
  "settings": {
    "site_title": "Updated Blog Title",
    "comments_enabled": true
  },
  "updated_at": 1736944800,
  "updated_by": "user-123"
}
```

Returns only the keys that were updated.

**Important Notes:**

- `registration_enabled`: Controls whether `/auth/register` endpoint accepts new registrations
- `comments_enabled`: Controls whether `/content/{id}/comments` POST endpoint accepts new comments
- `comment_moderation_enabled`: Controls whether new comments start as `pending`
- `captcha_enabled`: Controls whether AWS WAF CAPTCHA challenge is required for comment submission

**Error Responses:**

- `400 Bad Request` - Unknown setting key or wrong value type
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not admin)

---

## Theme Endpoints

### List Themes

Retrieve all available themes (builtin + custom).

**Endpoint:** `GET /themes`

**Authentication:** Required (admin or editor)

**Response:** `200 OK`

```json
{
  "items": [
    {
      "id": "celestium-neon",
      "name": "Celestium Neon",
      "description": "Dark cyberpunk theme with neon accents",
      "builtin": true,
      "is_active": true,
      "preview_colors": {
        "primary": "139 92 246",
        "background": "3 7 18",
        "surface": "30 41 59",
        "accent": "34 211 238"
      }
    },
    {
      "id": "uuid-custom-theme",
      "name": "My Custom Theme",
      "description": "A personalized theme",
      "builtin": false,
      "is_active": false,
      "preview_colors": {
        "primary": "59 130 246",
        "background": "255 255 255",
        "surface": "248 250 252",
        "accent": "236 72 153"
      },
      "created_at": 1783400000,
      "updated_at": 1783400000
    }
  ]
}
```

---

### Create Theme

Create a new custom theme.

**Endpoint:** `POST /themes`

**Authentication:** Required (admin or editor)

**Request Body:**

```json
{
  "name": "My Theme",
  "description": "Optional description",
  "tokens": {
    "colors": {
      "primary": "139 92 246",
      "background": "3 7 18",
      "surface": "30 41 59",
      "accent": "34 211 238"
    },
    "typography": {
      "font_family": "Inter, sans-serif",
      "size_base": "16px",
      "scale": 1.25,
      "line_height": 1.6,
      "weights": { "normal": 400, "medium": 500, "bold": 700 }
    },
    "radius": { "sm": "0.25rem", "md": "0.5rem", "lg": "1rem", "full": "9999px" },
    "shadows": { "sm": "0 1px 2px", "md": "0 4px 6px", "lg": "0 10px 15px", "glow": "0 0 15px" },
    "motion": { "duration_fast": "150ms", "duration_normal": "300ms", "easing": "ease-in-out" }
  },
  "custom_css": "/* optional custom CSS */"
}
```

**Request Fields:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| name | string | Yes | Theme display name (max 100 chars) |
| description | string | No | Short description (max 500 chars) |
| tokens | object | Yes | Full ThemeTokens object |
| custom_css | string | No | Custom CSS string (max 100KB) |

**Response:** `201 Created`

Returns the created theme object including `id`, `created_by`, `created_at`, and `updated_at`.

**Error Responses:**

- `400 Bad Request` - Invalid tokens, malicious CSS, or validation failure
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions
- `409 Conflict` - Theme limit reached (max 50 custom themes)

---

### Get Theme

Retrieve a single theme by ID.

**Endpoint:** `GET /themes/{id}`

**Authentication:** Required (admin or editor)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Theme UUID or builtin theme ID |

**Response:** `200 OK`

Returns the full theme object including tokens and custom_css.

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `404 Not Found` - Theme not found

---

### Update Theme

Update an existing custom theme.

**Endpoint:** `PUT /themes/{id}`

**Authentication:** Required (admin or editor)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Theme UUID |

**Request Body:**

```json
{
  "name": "Updated Name",
  "description": "Updated description",
  "tokens": { "..." : "..." },
  "custom_css": "/* updated CSS */"
}
```

All fields are optional. Only provided fields will be updated.

**Response:** `200 OK`

Returns the updated theme object.

**Error Responses:**

- `400 Bad Request` - Invalid data
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Cannot modify builtin themes
- `404 Not Found` - Theme not found

---

### Delete Theme

Delete a custom theme.

**Endpoint:** `DELETE /themes/{id}`

**Authentication:** Required (admin only)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Theme UUID |

**Response:** `200 OK`

```json
{
  "message": "Theme deleted successfully"
}
```

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Cannot delete builtin themes
- `404 Not Found` - Theme not found
- `409 Conflict` - Cannot delete the currently active theme

---

### Activate Theme

Set a theme as the active (default) theme for the public website.

**Endpoint:** `POST /themes/{id}/activate`

**Authentication:** Required (admin only)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Theme UUID or builtin theme ID |

**Response:** `200 OK`

```json
{
  "active_theme_id": "celestium-neon"
}
```

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (not admin)
- `404 Not Found` - Theme not found

---

### Duplicate Theme

Create a copy of an existing theme with a new UUID.

**Endpoint:** `POST /themes/{id}/duplicate`

**Authentication:** Required (admin or editor)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Theme UUID or builtin theme ID to copy |

**Response:** `201 Created`

Returns the newly created theme object with name "Copy of {original}" and a new UUID.

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Source theme not found
- `409 Conflict` - Theme limit reached (max 50 custom themes)

---

### Get Active Theme (Public)

Retrieve the currently active theme's full tokens for the public website to apply.

**Endpoint:** `GET /themes/active`

**Authentication:** Not required (public endpoint)

**Response:** `200 OK`

```json
{
  "id": "celestium-neon",
  "name": "Celestium Neon",
  "tokens": {
    "colors": {
      "primary": "139 92 246",
      "background": "3 7 18",
      "surface": "30 41 59",
      "accent": "34 211 238"
    },
    "typography": { "..." : "..." },
    "radius": { "..." : "..." },
    "shadows": { "..." : "..." },
    "motion": { "..." : "..." }
  },
  "custom_css": "/* optional */"
}
```

**Notes:**

- This is a public endpoint that does not require authentication
- Used by the public website's ThemeProvider to load the admin-configured default theme
- Returns the active theme's full token set; `custom_css` is only included for custom themes that define one (built-in themes never include it)
- Falls back to the `celestium-neon` built-in theme if no active theme is set or the stored theme is missing

---

## Plugin Endpoints

### Install Plugin

Install a new plugin.

**Endpoint:** `POST /plugins/install`

**Authentication:** Required (`admin` role — enforced in the Lambda handler)

> **Security:** All plugin mutation endpoints (install, activate, deactivate,
> settings update) require the `admin` role, enforced via
> `@require_auth(roles=['admin'])` in the Lambda handlers
> (`lambda/plugins/*.py`). The API Gateway Cognito authorizer authenticates the
> caller, and the handler additionally checks the role, so a `viewer` cannot
> install plugins or point hooks at arbitrary Lambda ARNs.

**Request Body:**

```json
{
  "id": "syntax-highlighter",
  "name": "Syntax Highlighter",
  "version": "1.0.0",
  "description": "Adds syntax highlighting to code blocks",
  "author": "John Doe",
  "hooks": [
    {
      "hook_name": "content_render_post",
      "function_arn": "arn:aws:lambda:us-east-1:123456789:function:syntax-highlighter",
      "priority": 10
    }
  ],
  "config_schema": {
    "type": "object",
    "properties": {
      "theme": {
        "type": "string",
        "enum": ["monokai", "github", "dracula"],
        "default": "monokai"
      }
    }
  }
}
```

**Response:** `201 Created`

```json
{
  "id": "syntax-highlighter",
  "name": "Syntax Highlighter",
  "version": "1.0.0",
  "description": "Adds syntax highlighting to code blocks",
  "author": "John Doe",
  "active": false,
  "hooks": [
    {
      "hook_name": "content_render_post",
      "function_arn": "arn:aws:lambda:us-east-1:123456789:function:syntax-highlighter",
      "priority": 10
    }
  ],
  "config_schema": {
    "type": "object",
    "properties": {
      "theme": {
        "type": "string",
        "enum": ["monokai", "github", "dracula"],
        "default": "monokai"
      }
    }
  },
  "installed_at": 1736944800,
  "updated_at": 1736944800
}
```

**Error Responses:**

- `400 Bad Request` - Missing required fields (`id`, `name`, `version`, `description`, `author`), invalid plugin ID (min 3 chars), or invalid hooks structure
- `401 Unauthorized` - Missing or invalid authentication token (enforced by API Gateway Cognito authorizer)
- `403 Forbidden` - Insufficient permissions (caller is not an `admin`)
- `409 Conflict` - Plugin already installed

---

### Activate Plugin

Activate an installed plugin. Activating an already-active plugin is a no-op that returns `200`.

**Endpoint:** `POST /plugins/{id}/activate`

**Authentication:** Required (`admin` role — see security note under Install Plugin)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Plugin identifier |

**Response:** `200 OK`

```json
{
  "message": "Plugin activated successfully",
  "plugin": {
    "id": "syntax-highlighter",
    "active": true,
    "updated_at": 1736944800
  }
}
```

**Error Responses:**

- `400 Bad Request` - Missing plugin ID
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (caller is not an `admin`)
- `404 Not Found` - Plugin not found

---

### Deactivate Plugin

Deactivate an active plugin. Deactivating an already-inactive plugin is a no-op that returns `200`.

**Endpoint:** `POST /plugins/{id}/deactivate`

**Authentication:** Required (`admin` role — see security note under Install Plugin)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Plugin identifier |

**Response:** `200 OK`

```json
{
  "message": "Plugin deactivated successfully",
  "plugin": {
    "id": "syntax-highlighter",
    "active": false,
    "updated_at": 1736944800
  }
}
```

**Error Responses:**

- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (caller is not an `admin`)
- `404 Not Found` - Plugin not found

---

### List Plugins

Retrieve a list of all installed plugins.

**Endpoint:** `GET /plugins`

**Authentication:** Required (admin or editor)

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| active | string | - | If "true"/"false", filter plugins by active status |

**Response:** `200 OK`

```json
{
  "plugins": [
    {
      "id": "syntax-highlighter",
      "name": "Syntax Highlighter",
      "version": "1.0.0",
      "description": "Adds syntax highlighting to code blocks",
      "author": "John Doe",
      "active": true,
      "installed_at": 1736944800
    }
  ],
  "count": 1
}
```

---

### Get Plugin Settings

Retrieve settings for a specific plugin, along with its config schema.

**Endpoint:** `GET /plugins/{id}/settings`

**Authentication:** Required (any authenticated user — read-only; the API Gateway Cognito authorizer applies, no role check in the handler)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Plugin identifier |

**Response:** `200 OK`

```json
{
  "plugin_id": "syntax-highlighter",
  "settings": {
    "theme": "monokai",
    "line_numbers": true
  },
  "updated_at": 1736944800,
  "updated_by": "user-123",
  "schema": { /* the plugin's config_schema */ }
}
```

If no settings have been saved yet, `settings` is `{}` and `updated_at`/`updated_by` are omitted; `schema` is always included.

**Error Responses:**

- `400 Bad Request` - Missing plugin ID
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (no role check is implemented on this read endpoint; gateway auth only)
- `404 Not Found` - Plugin not found

---

### Update Plugin Settings

Update settings for a specific plugin. Settings are validated against the plugin's `config_schema` (JSON Schema) before being stored.

**Endpoint:** `PUT /plugins/{id}/settings`

**Authentication:** Required (`admin` role — see security note under Install Plugin)

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| id | string | Plugin identifier |

**Request Body:**

```json
{
  "settings": {
    "theme": "dracula",
    "line_numbers": false
  }
}
```

The settings object must be nested under a `settings` key and must validate against the plugin's `config_schema` (if one is defined).

**Response:** `200 OK`

```json
{
  "message": "Plugin settings updated successfully",
  "plugin_id": "syntax-highlighter",
  "settings": {
    "theme": "dracula",
    "line_numbers": false
  },
  "updated_at": 1736944800,
  "updated_by": "user-123"
}
```

**Error Responses:**

- `400 Bad Request` - Missing plugin ID, invalid JSON body, or settings fail schema validation
- `401 Unauthorized` - Missing or invalid authentication token
- `403 Forbidden` - Insufficient permissions (caller is not an `admin`)
- `404 Not Found` - Plugin not found

---

## Backup Endpoints

All backup endpoints require the `admin` role. Backups are stored as NDJSON archives in the backup S3 bucket; a backup or restore job runs as an asynchronous Lambda job, and only one job may run at a time.

**Components** (selectable per backup/restore): `content`, `media_metadata`, `users`, `settings`, `comments`, `plugins`, `sections`, `themes`, plus `s3_media` (the media files themselves). A metadata-only backup excludes `s3_media`.

> **Scheduled backups:** the scheduler never includes `s3_media` in a *normal* (frequent) backup — media is backed up separately at most every 90 days. See [Get Backup Schedule](#get-backup-schedule).

### Create Backup

**Endpoint:** `POST /backup`

**Request Body:**

```json
{
  "components": ["content", "media_metadata", "users", "settings", "comments", "plugins", "sections", "themes"]
}
```

`components` is optional and defaults to all components. Unknown components are rejected.

**Response:** `201 Created` — the queued job record:

```json
{
  "id": "job-uuid",
  "type": "backup",
  "status": "queued",
  "components": ["..."],
  "progress": 0,
  "phase": "Queued",
  "created_at": 1736944800,
  "started_at": 0,
  "completed_at": 0,
  "error": null,
  "result": null,
  "created_by": "user-123"
}
```

**Error Responses:**

- `400 Bad Request` - Unknown components
- `409 Conflict` - A backup/restore job is already running

### Restore from Backup

**Endpoint:** `POST /backup/{id}/restore`

Restores from an existing archive. Same `components` body as create backup.

**Response:** `201 Created` — the queued restore job.

**Error Responses:**

- `400 Bad Request` - Unknown components
- `404 Not Found` - Archive not found or has no manifest
- `409 Conflict` - A backup/restore job is already running

### List Backup Jobs

**Endpoint:** `GET /backup/jobs`

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| limit | number | 50 | Max jobs to return |
| type | string | - | Filter by job type: `backup` or `restore` |

**Response:** `200 OK` — `{"jobs": [ /* job records */ ]}`

### Get Backup Job

**Endpoint:** `GET /backup/jobs/{jobId}`

**Response:** `200 OK` — the job record. `404 Not Found` if missing.

### Delete Backup Archive

**Endpoint:** `DELETE /backup/{id}`

Deletes all objects under the archive's S3 prefix.

**Response:** `200 OK`

```json
{
  "message": "Archive {id} deleted",
  "objects_deleted": 1234
}
```

### Download Backup File

**Endpoint:** `GET /backup/{id}/download/{file}`

Generates a presigned S3 URL for a file in the archive.

**Response:** `200 OK`

```json
{
  "url": "https://s3.us-west-2.amazonaws.com/...?X-Amz-...",
  "expires_in": 300
}
```

**Error Responses:**

- `404 Not Found` - File not found in archive

### Upload Backup File

**Endpoint:** `POST /backup/{id}/upload`

Generates a presigned S3 PUT URL for uploading a backup file into the archive (used by the restore flow).

**Response:** `200 OK` — presigned upload URL.

### Get Backup Schedule

**Endpoint:** `GET /backup/schedule`

Returns the stored backup schedule configuration. Scheduling is driven by a
daily EventBridge rule (`cms-scheduled-backup-{env}`) that invokes the backup
scheduler Lambda (`lambda/backup/scheduler.py`). On each run the scheduler:

- Runs a **normal backup** (all configured components **except** `s3_media`) on
  the configured `frequency` (`daily` / `weekly` / `monthly`).
- Runs a **media backup** (`s3_media` only) at most once every **90 days**
  (~3 months), independent of the normal frequency, because media archives are
  large and expensive to store.

The scheduler skips a run if a backup/restore job is already in progress, and
records the timestamp of the last normal and last media backup so the cadence
is respected across runs.

**Response:** `200 OK`

```json
{
  "schedule": {
    "enabled": false,
    "frequency": "daily",
    "components": ["..."],
    "retention": 7,
    "last_run": 0,
    "last_normal_backup": 0,
    "last_media_backup": 0
  }
}
```

`last_normal_backup` and `last_media_backup` are Unix timestamps (seconds) of
the most recent normal and media backups triggered by the scheduler; they are
maintained by the scheduler and are read-only via this API.

### Update Backup Schedule

**Endpoint:** `PUT /backup/schedule`

**Request Body:**

```json
{
  "enabled": true,
  "frequency": "daily",
  "components": ["content", "settings"],
  "retention": 7
}
```

| Field | Type | Description |
|-------|------|-------------|
| enabled | boolean | Enable/disable scheduled backups |
| frequency | string | `daily`, `weekly`, or `monthly` (normal backups; media is always every 90 days) |
| components | string[] | Components to include in normal backups (defaults to all; `s3_media` is excluded from normal backups and handled separately) |
| retention | number | Number of archives to keep (1–365, default 7) |

**Response:** `200 OK` — the updated schedule. The scheduler-managed
`last_normal_backup` / `last_media_backup` timestamps are preserved (they are
not overwritten by this endpoint).

**Error Responses:**

- `400 Bad Request` - Invalid frequency, retention out of range, or unknown components

---

## Error Responses

Error bodies are not fully uniform. Most endpoints return:

```json
{
  "error": "Human-readable error type",
  "message": "Human-readable detail"
}
```

Some endpoints (notably the plugin endpoints) additionally include a machine-readable `code` field:

```json
{
  "error": "Plugin not found",
  "code": "NOT_FOUND"
}
```

Codes used by plugin endpoints: `MISSING_REQUIRED_FIELD`, `INVALID_INPUT`, `NOT_FOUND`, `DATABASE_ERROR`, `RESOURCE_CONFLICT`, `INTERNAL_ERROR`.

### HTTP Status Codes

| Status Code | Description |
|-------------|-------------|
| 200 | OK - Request succeeded |
| 201 | Created - Resource created successfully |
| 400 | Bad Request - Invalid input or missing required fields |
| 401 | Unauthorized - Missing or invalid authentication token |
| 403 | Forbidden - Insufficient permissions |
| 404 | Not Found - Resource not found |
| 405 | Method Not Allowed - HTTP method not supported for the endpoint |
| 409 | Conflict - Resource conflict (e.g., duplicate slug or email) |
| 429 | Too Many Requests - Comment rate limit exceeded |
| 500 | Internal Server Error - Server error |

### Authentication & Authorization

- `401 Unauthorized` — missing or invalid `Authorization: Bearer <token>` header (returned by the `require_auth` decorator in Lambda handlers, or by the API Gateway Cognito authorizer for protected routes).
- `403 Forbidden` — valid token but the user's role is below the required level. Role hierarchy: `admin` > `editor` > `author` > `viewer`.

### Common Error Messages

| Message | Endpoint(s) | Meaning |
|---------|-------------|---------|
| Validation error | content create/update | Field validation failed |
| Conflict | content create/update | Slug already exists |
| Feature disabled | comments create | Comments disabled in settings |
| Rate limit exceeded | comments create | More than 5 comments/hour from this IP |
| User with this email already exists | auth register, users create | Duplicate email |

---

## Rate Limiting

- **Comment submissions:** 5 comments per hour per IP address (tracked in DynamoDB). The limit is skipped when CAPTCHA is enabled and the request carries the `x-captcha-verified: true` header set by the WAF.
- Exceeding the comment limit returns `429 Too Many Requests`.
- There are no general per-user/per-IP API rate limits or `X-RateLimit-*` response headers; protection relies on the Cognito authorizer, the WAF, and Lambda throttling alarms.

---


## CORS

The API supports Cross-Origin Resource Sharing (CORS) for browser-based applications.

**Allowed Origins:** All origins (`*`)

**Allowed Methods:** All methods

**Allowed Headers:** Content-Type, X-Amz-Date, Authorization, X-Api-Key, X-Amz-Security-Token

CORS headers are also attached to gateway error responses (4XX/5XX) so browsers can read them.

**Stage Throttling:** The API stage is configured with a rate limit of 100 requests/second and a burst limit of 200 requests (returns `429` when exceeded). This is separate from the comment rate limiting described above.

---

## Versioning

The API uses URL-based versioning. The current version is `v1`.

Future versions will be available at `/api/v2`, `/api/v3`, etc.

---

## Support

For API support and questions:
- Documentation: https://docs.your-domain.com
- GitHub Issues: https://github.com/your-org/serverless-cms/issues
- Email: support@your-domain.com
