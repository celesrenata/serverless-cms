# CloudFront Distribution Setup

This document describes the CloudFront distribution configuration for the Serverless CMS.

## Overview

Three CloudFront distributions are configured (see `lib/constructs/cdn.ts`):
1. **Admin Distribution** - Serves the admin panel React application
2. **Public Distribution** - Serves the public website React application
3. **Media Distribution** - Serves media files from the media bucket (no custom domain; its URL is exposed as the `MediaUrl` stack output and used as `VITE_MEDIA_CDN_URL` in the frontends)

All three distributions include:
- S3 origins (via Origin Access Identities) for static assets (HTML, CSS, JS, images, media)
- The Admin and Public distributions also include an API Gateway origin for `/api/*` endpoints
- HTTPS redirect enforcement
- Security headers
- Error page handling for SPA routing (Admin and Public distributions only)

## Features Implemented

### Cache Policies

1. **Static Assets Cache Policy** (`cms-static-assets-v2-{environment}`)
   - Long TTL (7 days default, 365 days max)
   - Gzip and Brotli compression enabled
   - No query string or cookie forwarding
   - Used for: HTML, CSS, JS, images from S3, and media files

2. **API Cache Policy** (`cms-api-auth-v3-{environment}`)
   - Minimal caching (default/max TTL of 1 second)
   - Forwards the `Authorization` header and all query strings (cookies are not forwarded)
   - Used for: `/api/*` endpoints

### Security Headers

- Content-Type-Options: nosniff
- Frame-Options: DENY
- Referrer-Policy: strict-origin-when-cross-origin
- Strict-Transport-Security: max-age=31536000; includeSubDomains
- X-XSS-Protection: 1; mode=block
- CORS headers for cross-origin requests

### Error Handling

The Admin and Public distributions handle 403 and 404 errors by serving `/index.html` (HTTP 200, 5-minute TTL) to support client-side routing in React SPAs.

## Custom Domain Configuration (Optional)

All environments currently pass a `domainName` (`serverless.celestium.life`) via `bin/app.ts`; dev and staging add a subdomain (`dev.`/`staging.`), prod uses the root domain with aliases `celestium.life` and `www.celestium.life`. When a `domainName` is provided, the following will be configured:

1. **ACM Certificate** (DNS-validated via Route53, created in `us-east-1`)
   - Domain: the primary environment domain (e.g., `dev.serverless.celestium.life` for dev, or `serverless.celestium.life` for prod)
   - Subject Alternative Names: `www.`, `admin.`, and `media.` variants of that domain, plus any `rootDomainAliases` (prod: `celestium.life`, `www.celestium.life`)

2. **CloudFront Domain Names**
   - Admin: `admin.{subdomain}.{domainName}` (e.g., `admin.dev.serverless.celestium.life`)
   - Public: `{subdomain}.{domainName}` and `www.{subdomain}.{domainName}`, plus root domain aliases in prod

3. **Route53 DNS Records**
   - A record for the admin domain → Admin CloudFront distribution
   - A record for the public domain → Public CloudFront distribution
   - A record for the www domain → Public CloudFront distribution

## Deployment

### Deploy an Environment

The environment (dev/staging/prod) is selected via CDK context:

```bash
cdk deploy --context environment=dev
```

Or through the deployment scripts:

```bash
./scripts/deploy-all.sh dev
```

**Note:** The Route53 hosted zone for the root domain (`celestium.life`) must already exist in your AWS account.

## Outputs

After deployment, the following outputs will be available:

- `AdminDistributionId` - CloudFront distribution ID for admin panel
- `AdminDistributionDomainName` - CloudFront domain for admin panel
- `AdminUrl` - Full HTTPS URL for admin panel
- `PublicDistributionId` - CloudFront distribution ID for public website
- `PublicDistributionDomainName` - CloudFront domain for public website
- `PublicUrl` - Full HTTPS URL for public website
- `MediaDistributionId` - CloudFront distribution ID for media
- `MediaDistributionDomainName` - CloudFront domain for media
- `MediaUrl` - Full HTTPS URL for media (used as `VITE_MEDIA_CDN_URL`)

If custom domain is configured:
- `DomainName` - Custom domain name
- `AdminCustomUrl` - Custom domain URL for admin panel
- `PublicCustomUrl` - Custom domain URL for public website
- `CertificateArn` - ACM certificate ARN
- `HostedZoneId` - Route53 hosted zone ID

## Frontend Configuration

Frontend `.env` files are generated automatically by `scripts/generate-frontend-config.sh` from stack outputs:

### Admin Panel (.env)
```
VITE_API_ENDPOINT=<ApiEndpoint output, e.g. https://<api-id>.execute-api.<region>.amazonaws.com/dev/api/v1>
VITE_AWS_REGION=<region derived from UserPoolArn>
VITE_USER_POOL_ID=<UserPoolId>
VITE_USER_POOL_CLIENT_ID=<UserPoolClientId>
VITE_MEDIA_BUCKET=<MediaBucketName>
VITE_MEDIA_CDN_URL=<MediaUrl>
VITE_ENVIRONMENT=<environment>
```

### Public Website (.env)
```
VITE_API_URL=<ApiEndpoint output>
VITE_MEDIA_CDN_URL=<MediaUrl>
VITE_ENVIRONMENT=<environment>
```

If `CAPTCHA_SCRIPT_URL` and `CAPTCHA_API_KEY` are set, `VITE_CAPTCHA_SCRIPT_URL` and `VITE_CAPTCHA_API_KEY` are also written to the public website `.env`.

The Admin and Public distributions also proxy `/api/*` to API Gateway (origin path `/{environment}`), so the CloudFront domain names can be used directly as the API base URL if you prefer custom-domain URLs.

## Cache Invalidation

After deploying new frontend code, invalidate the CloudFront cache:

```bash
# Admin distribution
aws cloudfront create-invalidation \
  --distribution-id <AdminDistributionId> \
  --paths "/*"

# Public distribution
aws cloudfront create-invalidation \
  --distribution-id <PublicDistributionId> \
  --paths "/*"
```

## Performance Considerations

- **Price Class**: All three distributions use `PRICE_CLASS_100` (North America and Europe only) for cost optimization
- **HTTP Version**: HTTP/2 and HTTP/3 enabled for better performance on the Admin and Public distributions (the Media distribution uses default HTTP/2)
- **Compression**: Gzip and Brotli enabled for static assets (Admin, Public, and Media distributions)
- **TLS**: Minimum TLS 1.2 enforced on the Admin and Public distributions

## Security Considerations

- Origin Access Identity (OAI) restricts S3 bucket access to CloudFront only
- HTTPS redirect enforced on all requests
- Security headers prevent common web vulnerabilities
- API endpoints require proper authentication headers
