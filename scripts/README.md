# Deployment Scripts

This directory contains scripts for deploying the Serverless CMS to AWS.

## Quick Start

### Full Deployment (Infrastructure + Frontend)

```bash
# Deploy everything to dev environment
./scripts/deploy-all.sh dev

# Deploy everything to production
./scripts/deploy-all.sh prod
```

## Available Scripts

### 1. deploy-all.sh

**Complete deployment** - Deploys infrastructure and frontend in one command.

```bash
./scripts/deploy-all.sh [environment] [options]
```

**Options:**
- `--skip-cdk` - Skip infrastructure deployment
- `--skip-frontend` - Skip frontend deployment
- `--skip-invalidate` - Skip CloudFront cache invalidation

**Examples:**
```bash
# Full deployment
./scripts/deploy-all.sh dev

# Deploy only frontend (infrastructure already exists)
./scripts/deploy-all.sh dev --skip-cdk

# Deploy without cache invalidation (faster)
./scripts/deploy-all.sh dev --skip-invalidate
```

### 2. deploy.sh

**Infrastructure deployment** - Deploys CDK stack (DynamoDB, S3, Lambda, API Gateway, etc.)

```bash
./scripts/deploy.sh [environment] [options]
```

**Options:**
- `--skip-build` - Skip TypeScript compilation
- `--outputs-file FILE` - Custom outputs file path (default: `cdk.out/outputs-{env}.json`)
- `--clean-buckets` - Delete orphaned S3 buckets before deployment (⚠️ deletes all data in them)

**Note:** Before deploying, `deploy.sh` runs `import-existing-buckets.sh` as a non-fatal check for
orphaned S3 buckets (buckets that exist in AWS but are not managed by the CloudFormation stack).
If orphans are detected it warns you and suggests importing or cleaning them up. In CI it
continues automatically; locally it prompts for confirmation.

**Examples:**
```bash
# Deploy infrastructure
./scripts/deploy.sh dev

# Deploy without rebuilding CDK
./scripts/deploy.sh dev --skip-build
```

### 3. generate-frontend-config.sh

**Generate frontend configuration** - Creates `.env` files from CDK outputs.

```bash
./scripts/generate-frontend-config.sh [environment] [outputs-file]
```

**Examples:**
```bash
# Generate config for dev environment
./scripts/generate-frontend-config.sh dev

# Use custom outputs file
./scripts/generate-frontend-config.sh dev cdk.out/custom-outputs.json
```

**Generates:**
- `frontend/admin-panel/.env` — `VITE_API_ENDPOINT`, `VITE_AWS_REGION`, `VITE_USER_POOL_ID`,
  `VITE_USER_POOL_CLIENT_ID`, `VITE_MEDIA_BUCKET`, `VITE_MEDIA_CDN_URL`, `VITE_ENVIRONMENT`
- `frontend/public-website/.env` — `VITE_API_URL`, `VITE_MEDIA_CDN_URL`, `VITE_ENVIRONMENT`
  (plus `VITE_CAPTCHA_SCRIPT_URL` / `VITE_CAPTCHA_API_KEY` when those environment variables
  are set)

If the CDK outputs file contains `null` values (CDK detected no changes and skipped deployment),
the script falls back to reading the values directly from the live CloudFormation stack
`ServerlessCmsStack-{env}`.

### 4. deploy-frontend.sh

**Frontend deployment** - Builds and deploys React applications to S3.

```bash
./scripts/deploy-frontend.sh [environment] [options]
```

**Options:**
- `--admin-only` - Deploy only admin panel
- `--public-only` - Deploy only public website
- `--skip-build` - Use existing dist folder
- `--skip-invalidate` - Skip CloudFront cache invalidation
- `--outputs-file FILE` - Custom outputs file path

**Examples:**
```bash
# Deploy both frontend apps
./scripts/deploy-frontend.sh dev

# Deploy only admin panel
./scripts/deploy-frontend.sh dev --admin-only

# Deploy without rebuilding (faster)
./scripts/deploy-frontend.sh dev --skip-build
```

### 5. build-frontend.sh

**Local build** - Builds frontend applications locally without deploying.

```bash
./scripts/build-frontend.sh [options]
```

**Options:**
- `--admin-only` - Build only admin panel
- `--public-only` - Build only public website
- `--clean` - Clean dist folders before building

**Examples:**
```bash
# Build both apps
./scripts/build-frontend.sh

# Build only admin panel
./scripts/build-frontend.sh --admin-only

# Clean build
./scripts/build-frontend.sh --clean
```

### 6. run-all-tests.sh

**Local test runner** - Runs backend (pytest), admin panel, public website (Vitest),
and infrastructure (CDK build + synth) tests, then prints a summary. This is what
`npm test` runs.

```bash
./scripts/run-all-tests.sh
```

### Other utility scripts

- `create-admin-user.sh [env]` - Interactively create an admin user in Cognito and add
  them to the `cms-users-{env}` DynamoDB table
