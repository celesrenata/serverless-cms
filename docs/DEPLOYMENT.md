# Deployment Guide

This comprehensive guide covers deploying the Serverless CMS to AWS, from initial setup to production deployment and ongoing maintenance.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Initial Setup](#initial-setup)
- [Deployment Methods](#deployment-methods)
- [Environment Configuration](#environment-configuration)
- [Post-Deployment Setup](#post-deployment-setup)
- [Deployment Outputs](#deployment-outputs)
- [Custom Domain Setup](#custom-domain-setup)
- [Monitoring and Logging](#monitoring-and-logging)
- [Troubleshooting](#troubleshooting)
- [CI/CD Integration](#cicd-integration)
- [Cost Optimization](#cost-optimization)
- [Backup and Recovery](#backup-and-recovery)
- [Security Best Practices](#security-best-practices)
- [Cleanup](#cleanup)

---

## Prerequisites

Before deploying, ensure you have:

1. **AWS CLI** installed and configured with appropriate credentials
   ```bash
   aws configure
   ```

2. **Node.js** (v18 or later) and npm installed

3. **AWS CDK** installed globally (optional, but recommended)
   ```bash
   npm install -g aws-cdk
   ```

4. **jq** installed for JSON parsing (used by deployment scripts)
   - macOS: `brew install jq`
   - Linux: `apt-get install jq` or `yum install jq`

5. **AWS Account** with appropriate permissions to create:
   - DynamoDB tables
   - S3 buckets
   - Lambda functions
   - API Gateway
   - Cognito User Pools
   - CloudFront distributions
   - IAM roles and policies
   - EventBridge rules (for scheduled publishing)

6. **Python 3.12** installed (for Lambda functions)

7. **Git** installed for version control

---

## Initial Setup

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/serverless-cms.git
cd serverless-cms
```

### 2. Install Dependencies

Install all project dependencies:

```bash
# Install root dependencies (CDK)
npm install

# Install admin panel dependencies
cd frontend/admin-panel
npm install
cd ../..

# Install public website dependencies
cd frontend/public-website
npm install
cd ../..
```

### 3. Bootstrap AWS CDK

If this is your first time using CDK in your AWS account/region:

```bash
cdk bootstrap aws://ACCOUNT-ID/REGION
```

Replace `ACCOUNT-ID` with your AWS account ID and `REGION` with your target region (e.g., `us-east-1`).

### 4. Configure Environments

Environment configuration lives in `bin/app.ts`. The `envConfig` map defines the account, region, domain name, subdomain, root domain aliases, and alarm email for each environment:

```typescript
const envConfig = {
  dev: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'us-west-2',
    domainName: 'serverless.celestium.life',
    subdomain: 'dev',
    rootDomainAliases: undefined,
    alarmEmail: process.env.ALARM_EMAIL, // Optional
  },
  staging: {
    // ... same shape as dev, with subdomain: 'staging'
  },
  prod: {
    // ... same as dev, but subdomain: undefined (uses root domain)
    // and rootDomainAliases: ['celestium.life', 'www.celestium.life']
  },
};
```

The active environment is selected with CDK context: `cdk deploy --context environment=dev` (the deployment scripts and npm scripts already do this; `dev` is the default).

**Note:** For custom domains, you must have a Route53 hosted zone already set up (the stack looks up the zone for the root domain of `domainName`).

---

## Deployment Methods

### Method 1: Full Deployment (Recommended)

Deploy both infrastructure and frontend applications in one command:

```bash
# Deploy to dev environment
./scripts/deploy-all.sh dev

# Deploy to staging environment
./scripts/deploy-all.sh staging

# Deploy to production environment
./scripts/deploy-all.sh prod
```

Or using npm scripts:

```bash
npm run deploy:all:dev
npm run deploy:all:staging
npm run deploy:all:prod
```

### Method 2: Step-by-Step Deployment

#### Step 1: Deploy Infrastructure

Deploy the CDK stack (DynamoDB, S3, Lambda, API Gateway, Cognito, CloudFront):

```bash
./scripts/deploy.sh dev
```

Or using npm:

```bash
npm run deploy:dev
```

This will:
- Build the CDK TypeScript code
- Synthesize CloudFormation templates
- Deploy the stack to AWS
- Save outputs to `cdk.out/outputs-dev.json`

#### Step 2: Generate Frontend Configuration

Generate `.env` files for frontend applications from CDK outputs:

```bash
./scripts/generate-frontend-config.sh dev
```

Or using npm:

```bash
npm run config:frontend:dev
```

This creates:
- `frontend/admin-panel/.env`
- `frontend/public-website/.env`

#### Step 3: Deploy Frontend Applications

Build and deploy frontend applications to S3:

```bash
./scripts/deploy-frontend.sh dev
```

Or using npm:

```bash
npm run deploy:frontend:dev
```

This will:
- Install dependencies (if needed)
- Build both React applications
- Upload to S3 buckets
- Invalidate CloudFront caches

## Deployment Script Options

### deploy-all.sh Options

```bash
./scripts/deploy-all.sh [environment] [options]

Options:
  --skip-cdk          Skip CDK infrastructure deployment
  --skip-frontend     Skip frontend deployment
  --skip-invalidate   Skip CloudFront cache invalidation
```

Examples:

```bash
# Deploy only frontend (infrastructure already deployed)
./scripts/deploy-all.sh dev --skip-cdk

# Deploy only infrastructure
./scripts/deploy-all.sh dev --skip-frontend

# Deploy without CloudFront invalidation (faster, but changes may not be visible immediately)
./scripts/deploy-all.sh dev --skip-invalidate
```

### deploy.sh Options

```bash
./scripts/deploy.sh [environment] [options]

Options:
  --skip-build       Skip CDK build step
  --outputs-file     Save stack outputs to file (default: outputs-{env}.json)
  --clean-buckets    Delete orphaned S3 buckets before deployment
```

### deploy-frontend.sh Options

```bash
./scripts/deploy-frontend.sh [environment] [options]

Options:
  --admin-only       Deploy only admin panel
  --public-only      Deploy only public website
  --skip-build       Skip build step (use existing dist folder)
  --skip-invalidate  Skip CloudFront cache invalidation
  --outputs-file     CDK outputs file (default: cdk.out/outputs-{env}.json)
```

Examples:

```bash
# Deploy only admin panel
./scripts/deploy-frontend.sh dev --admin-only

# Deploy only public website
./scripts/deploy-frontend.sh dev --public-only

# Deploy without rebuilding (faster for quick updates)
./scripts/deploy-frontend.sh dev --skip-build
```

## Building Frontend Locally

To build frontend applications without deploying:

```bash
./scripts/build-frontend.sh
```

Or using npm:

```bash
npm run build:frontend
```

Options:

```bash
./scripts/build-frontend.sh [options]

Options:
  --admin-only    Build only admin panel
  --public-only   Build only public website
  --clean         Clean dist folders before building
```

## Environment Configuration

### CDK Environments

Environment configuration lives in `bin/app.ts` (the `envConfig` map). The default region is `us-west-2` (overridable via the `CDK_DEFAULT_REGION` environment variable), and each environment is selected via CDK context (`--context environment=dev|staging|prod`, default `dev`):

| Environment | Region (default) | Domain | Subdomain | Root Domain Aliases |
|-------------|------------------|--------|-----------|---------------------|
| dev | us-west-2 | serverless.celestium.life | dev | — |
| staging | us-west-2 | serverless.celestium.life | staging | — |
| prod | us-west-2 | serverless.celestium.life | (none — uses root) | celestium.life, www.celestium.life |

The optional `ALARM_EMAIL` environment variable wires the alarm email into SNS subscriptions for monitoring and SES bounce/complaint topics.

### Frontend Environment Variables

After deployment, frontend `.env` files are auto-generated by `scripts/generate-frontend-config.sh` from the CDK stack outputs:

**Admin Panel** (`frontend/admin-panel/.env`):
```env
VITE_API_ENDPOINT=https://xxx.execute-api.us-west-2.amazonaws.com/dev/api/v1
VITE_AWS_REGION=us-west-2
VITE_USER_POOL_ID=us-west-2_xxxxxxxxx
VITE_USER_POOL_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
VITE_MEDIA_BUCKET=serverless-cms-media-dev-776053071238
VITE_MEDIA_CDN_URL=https://xxxx.cloudfront.net
VITE_ENVIRONMENT=dev
```

**Public Website** (`frontend/public-website/.env`):
```env
VITE_API_URL=https://xxx.execute-api.us-west-2.amazonaws.com/dev/api/v1
VITE_MEDIA_CDN_URL=https://xxxx.cloudfront.net
VITE_ENVIRONMENT=dev
```

If the `CAPTCHA_SCRIPT_URL` and `CAPTCHA_API_KEY` environment variables are set, they are also written to the public website `.env` as `VITE_CAPTCHA_SCRIPT_URL` and `VITE_CAPTCHA_API_KEY` (otherwise CAPTCHA is disabled).

## Post-Deployment Setup

### 1. Create Admin User

After deployment, create your first admin user in Cognito:

```bash
# Get User Pool ID from outputs (stack name is ServerlessCmsStack-{environment})
USER_POOL_ID=$(jq -r '."ServerlessCmsStack-dev".UserPoolId' cdk.out/outputs-dev.json)

# Create user (replace example.com with your domain). The user pool's
# custom attribute for roles is `custom:role`.
aws cognito-idp admin-create-user \
  --user-pool-id $USER_POOL_ID \
  --username admin@YOUR_DOMAIN.com \
  --user-attributes Name=email,Value=admin@YOUR_DOMAIN.com Name=email_verified,Value=true Name=custom:role,Value=admin \
  --temporary-password 'TempPassword123!' \
  --message-action SUPPRESS
```

> Note: there is a helper script `scripts/create-admin-user.sh` for this step.

**Password Requirements (Cognito password policy in `lib/constructs/auth.ts`):**
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character

Temporary passwords expire after 7 days. The user pool requires email sign-in
(`signInAliases: { email: true }`), self sign-up is disabled, and email is auto-verified.

### 2. Access the Admin Panel

Get the Admin Panel URL from deployment outputs:

```bash
jq -r '."ServerlessCmsStack-dev".AdminUrl' cdk.out/outputs-dev.json
```

Or if using custom domain:

```bash
jq -r '."ServerlessCmsStack-dev".AdminCustomUrl' cdk.out/outputs-dev.json
```

### 3. First Login

1. Navigate to the Admin Panel URL
2. Log in with the email and temporary password
3. You'll be prompted to change your password
4. After changing password, you can start creating content!

### 4. Configure Site Settings

After logging in:

1. Navigate to Settings in the admin panel
2. Configure:
   - Site title
   - Site description
   - Default theme
   - Any other global settings

### 5. Create Additional Users (Optional)

Create additional users with different roles:

```bash
# Create an editor (replace example.com with your domain)
aws cognito-idp admin-create-user \
  --user-pool-id $USER_POOL_ID \
  --username editor@YOUR_DOMAIN.com \
  --user-attributes Name=email,Value=editor@YOUR_DOMAIN.com Name=email_verified,Value=true Name=custom:role,Value=editor \
  --temporary-password 'TempPassword123!' \
  --message-action SUPPRESS

# Create an author (replace example.com with your domain)
aws cognito-idp admin-create-user \
  --user-pool-id $USER_POOL_ID \
  --username author@YOUR_DOMAIN.com \
  --user-attributes Name=email,Value=author@YOUR_DOMAIN.com Name=email_verified,Value=true Name=custom:role,Value=author \
  --temporary-password 'TempPassword123!' \
  --message-action SUPPRESS
```

**User Roles:**
- `admin` - Full system access
- `editor` - Content and media management
- `author` - Create and edit own content
- `viewer` - Read-only access

---

## Deployment Outputs

After deployment, the following outputs are available:

### Infrastructure Outputs

- **Environment**: Deployment environment (dev/staging/prod)
- **ApiUrl**: API Gateway base URL
- **ApiId**: API Gateway REST API ID
- **ApiEndpoint**: API Gateway v1 endpoint (`{ApiUrl}api/v1`)
- **UserPoolId**: Cognito User Pool ID
- **UserPoolClientId**: Cognito User Pool Client ID
- **UserPoolArn**: Cognito User Pool ARN
- **AdminUrl**: Admin Panel CloudFront URL
- **PublicUrl**: Public Website CloudFront URL
- **MediaUrl**: Media CloudFront URL (used as `VITE_MEDIA_CDN_URL`)
- **AdminBucketName / AdminBucketWebsiteUrl**: S3 bucket for admin panel and its static website URL
- **PublicBucketName / PublicBucketWebsiteUrl**: S3 bucket for public website and its static website URL
- **MediaBucketName**: S3 bucket for media files
- **BackupBucketName**: S3 bucket for backup archives
- **AdminDistributionId / AdminDistributionDomainName**: CloudFront distribution ID and domain for admin panel
- **PublicDistributionId / PublicDistributionDomainName**: CloudFront distribution ID and domain for public website
- **MediaDistributionId / MediaDistributionDomainName**: CloudFront distribution ID and domain for media
- **SchedulerFunctionName / SchedulerFunctionArn**: Scheduled-publish Lambda
- **ContentTableName / MediaTableName / UsersTableName / SettingsTableName / PluginsTableName / SectionsTableName / ThemesTableName**: DynamoDB table names
- **AlarmTopicArn / AlarmTopicName**: SNS topic for CloudWatch alarms
- **SesFromEmail / SesConfigurationSetName**: SES sender address and configuration set
- **SesBounceTopicArn / SesComplaintTopicArn**: SNS topics for SES bounces/complaints
- **WebAclArn / WebAclId**: WAF Web ACL ARN and ID
- **Phase2DashboardName**: CloudWatch dashboard name (`cms-phase2-{env}`)

### Custom Domain Outputs (if configured)

- **DomainName**: Custom domain name
- **AdminCustomUrl**: Admin Panel custom domain URL
- **PublicCustomUrl**: Public Website custom domain URL
- **CertificateArn**: ACM certificate ARN
- **HostedZoneId**: Route53 hosted zone ID

---

## Custom Domain Setup

### Prerequisites

1. **Domain registered** with any registrar
2. **Route53 Hosted Zone** created for your domain
3. **ACM Certificate** in us-east-1 (for CloudFront) — the stack creates one automatically via `acm.DnsValidatedCertificate` when `domainName` is set, so you normally don't need to create one manually
4. **AWS CDK** installed and configured (if not using GitHub Actions)

### Step 1: Create ACM Certificate (Optional)

The stack automatically creates a DNS-validated certificate in `us-east-1` covering the environment domain plus `www.`, `admin.`, and `media.` subdomains (plus root domain aliases in prod). If you prefer to manage the certificate manually:

```bash
# Request certificate (replace YOUR_DOMAIN with your actual domain, e.g., example.com)
aws acm request-certificate \
  --domain-name YOUR_DOMAIN.com \
  --subject-alternative-names "*.YOUR_DOMAIN.com" \
  --validation-method DNS \
  --region us-east-1

# Get certificate ARN
CERT_ARN=$(aws acm list-certificates --region us-east-1 \
  --query "CertificateSummaryList[?DomainName=='your-domain.com'].CertificateArn" \
  --output text)

# Get validation records
aws acm describe-certificate \
  --certificate-arn $CERT_ARN \
  --region us-east-1 \
  --query "Certificate.DomainValidationOptions[0].ResourceRecord"
```

### Step 2: Add DNS Validation Records

Add the CNAME records to your Route53 hosted zone to validate the certificate. (With `DnsValidatedCertificate`, this happens automatically.)

### Step 3: Configure Environment

Update the environment's entry in the `envConfig` map in `bin/app.ts`:

```typescript
prod: {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION || 'us-west-2',
  domainName: 'serverless.celestium.life',
  subdomain: undefined, // prod uses the root domain
  rootDomainAliases: ['celestium.life', 'www.celestium.life'],
  alarmEmail: process.env.ALARM_EMAIL,
},
```

### Step 4: Deploy with Custom Domain

```bash
./scripts/deploy-all.sh prod
```

The CDK stack will:
1. Create CloudFront distributions with custom domains
2. Create Route53 A records pointing to CloudFront
3. Configure SSL/TLS with your ACM certificate

### Step 5: Verify DNS Propagation

```bash
# Check admin panel
dig admin.your-domain.com

# Check public website
dig www.your-domain.com
```

DNS propagation can take up to 48 hours, but usually completes within minutes.

---

## Monitoring and Logging

### CloudWatch Logs

All Lambda functions log to CloudWatch Logs. Functions are named `cms-{handler}-{environment}` (e.g., `cms-content-handler-dev`, `cms-media-handler-prod`, `cms-scheduler-prod`):

```bash
# List log groups
aws logs describe-log-groups --log-group-name-prefix /aws/lambda/cms-

# Tail logs for a specific function
aws logs tail /aws/lambda/cms-content-handler-dev --follow
```

### CloudWatch Metrics

Monitor key metrics:

1. **Lambda Metrics:**
   - Invocations
   - Duration
   - Errors
   - Throttles

2. **API Gateway Metrics:**
   - Request count
   - Latency
   - 4XX/5XX errors

3. **DynamoDB Metrics:**
   - Read/Write capacity units
   - Throttled requests
   - System errors

### CloudWatch Alarms

Set up alarms for critical metrics:

> Note: the stack already creates alarms for every Lambda function, API Gateway, and DynamoDB table (see `docs/MONITORING.md`). The example below shows how to add an ad-hoc alarm.

```bash
# Create an ad-hoc alarm for Lambda errors
aws cloudwatch put-metric-alarm \
  --alarm-name cms-content-handler-errors-adhoc \
  --alarm-description "Alert on content handler errors" \
  --metric-name Errors \
  --namespace AWS/Lambda \
  --statistic Sum \
  --period 300 \
  --evaluation-periods 1 \
  --threshold 10 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=FunctionName,Value=cms-content-handler-dev
```

### X-Ray Tracing

X-Ray tracing is not enabled on the Lambda functions by default. To enable it, set `tracing: lambda.Tracing.ACTIVE` on the function definitions in `lib/constructs/lambda-api.ts` / `lib/constructs/backup.ts`, then:

1. View traces in AWS X-Ray console
2. Analyze performance bottlenecks
3. Debug errors across services

### Application Monitoring

Monitor application-level metrics:

```python
# In Lambda functions
import json
from datetime import datetime

def handler(event, context):
    start_time = datetime.now()
    
    try:
        # Your code
        result = process_content(event)
        
        # Log success metrics
        duration = (datetime.now() - start_time).total_seconds()
        print(json.dumps({
            'metric': 'content_create_success',
            'duration': duration,
            'content_type': event.get('type')
        }))
        
        return result
    except Exception as e:
        # Log error metrics
        print(json.dumps({
            'metric': 'content_create_error',
            'error': str(e),
            'content_type': event.get('type')
        }))
        raise
```

---

## Troubleshooting

### CDK Deployment Fails

1. **Bootstrap CDK** (first time only):
   ```bash
   cdk bootstrap aws://ACCOUNT-ID/REGION
   ```

2. **Check AWS credentials**:
   ```bash
   aws sts get-caller-identity
   ```

3. **View detailed error**:
   ```bash
   cdk deploy --context environment=dev --verbose
   ```

### Frontend Build Fails

1. **Clear node_modules and reinstall**:
   ```bash
   cd frontend/admin-panel
   rm -rf node_modules package-lock.json
   npm install
   ```

2. **Check Node.js version**:
   ```bash
   node --version  # Should be v18 or later
   ```

### CloudFront Cache Issues

If changes aren't visible after deployment:

1. **Manually invalidate cache**:
   ```bash
   aws cloudfront create-invalidation \
     --distribution-id DISTRIBUTION_ID \
     --paths "/*"
   ```

2. **Wait for invalidation** (can take 5-15 minutes)

3. **Hard refresh browser** (Ctrl+Shift+R or Cmd+Shift+R)

### Permission Errors

Ensure your AWS user/role has permissions for:
- CloudFormation
- DynamoDB
- S3
- Lambda
- API Gateway
- Cognito
- CloudFront
- IAM
- Route53 (if using custom domains)
- ACM (if using custom domains)
- EventBridge (for scheduled publishing)
- CloudWatch Logs

**Minimum IAM Policy:**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "cloudformation:*",
        "dynamodb:*",
        "s3:*",
        "lambda:*",
        "apigateway:*",
        "cognito-idp:*",
        "cloudfront:*",
        "iam:*",
        "route53:*",
        "acm:*",
        "events:*",
        "logs:*"
      ],
      "Resource": "*"
    }
  ]
}
```

### Lambda Function Errors

Check CloudWatch Logs for detailed error messages:

```bash
# View recent errors
aws logs filter-log-events \
  --log-group-name /aws/lambda/cms-content-handler-dev \
  --filter-pattern "ERROR" \
  --max-items 10
```

Common issues:
- **Timeout errors**: Increase Lambda timeout in CDK stack
- **Memory errors**: Increase Lambda memory allocation
- **Permission errors**: Check IAM role permissions
- **Import errors**: Ensure all dependencies are included

### DynamoDB Throttling

If you see throttling errors:

1. **Check metrics**:
   ```bash
   aws cloudwatch get-metric-statistics \
     --namespace AWS/DynamoDB \
     --metric-name ThrottledRequests \
     --dimensions Name=TableName,Value=cms-content-dev \
     --start-time [DATE_START]T00:00:00Z \
     --end-time [DATE_END]T00:00:00Z \
     --period 3600 \
     --statistics Sum
   ```

2. **Enable auto-scaling** (if needed for production)
3. **Use PAY_PER_REQUEST billing mode** (already configured)

### S3 Upload Failures

Common S3 issues:

1. **CORS errors**: Check S3 bucket CORS configuration
2. **Size limits**: Ensure files are under Lambda payload limit (6MB)
3. **Permission errors**: Verify Lambda has S3 write permissions

### API Gateway 502 Errors

502 errors usually indicate Lambda function failures:

1. Check CloudWatch Logs for the Lambda function
2. Verify Lambda timeout is sufficient
3. Check for unhandled exceptions in code

---

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Deploy to AWS

on:
  push:
    branches:
      - main

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'
      
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-west-2
      
      - name: Install dependencies
        run: npm install
      
      - name: Deploy
        run: ./scripts/deploy-all.sh prod
```

## Cost Optimization

### Development Environment

For cost savings in dev:

1. **Use PAY_PER_REQUEST billing** (already configured)
   - No minimum charges
   - Pay only for actual requests

2. **Set shorter retention periods for logs**:
   ```bash
   aws logs put-retention-policy \
     --log-group-name /aws/lambda/cms-content-handler-dev \
     --retention-in-days 7
   ```

3. **Use smaller Lambda memory sizes** for low-traffic functions

4. **CloudFront price class 100** (North America & Europe only) is already configured on all three distributions:
   ```typescript
   priceClass: cloudfront.PriceClass.PRICE_CLASS_100
   ```

5. **Delete unused resources** regularly

### Production Environment

For production optimization:

1. **Enable DynamoDB auto-scaling** if traffic is predictable:
   ```typescript
   const table = new dynamodb.Table(this, 'ContentTable', {
     billingMode: dynamodb.BillingMode.PROVISIONED,
     readCapacity: 5,
     writeCapacity: 5,
   });
   
   table.autoScaleReadCapacity({
     minCapacity: 5,
     maxCapacity: 100,
   }).scaleOnUtilization({ targetUtilizationPercent: 70 });
   ```

2. **Configure CloudWatch alarms** for cost monitoring

3. **Set up S3 lifecycle policies** for old media (not configured by default; the backup bucket already transitions objects to GLACIER after 90 days):
   ```typescript
   mediaBucket.addLifecycleRule({
     id: 'archive-old-media',
     transitions: [
       {
         storageClass: s3.StorageClass.INTELLIGENT_TIERING,
         transitionAfter: Duration.days(90),
       },
     ],
   });
   ```

4. **Use Lambda provisioned concurrency** only for critical functions

5. **Enable CloudFront compression** (already configured)

6. **Monitor and optimize Lambda memory** based on actual usage

### Cost Monitoring

Set up billing alerts:

```bash
# Create SNS topic for billing alerts
aws sns create-topic --name billing-alerts

# Subscribe to topic
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:123456789:billing-alerts \
  --protocol email \
  --notification-endpoint your-email@example.com

# Create billing alarm
aws cloudwatch put-metric-alarm \
  --alarm-name monthly-billing-alert \
  --alarm-description "Alert when monthly bill exceeds $100" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 21600 \
  --evaluation-periods 1 \
  --threshold 100 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=Currency,Value=USD
```

### Estimated Monthly Costs

**Development (low traffic):**
- DynamoDB: $1-5
- Lambda: $0-2
- S3: $1-3
- CloudFront: $1-5
- API Gateway: $1-3
- Cognito: $0 (free tier)
- **Total: ~$5-20/month**

**Production (moderate traffic - 10k requests/day):**
- DynamoDB: $10-30
- Lambda: $5-15
- S3: $5-20
- CloudFront: $10-50
- API Gateway: $10-30
- Cognito: $0-5
- **Total: ~$40-150/month**

---

## Backup and Recovery

> The stack includes a built-in backup system: a `cms-backup-api-{env}` / `cms-backup-executor-{env}` / `cms-restore-executor-{env}` set of Lambdas writing to the `serverless-cms-backups-{env}-776053071238` bucket (see `lib/constructs/backup.ts`), managed through the admin panel's Backup UI (API endpoints under `/api/v1/backup`). Point-in-Time Recovery is enabled on all DynamoDB tables by the CDK stack. The CLI-based backup scripts (`scripts/backup.py`, `scripts/restore.py`) provide a local-archive alternative.

### Scheduled Backups

A `cms-backup-scheduler-{env}` Lambda runs on a daily EventBridge rule
(`cms-scheduled-backup-{env}`) and decides what to back up based on the
`backup_schedule` config (managed via the admin panel / `PUT /backup/schedule`):

- **Normal backups** (all configured components **except** the media files) run
  on the configured frequency — `daily`, `weekly`, or `monthly`.
- **Media backups** (`s3_media` only) run at most once every **90 days**
  (~3 months), independent of the normal frequency, because media archives are
  large.

The scheduler never runs two jobs at once (it skips if one is already running)
and records the timestamp of the last normal and last media backup so the
cadence is respected across runs. Scheduling is **off by default** — enable it
with `PUT /api/v1/backup/schedule` (`{"enabled": true, "frequency": "daily"}`).
See [API Documentation → Backup Endpoints](API_DOCUMENTATION.md#backup-endpoints)
for the full schedule contract.

> Note: the scheduler does not perform retention cleanup — the `retention`
> field is stored for the admin UI but archives are not automatically pruned.

### DynamoDB Backups

#### Point-in-Time Recovery (PITR)

PITR is already enabled on all tables (`cms-content-{env}`, `cms-media-{env}`, etc.) by the stack (`pointInTimeRecovery: true`). To enable it manually on an existing table:

```bash
# Enable PITR (replace with your table name, e.g., cms-content-prod)
aws dynamodb update-continuous-backups \
  --table-name cms-content-prod \
  --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true
```

PITR allows recovery to any point in time within the last 35 days.

#### On-Demand Backups

Create manual backups:

```bash
# Create backup (table names are cms-{name}-{environment})
aws dynamodb create-backup \
  --table-name cms-content-prod \
  --backup-name cms-content-backup-$(date +%Y%m%d)

# List backups
aws dynamodb list-backups --table-name cms-content-prod

# Restore from backup
aws dynamodb restore-table-from-backup \
  --target-table-name cms-content-prod-restored \
  --backup-arn arn:aws:dynamodb:us-west-2:776053071238:table/cms-content-prod/backup/xxx
```

#### Automated Backup Script

The repository ships with `scripts/backup.py`, which exports all CMS tables and media to a local archive:

```bash
python scripts/backup.py --stage prod
```

It exports the following tables by default: `cms-content-{env}`, `cms-media-{env}`, `cms-users-{env}`, `cms-settings-{env}`, `cms-comments-{env}`, `cms-plugins-{env}`.

### S3 Backups

#### Enable Versioning

```bash
# Versioning is already enabled on the media bucket by the stack
# (serverless-cms-media-{env}-{account-id}); enable it manually if needed:
aws s3api put-bucket-versioning \
  --bucket serverless-cms-media-prod-776053071238 \
  --versioning-configuration Status=Enabled
```

#### Cross-Region Replication

For disaster recovery, set up cross-region replication:

```typescript
// In CDK stack
const replicationBucket = new s3.Bucket(this, 'MediaReplicationBucket', {
  bucketName: `cms-media-replica-${env}`,
  versioned: true,
  removalPolicy: RemovalPolicy.RETAIN,
});

mediaBucket.addToResourcePolicy(new iam.PolicyStatement({
  actions: ['s3:ReplicateObject', 's3:ReplicateDelete'],
  resources: [replicationBucket.arnForObjects('*')],
  principals: [new iam.ServicePrincipal('s3.amazonaws.com')],
}));
```

#### S3 Sync for Backups

```bash
# Backup media to another bucket (bucket names are serverless-cms-{name}-{environment}-{account-id})
aws s3 sync s3://serverless-cms-media-prod-776053071238 s3://serverless-cms-backups-prod-776053071238 --storage-class GLACIER
```

### Recovery Procedures

#### Restore DynamoDB Table

```bash
# Restore from backup
aws dynamodb restore-table-from-backup \
  --target-table-name cms-content-prod \
  --backup-arn arn:aws:dynamodb:us-west-2:776053071238:table/cms-content-prod/backup/xxx

# Or restore to a point in time
aws dynamodb restore-table-to-point-in-time \
  --source-table-name cms-content-prod \
  --target-table-name cms-content-prod-restored \
  --restore-date-time [RESTORE_DATE]T12:00:00Z
```

#### Restore S3 Objects

```bash
# Restore specific file version (media bucket is versioned)
aws s3api get-object \
  --bucket serverless-cms-media-prod-776053071238 \
  --key uploads/[YEAR]/01/image.jpg \
  --version-id VERSION_ID \
  image-restored.jpg

# Restore all files from backup bucket
aws s3 sync s3://serverless-cms-backups-prod-776053071238 s3://serverless-cms-media-prod-776053071238
```

---

## Security Best Practices

### 1. Enable MFA for Admin Users

```bash
# Enable MFA for Cognito user pool
aws cognito-idp set-user-pool-mfa-config \
  --user-pool-id $USER_POOL_ID \
  --mfa-configuration OPTIONAL \
  --software-token-mfa-configuration Enabled=true
```

### 2. Rotate Secrets Regularly

- Rotate Cognito app client secrets
- Update API keys for external services
- Rotate IAM access keys

### 3. Enable CloudTrail

```bash
# Create CloudTrail trail
aws cloudtrail create-trail \
  --name cms-audit-trail \
  --s3-bucket-name cms-cloudtrail-logs

# Start logging
aws cloudtrail start-logging --name cms-audit-trail
```

### 4. Configure WAF (Web Application Firewall)

A regional WAF Web ACL (`cms-api-waf-{environment}`) is already created and associated with the API Gateway stage by `lib/constructs/waf.ts`. It contains:

```typescript
// In lib/constructs/waf.ts (see file for the full definition)
const webAcl = new wafv2.CfnWebACL(this, 'ApiWebAcl', {
  name: `cms-api-waf-${props.environment}`,
  scope: 'REGIONAL', // WAF is associated with API Gateway, not CloudFront
  defaultAction: { allow: {} },
  rules: [
    {
      name: 'RateLimitRule',
      priority: 1,
      statement: {
        rateBasedStatement: {
          limit: 2000, // 2000 requests per 5 minutes per IP
          aggregateKeyType: 'IP',
        },
      },
      action: { block: {} },
      // ... visibilityConfig with metricName `cms-rate-limit-{environment}`
    },
    // CommentCaptchaRule (CAPTCHA on POST /api/v1/content/*/comments),
    // AWSManagedRulesCommonRuleSet and AWSManagedRulesKnownBadInputsRuleSet
    // (both in count mode via overrideAction: none)
  ],
});
```

### 5. Enable S3 Bucket Encryption

```bash
# The stack already applies S3_MANAGED encryption to the media bucket;
# set default encryption manually if needed:
aws s3api put-bucket-encryption \
  --bucket serverless-cms-media-prod-776053071238 \
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "AES256"
      }
    }]
  }'
```

### 6. Implement Least Privilege IAM Policies

Review and minimize Lambda function permissions regularly.

### 7. Enable VPC Endpoints (Optional)

For enhanced security, use VPC endpoints for DynamoDB and S3:

```typescript
const vpc = new ec2.Vpc(this, 'CmsVpc');

vpc.addGatewayEndpoint('DynamoDbEndpoint', {
  service: ec2.GatewayVpcEndpointAwsService.DYNAMODB,
});

vpc.addGatewayEndpoint('S3Endpoint', {
  service: ec2.GatewayVpcEndpointAwsService.S3,
});
```

### 8. Regular Security Audits

```bash
# Run AWS Trusted Advisor checks
aws support describe-trusted-advisor-checks

# Use AWS Security Hub
aws securityhub enable-security-hub
```

---

## Cleanup

> ℹ️ **NOTE**: All stateful resources are created with `RemovalPolicy.RETAIN` (DynamoDB tables, the Cognito user pool, and all S3 buckets — see `lib/constructs/database.ts`, `lib/constructs/storage.ts`, `lib/constructs/auth.ts`, `lib/constructs/backup.ts`), and all S3 buckets have `autoDeleteObjects: false`. Deleting the stack does **not** delete your data — the tables, buckets, and user pool survive as orphaned resources and keep costing money, so you must delete them manually if you want to stop all charges.

To fully remove everything and avoid ongoing charges:

### Step 1: Empty S3 Buckets

Orphaned S3 buckets must be empty before they can be deleted:

```bash
# Get bucket names from outputs (stack key is ServerlessCmsStack-{environment})
ADMIN_BUCKET=$(jq -r '."ServerlessCmsStack-dev".AdminBucketName' cdk.out/outputs-dev.json)
PUBLIC_BUCKET=$(jq -r '."ServerlessCmsStack-dev".PublicBucketName' cdk.out/outputs-dev.json)
MEDIA_BUCKET=$(jq -r '."ServerlessCmsStack-dev".MediaBucketName' cdk.out/outputs-dev.json)

# Empty buckets
aws s3 rm s3://$ADMIN_BUCKET --recursive
aws s3 rm s3://$PUBLIC_BUCKET --recursive
aws s3 rm s3://$MEDIA_BUCKET --recursive

# If versioning is enabled, delete all versions
aws s3api delete-objects \
  --bucket $MEDIA_BUCKET \
  --delete "$(aws s3api list-object-versions \
    --bucket $MEDIA_BUCKET \
    --query '{Objects: Versions[].{Key:Key,VersionId:VersionId}}' \
    --output json)"
```

### Step 2: Delete CloudFormation Stack

```bash
# Delete CDK stack
cdk destroy --context environment=dev

# Or use AWS CLI
aws cloudformation delete-stack --stack-name ServerlessCmsStack-dev
```

### Step 3: Delete Retained Resources

Because of `RemovalPolicy.RETAIN`, the stack deletion in Step 2 leaves these resources behind — delete them manually:

```bash
# Delete orphaned DynamoDB tables (names are cms-{name}-{environment})
for TABLE in content media users settings plugins comments sections themes backup-jobs; do
  aws dynamodb delete-table --table-name cms-$TABLE-dev
done

# Delete the Cognito user pool (also delete its app client first — see UserPoolId output)
aws cognito-idp delete-user-pool --user-pool-id $USER_POOL_ID

# Delete the orphaned S3 buckets (after emptying them in Step 1)
for BUCKET in $ADMIN_BUCKET $PUBLIC_BUCKET $MEDIA_BUCKET; do
  aws s3 rb s3://$BUCKET
done

# Delete the backup bucket too (BackupBucketName output)
aws s3 rb s3://serverless-cms-backups-dev-776053071238

# Delete CloudWatch log groups
aws logs describe-log-groups --log-group-name-prefix /aws/lambda/cms- \
  --query 'logGroups[*].logGroupName' --output text | \
  xargs -I {} aws logs delete-log-group --log-group-name {}

# Delete DynamoDB on-demand backups (replace with your table name)
aws dynamodb list-backups --table-name cms-content-dev \
  --query 'BackupSummaries[*].BackupArn' --output text | \
  xargs -I {} aws dynamodb delete-backup --backup-arn {}
```

### Step 4: Verify Deletion

```bash
# Check if stack is deleted
aws cloudformation describe-stacks --stack-name ServerlessCmsStack-dev

# Should return: "Stack with id ServerlessCmsStack-dev does not exist"
```

**Warning**: This cleanup permanently deletes all data including:
- All content (posts, pages, galleries, projects)
- All media files
- All user accounts
- All settings and configurations
- All plugins

**Make sure to backup any important data before cleanup!**

---

## AWS SES Email Configuration

### Overview

AWS Simple Email Service (SES) is used to send transactional emails including:
- Welcome emails for new user registrations
- Password reset notifications
- Email verification for new accounts

### Step 1: Verify Email Identity

The stack (`lib/constructs/email.ts`) creates an SES email identity for the sender address — `no-reply@celestium.life` in prod, `{env}-no-reply@celestium.life` in dev/staging — and sets its mail-from domain to `mail.{domainName}`. The identity is verified by the stack; the manual steps below are only needed if you want to verify additional identities or manage them outside CDK.

> Note: SES identities are regional. The stack creates them in the deployment region (default `us-west-2`), so use that region — not `us-east-1` — in the commands below.

Before sending emails, you must verify your sender email address or domain in SES.

#### Option A: Verify Single Email Address (Quick Start)

```bash
# Verify the sender email address
aws ses verify-email-identity \
  --email-address no-reply@celestium.life \
  --region us-west-2

# Check verification status
aws ses get-identity-verification-attributes \
  --identities no-reply@celestium.life \
  --region us-west-2
```

You'll receive a verification email at the specified address. Click the link to complete verification.

#### Option B: Verify Domain (Recommended for Production)

```bash
# Verify the domain
aws ses verify-domain-identity \
  --domain celestium.life \
  --region us-west-2
```

This returns a verification token. Add it as a TXT record in your DNS:

```
Name: _amazonses.celestium.life
Type: TXT
Value: [verification-token-from-command-output]
```

### Step 2: Configure DNS Records for Email Authentication

For production use, configure SPF, DKIM, and DMARC records to improve email deliverability and prevent spoofing.

#### SPF Record

Add an SPF TXT record to your domain:

```
Name: celestium.life
Type: TXT
Value: "v=spf1 include:amazonses.com ~all"
```

#### DKIM Records

Generate DKIM tokens:

```bash
aws ses verify-domain-dkim \
  --domain celestium.life \
  --region us-west-2
```

This returns three DKIM tokens. Add them as CNAME records:

```
Name: [token1]._domainkey.celestium.life
Type: CNAME
Value: [token1].dkim.amazonses.com

Name: [token2]._domainkey.celestium.life
Type: CNAME
Value: [token2].dkim.amazonses.com

Name: [token3]._domainkey.celestium.life
Type: CNAME
Value: [token3].dkim.amazonses.com
```

#### DMARC Record

Add a DMARC TXT record:

```
Name: _dmarc.celestium.life
Type: TXT
Value: "v=DMARC1; p=quarantine; rua=mailto:dmarc-reports@celestium.life"
```

DMARC policies:
- `p=none`: Monitor only (recommended for testing)
- `p=quarantine`: Send suspicious emails to spam
- `p=reject`: Reject suspicious emails (recommended for production)

### Step 3: Move Out of SES Sandbox

By default, SES accounts start in sandbox mode with limitations:
- Can only send to verified email addresses
- Limited to 200 emails per day
- Maximum send rate of 1 email per second

To send to any email address and increase limits:

1. **Request Production Access:**
   - Go to AWS SES Console → Account Dashboard
   - Click "Request production access"
   - Fill out the form with:
     - Use case description
     - Website URL
     - Compliance with AWS policies
     - How you handle bounces and complaints

2. **Wait for Approval:**
   - AWS typically responds within 24 hours
   - You may be asked for additional information

3. **Verify Approval:**
   ```bash
   aws ses get-account-sending-enabled --region us-west-2
   ```

### Step 4: Configure Bounce and Complaint Handling

The CDK stack automatically creates SNS topics for bounce and complaint notifications (`cms-ses-bounces-{env}` and `cms-ses-complaints-{env}`). If `ALARM_EMAIL` was set during deployment, that address is already subscribed. To subscribe additional addresses:

```bash
# Get SNS topic ARNs from stack outputs (keys are SesBounceTopicArn / SesComplaintTopicArn)
BOUNCE_TOPIC=$(aws cloudformation describe-stacks \
  --stack-name ServerlessCmsStack-prod \
  --query 'Stacks[0].Outputs[?OutputKey==`SesBounceTopicArn`].OutputValue' \
  --output text)

COMPLAINT_TOPIC=$(aws cloudformation describe-stacks \
  --stack-name ServerlessCmsStack-prod \
  --query 'Stacks[0].Outputs[?OutputKey==`SesComplaintTopicArn`].OutputValue' \
  --output text)

# Subscribe to bounce notifications
aws sns subscribe \
  --topic-arn $BOUNCE_TOPIC \
  --protocol email \
  --notification-endpoint admin@celestium.life

# Subscribe to complaint notifications
aws sns subscribe \
  --topic-arn $COMPLAINT_TOPIC \
  --protocol email \
  --notification-endpoint admin@celestium.life
```

### Step 5: Test Email Sending

Test email functionality after verification:

```bash
# Send test email using AWS CLI
aws ses send-email \
  --from no-reply@celestium.life \
  --destination ToAddresses=test@example.com \
  --message Subject={Data="Test Email",Charset=utf-8},Body={Text={Data="This is a test email from SES",Charset=utf-8}} \
  --region us-west-2
```

Or test through the application:
1. Create a new user in the admin panel
2. Check that the welcome email is received
3. Trigger a password reset
4. Verify the password reset email is received

### Step 6: Monitor Email Metrics

Monitor email sending in CloudWatch:

```bash
# View sent email count
aws cloudwatch get-metric-statistics \
  --namespace AWS/SES \
  --metric-name Send \
  --start-time [DATE_START]T00:00:00Z \
  --end-time [DATE_END]T00:00:00Z \
  --period 3600 \
  --statistics Sum \
  --region us-west-2

# View bounce rate
aws cloudwatch get-metric-statistics \
  --namespace AWS/SES \
  --metric-name Reputation.BounceRate \
  --start-time [DATE_START]T00:00:00Z \
  --end-time [DATE_END]T00:00:00Z \
  --period 3600 \
  --statistics Average \
  --region us-west-2
```

### SES Best Practices

1. **Maintain Low Bounce Rate:**
   - Keep bounce rate below 5%
   - Remove invalid email addresses from your system
   - Monitor bounce notifications

2. **Handle Complaints:**
   - Keep complaint rate below 0.1%
   - Provide clear unsubscribe options
   - Honor unsubscribe requests immediately

3. **Warm Up Your Sending:**
   - Start with low volume (hundreds per day)
   - Gradually increase over 2-4 weeks
   - Monitor reputation metrics

4. **Use Email Templates:**
   - Templates are defined in `lambda/shared/email.py`
   - Customize templates for your brand
   - Test templates before production use

5. **Monitor Reputation:**
   - Check SES reputation dashboard regularly
   - Set up CloudWatch alarms for high bounce/complaint rates
   - Respond quickly to reputation issues

### Troubleshooting SES

**Emails Not Being Sent:**
- Verify email identity is confirmed
- Check Lambda function has SES permissions
- Review CloudWatch logs for errors
- Verify SES is not in sandbox mode (for production)

**Emails Going to Spam:**
- Configure SPF, DKIM, and DMARC records
- Ensure "From" address matches verified identity
- Improve email content (avoid spam trigger words)
- Warm up your sending reputation

**High Bounce Rate:**
- Validate email addresses before sending
- Remove invalid addresses from database
- Check for typos in email addresses
- Monitor bounce notifications

**SES Sending Paused:**
- Check for high bounce or complaint rates
- Review AWS SES account status
- Contact AWS Support if needed
- Implement better email validation

---

## AWS WAF and CAPTCHA Configuration

### Overview

AWS WAF (Web Application Firewall) protects the comment submission endpoint from spam and abuse. When enabled, users must complete a CAPTCHA challenge before submitting comments.

### WAF Components

The CDK stack (`lib/constructs/waf.ts`) automatically creates a regional Web ACL (`cms-api-waf-{environment}`) associated with the API Gateway stage, containing:
- **Rate Limit Rule**: Blocks IPs exceeding 2000 requests per 5 minutes
- **CAPTCHA Rule**: Challenges `POST` requests to `/api/v1/content/{id}/comments` (with a 5-minute immunity window after solving)
- **AWS Managed Rules**: CommonRuleSet and KnownBadInputsRuleSet (in count mode)
- **CloudWatch Metrics**: Monitor WAF activity

### Step 1: Verify WAF Deployment

After deploying the stack, verify WAF is active:

```bash
# Get Web ACL ARN
WAF_ARN=$(aws cloudformation describe-stacks \
  --stack-name ServerlessCmsStack-prod \
  --query 'Stacks[0].Outputs[?OutputKey==`WebAclArn`].OutputValue' \
  --output text)

# Get Web ACL details (WAF is regional and attached to API Gateway in us-west-2)
aws wafv2 get-web-acl \
  --scope REGIONAL \
  --id [web-acl-id] \
  --region us-west-2
```

### Step 2: Enable CAPTCHA in Settings

CAPTCHA is controlled by the `captcha_enabled` setting:

1. Log in to the admin panel
2. Navigate to Settings
3. Toggle "Enable CAPTCHA for Comments" on or off
4. Save settings

When CAPTCHA is enabled (default for production):
- Comment form displays CAPTCHA widget
- Users must solve CAPTCHA before submitting comments
- Invalid CAPTCHA tokens are rejected
- Rate limiting still applies (5 comments per hour per IP)

When CAPTCHA is disabled (recommended for development/staging):
- CAPTCHA widget is hidden
- Rate limiting still applies (5 comments per hour per IP)
- Comments go through normal validation (no CAPTCHA challenge)

### Step 3: Test CAPTCHA Flow

Test the CAPTCHA integration:

1. Navigate to a blog post on the public website
2. Scroll to the comment form
3. Fill in name, email, and comment
4. Complete the CAPTCHA challenge
5. Submit the comment
6. Verify the comment is created successfully

### Step 4: Monitor WAF Metrics

Monitor WAF activity in CloudWatch (Web ACL name is `cms-api-waf-{environment}`; use the `WebAclId` stack output as the WebACL dimension):

```bash
# View blocked requests
aws cloudwatch get-metric-statistics \
  --namespace AWS/WAFV2 \
  --metric-name BlockedRequests \
  --dimensions Name=Rule,Value=CommentCaptchaRule Name=WebACL,Value=<WebAclId> Name=Region,Value=us-west-2 \
  --start-time [DATE_START]T00:00:00Z \
  --end-time [DATE_END]T00:00:00Z \
  --period 3600 \
  --statistics Sum \
  --region us-west-2

# View CAPTCHA challenge count
aws cloudwatch get-metric-statistics \
  --namespace AWS/WAFV2 \
  --metric-name CaptchaChallengeCount \
  --dimensions Name=Rule,Value=CommentCaptchaRule Name=WebACL,Value=<WebAclId> Name=Region,Value=us-west-2 \
  --start-time [DATE_START]T00:00:00Z \
  --end-time [DATE_END]T00:00:00Z \
  --period 3600 \
  --statistics Sum \
  --region us-west-2
```

### Step 5: Monitor CAPTCHA Alarms

The stack automatically creates a `cms-captcha-failures-{environment}` CloudWatch alarm that fires when CAPTCHA validation failures exceed 50 in 15 minutes (see `docs/MONITORING.md`). WAF request metrics use the per-rule metric names defined in `lib/constructs/waf.ts` (e.g., `cms-comment-captcha-{environment}`, `cms-rate-limit-{environment}`).

### WAF Rules Explained

#### 1. CAPTCHA Rule (`CommentCaptchaRule`)

Applies to: `POST /api/v1/content/{id}/comments` (URI path starts with `/api/v1/content/` and ends with `/comments`, method is `POST`)

Behavior:
- Challenges users with CAPTCHA on first request
- Grants 5 minutes of immunity after solving the CAPTCHA (`immunityTime: 300`)
- Subsequent requests within the immunity window pass through
- Failed CAPTCHA validations are tracked by the CAPTCHA failure alarm

#### 2. Rate Limit Rule (`RateLimitRule`)

Applies to: All API endpoints

Limits:
- 2000 requests per 5 minutes per IP address
- Applies to all endpoints
- Prevents brute force and DoS attacks

#### 3. AWS Managed Rules

- **AWSManagedRulesCommonRuleSet** and **AWSManagedRulesKnownBadInputsRuleSet** run in count (override `none`) mode, with body-inspection rules excluded to avoid false positives on CMS HTML content.

### Customizing WAF Rules

To adjust rate limits or CAPTCHA behavior, edit `lib/constructs/waf.ts`:

```typescript
// Adjust rate limit (default: 2000 requests per 5 minutes per IP)
{
  name: 'RateLimitRule',
  priority: 1,
  statement: {
    rateBasedStatement: {
      limit: 4000, // e.g., 4000 requests per 5 minutes per IP
      aggregateKeyType: 'IP',
    },
  },
  // ...
};

// Adjust CAPTCHA immunity time (default: 300 seconds / 5 minutes)
{
  name: 'CommentCaptchaRule',
  priority: 2,
  statement: {
    // ...
  },
  captchaConfig: {
    immunityTimeProperty: {
      immunityTime: 600, // 10 minutes in seconds
    },
  },
  // ...
};
```

After changes, redeploy:

```bash
# For dev/staging: use --skip-waf-validation if you only want to test rate limiting
npm run deploy:dev

# For production: deploy with WAF enabled
npm run deploy:prod
```

### WAF Best Practices

1. **Monitor Metrics Regularly:**
   - Check blocked request counts
   - Review CAPTCHA failure rates
   - Investigate unusual patterns

2. **Adjust Rules Based on Traffic:**
   - Increase rate limits for legitimate high-traffic periods
   - Tighten rules if under attack
   - Use AWS WAF logs for analysis

3. **Test CAPTCHA User Experience:**
   - Ensure CAPTCHA is not too difficult
   - Test on mobile devices
   - Verify accessibility compliance

4. **Use Managed Rule Groups:**
   - AWS provides pre-configured rule sets
   - Protects against common vulnerabilities
   - Regularly updated by AWS

5. **Enable WAF Logging (Optional):**
   ```bash
   # Create S3 bucket for WAF logs
   aws s3 mb s3://cms-waf-logs-prod --region us-west-2

   # Enable logging (WAF is a regional Web ACL deployed in us-west-2)
   aws wafv2 put-logging-configuration \
     --logging-configuration ResourceArn=$WAF_ARN,LogDestinationConfigs=s3://cms-waf-logs-prod \
     --region us-west-2
   ```

### Troubleshooting WAF

**CAPTCHA Not Appearing:**
- Verify `captcha_enabled` is true in settings
- Check browser console for JavaScript errors
- Ensure WAF is associated with API Gateway
- Clear browser cache and reload

**Legitimate Users Being Blocked:**
- Review rate limit settings (may be too strict)
- Check CloudWatch logs for block reasons
- Whitelist specific IP addresses if needed
- Adjust CAPTCHA difficulty

**CAPTCHA Failures:**
- Check CloudWatch metrics for failure rate
- Verify CAPTCHA token validation in Lambda
- Ensure clock synchronization (CAPTCHA tokens are time-sensitive)
- Test with different browsers

**High WAF Costs:**
- WAF charges per million requests
- Review rule complexity (more rules = higher cost)
- Consider disabling CAPTCHA for low-traffic sites
- Use rate limiting as primary protection

### WAF Pricing

AWS WAF pricing (as of 2026):
- Web ACL: $5.00 per month
- Rules: $1.00 per rule per month (managed rules are included)
- Requests: $0.60 per million requests
- CAPTCHA: $0.40 per 1,000 challenge attempts

> Note: Pricing may vary by region and account type. Always check the current AWS pricing page for exact costs.

Estimated monthly cost for moderate traffic (100k requests):
- Web ACL: $5.00
- Rules (3 rules): $3.00
- Requests: $0.06
- CAPTCHA (1k challenges): $0.40
- **Total: ~$8.50/month**

---

## Additional Resources

- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
- [AWS Lambda Documentation](https://docs.aws.amazon.com/lambda/)
- [Amazon DynamoDB Documentation](https://docs.aws.amazon.com/dynamodb/)
- [Amazon CloudFront Documentation](https://docs.aws.amazon.com/cloudfront/)
- [AWS Cognito Documentation](https://docs.aws.amazon.com/cognito/)
- [API Gateway Documentation](https://docs.aws.amazon.com/apigateway/)
- [EventBridge Documentation](https://docs.aws.amazon.com/eventbridge/)
- [CloudWatch Documentation](https://docs.aws.amazon.com/cloudwatch/)
- [AWS SES Documentation](https://docs.aws.amazon.com/ses/)
- [AWS WAF Documentation](https://docs.aws.amazon.com/waf/)

---

## Support and Community

- **Documentation**: https://docs.serverless-cms.celestium.life (replace with your actual docs URL)
- **GitHub Issues**: https://github.com/your-org/serverless-cms/issues
- **Community Forum**: https://community.serverless-cms.celestium.life (or your forum URL)
- **Email Support**: support@YOUR_DOMAIN.com (replace with your actual email)

> Note: Replace all `your-domain.com`, `example.com`, and `YOUR_DOMAIN.com` placeholders with your actual domain name when following the guides.

---

## Deployment Checklist

Use this checklist for production deployments:

- [ ] AWS account configured with appropriate permissions
- [ ] CDK bootstrapped in target region
- [ ] Environment configuration verified in `bin/app.ts` (`envConfig` map)
- [ ] Custom domain and ACM certificate configured (if applicable)
- [ ] Route53 hosted zone set up (if using custom domain)
- [ ] CDK bootstrapped in target region (run `cdk bootstrap` only once per account/region)
- [ ] All dependencies installed (`npm install`)
- [ ] Infrastructure deployed successfully (`npm run deploy:prod`)
- [ ] Frontend applications built and deployed (`npm run deploy:all:prod` or `--skip-cdk` for frontend only)
- [ ] Admin user created in Cognito (use `aws cognito-idp admin-create-user` or admin panel)
- [ ] Admin user role set to 'admin' (via admin panel or `aws cognito-idp admin-update-user-attributes`)
- [ ] First login completed and password changed
- [ ] Site settings configured (especially `captcha_enabled` for production)
- [ ] CloudWatch alarms configured
- [ ] Backup strategy implemented (PITR enabled by default)
- [ ] Monitoring dashboard set up
- [ ] Security best practices applied
- [ ] Cost monitoring alerts configured
- [ ] Documentation updated with environment-specific details (use placeholders like `YOUR_DOMAIN.com`)
- [ ] Team members granted appropriate access (use IAM roles with least privilege)
- [ ] Disaster recovery plan documented (include backup verification)
- [ ] Performance testing completed (test comment submission with CAPTCHA)
- [ ] Security audit completed (check WAF rule complexity and CAPTCHA settings)

---

**Congratulations!** Your Serverless CMS is now deployed and ready to use. 🎉