- `reset-user-password.sh [env] [email]` - Generate a temporary password for an existing
  Cognito user (env must be dev, staging, or prod)
- `init-default-settings.sh [env]` - Seed default site settings into the
  `cms-settings-{env}` DynamoDB table (region from `$AWS_REGION`, default `us-east-1`)
- `migrate_wordpress.py --environment <env> --sql-file <dump.sql>` - Import WordPress
  content from a MySQL/MariaDB SQL dump into DynamoDB (idempotent via deterministic UUIDs)
- `backfill_media_search_key.py [env] [--dry-run]` - One-time backfill of the denormalized
  `search_key` attribute on existing media items
- `update_content_authors.py <source-env> <target-env> [--dry-run]` - One-off migration
  rewriting content author fields between environments
- `create_architecture_article.py [--env <env>]` - Create/update the architecture
  article content entry
- `cleanup-old-resources.sh [--dry-run] [--yes]` - Delete Cognito user pools and
  S3 buckets matching the project naming convention that are **not** referenced
  by any current `cdk.out/outputs-<env>.json`. Fail-safe by design: it aborts if
  any environment's outputs file is missing (so a missing file is never treated
  as "everything is orphaned"), skips non-empty buckets, and requires an
  interactive confirmation (or `--yes`) before deleting in live mode. Use
  `--dry-run` to preview.

## NPM Scripts

You can also use npm scripts from the root directory:

```bash
# Infrastructure deployment
npm run deploy:dev
npm run deploy:staging
npm run deploy:prod

# Full deployment (infrastructure + frontend)
npm run deploy:all:dev
npm run deploy:all:staging
npm run deploy:all:prod

# Frontend deployment only
npm run deploy:frontend:dev
npm run deploy:frontend:staging
npm run deploy:frontend:prod

# Generate frontend config
npm run config:frontend:dev
npm run config:frontend:staging
npm run config:frontend:prod

# Build frontend locally
npm run build:frontend
```

## Deployment Workflow

### First Time Deployment

1. **Deploy infrastructure:**
   ```bash
   ./scripts/deploy.sh dev
   ```

2. **Generate frontend config:**
   ```bash
   ./scripts/generate-frontend-config.sh dev
   ```

3. **Deploy frontend:**
   ```bash
   ./scripts/deploy-frontend.sh dev
   ```

Or use the all-in-one script:
```bash
./scripts/deploy-all.sh dev
```

### Updating Infrastructure Only

```bash
./scripts/deploy.sh dev
```

### Updating Frontend Only

```bash
./scripts/deploy-frontend.sh dev
```

### Quick Frontend Update (No Rebuild)

If you've already built locally and just want to upload:

```bash
./scripts/deploy-frontend.sh dev --skip-build
```

## Environment Files

After running `generate-frontend-config.sh`, you'll have:

**frontend/admin-panel/.env:**
```env
VITE_API_ENDPOINT=https://xxx.execute-api.us-west-2.amazonaws.com/dev/api/v1
VITE_AWS_REGION=us-west-2
VITE_USER_POOL_ID=us-west-2_xxxxxxxxx
VITE_USER_POOL_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
VITE_MEDIA_BUCKET=serverless-cms-media-dev-xxxxxxxxxxxx
VITE_MEDIA_CDN_URL=https://xxxx.cloudfront.net
VITE_ENVIRONMENT=dev
```

**frontend/public-website/.env:**
```env
VITE_API_URL=https://xxx.execute-api.us-west-2.amazonaws.com/dev/api/v1
VITE_MEDIA_CDN_URL=https://xxxx.cloudfront.net
VITE_ENVIRONMENT=dev
```

## Outputs File

CDK outputs are saved to `cdk.out/outputs-{environment}.json` and contain:

- API Gateway URLs
- Cognito User Pool IDs
- S3 bucket names
- CloudFront distribution IDs
- CloudFront URLs
- Custom domain URLs (if configured)

## Troubleshooting

### Script Permission Denied

Make scripts executable:
```bash
chmod +x scripts/*.sh
```

### jq Command Not Found

Install jq:
- macOS: `brew install jq`
- Linux: `apt-get install jq` or `yum install jq`

### AWS Credentials Not Configured

Configure AWS CLI:
```bash
aws configure
```

### CDK Not Bootstrapped

Bootstrap CDK (first time only):
```bash
cdk bootstrap aws://ACCOUNT-ID/REGION
```

### CloudFront Changes Not Visible

Wait for cache invalidation (5-15 minutes) or manually invalidate:
```bash
aws cloudfront create-invalidation \
  --distribution-id DISTRIBUTION_ID \
  --paths "/*"
```

## See Also

- [DEPLOYMENT.md](../docs/DEPLOYMENT.md) - Complete deployment guide
- [README.md](../README.md) - Project overview
- [SETUP.md](../docs/SETUP.md) - Development setup
