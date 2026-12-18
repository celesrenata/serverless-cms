# AWS WAF CAPTCHA Setup Guide

## Quick Setup (Recommended)

We've created an automated script to help you configure CAPTCHA:

```bash
# Run the setup script
./scripts/setup-captcha.sh dev
```

This script will:
1. ✓ Verify your WAF is deployed
2. ✓ Guide you through generating the CAPTCHA API key
3. ✓ Automatically update your frontend .env file
4. ✓ Show you the next steps

**Note**: AWS doesn't provide an API to generate CAPTCHA keys programmatically, so you'll need to manually generate it through the AWS Console (the script will guide you).

## Manual Setup

If you prefer to set up manually, follow these steps:

### 1. Deploy Infrastructure
```bash
npm run deploy:dev
```

This will create the WAF Web ACL and associate it with the API Gateway.

### 2. Obtain CAPTCHA API Key

1. Go to AWS Console → WAF & Shield
2. Select your region (same as API Gateway)
3. Click on Web ACLs
4. Find `cms-api-waf-{environment}`
5. Click on the "Application integration" tab
6. Under "CAPTCHA puzzle", click "Generate API key"
7. Copy the JavaScript API key URL (looks like: `https://[key].us-east-1.captcha-sdk.awswaf.com/[key]/jsapi.js`)

### 3. Update Frontend Configuration

The CAPTCHA SDK URL and API key are read from the public website's environment file at runtime — no source code changes are needed. Edit `frontend/public-website/.env` (create it from `frontend/public-website/.env.example` if it doesn't exist):

```bash
# AWS WAF CAPTCHA Configuration (optional - only needed if CAPTCHA is enabled)
VITE_CAPTCHA_SCRIPT_URL=https://YOUR_KEY.<region>.captcha-sdk.awswaf.com/YOUR_KEY/jsapi.js
VITE_CAPTCHA_API_KEY=YOUR_KEY
```

`CommentForm.tsx` loads the SDK from `VITE_CAPTCHA_SCRIPT_URL` and passes `VITE_CAPTCHA_API_KEY` to `window.AwsWafCaptcha.renderCaptcha()`. If `captcha_enabled` is on but these variables are missing, the form shows a "CAPTCHA configuration error" message and blocks submission.

Important: the `captcha_enabled` setting only controls (a) whether the browser renders the widget and (b) whether the Lambda skips its per-IP rate limit for solved CAPTCHAs. The WAF CAPTCHA rule itself is deployed unconditionally by CDK (`lib/constructs/waf.ts`), so WAF will still challenge `POST /api/v1/content/{id}/comments` requests from clients that haven't solved the puzzle, regardless of this setting.

Alternatively, export `CAPTCHA_SCRIPT_URL` and `CAPTCHA_API_KEY` in your shell before running `./scripts/deploy-frontend.sh <env>`. This is **required** if you later redeploy the frontend: `deploy-frontend.sh` regenerates `frontend/public-website/.env` from CDK outputs (via `scripts/generate-frontend-config.sh`), which overwrites the CAPTCHA lines the setup script added unless the variables are exported.

### 4. Rebuild and Deploy Frontend

```bash
cd frontend/public-website
npm run build
cd ../..
npm run deploy:frontend:dev
```

### 5. Enable CAPTCHA in Settings

1. Log in to admin panel
2. Go to Settings
3. Enable "CAPTCHA Protection"
4. Save settings

## Testing

### Test CAPTCHA Flow

1. Navigate to a blog post on the public website (`comments_enabled` must be on, or the comment section is hidden)
2. Scroll to the comments section
3. Fill out the comment form
4. You should see a CAPTCHA challenge appear
5. Solve the CAPTCHA
6. Submit the comment
7. Verify the comment is created successfully

### Test CAPTCHA Immunity

1. Submit a comment and solve CAPTCHA
2. Within 5 minutes, submit another comment
3. You should NOT see a CAPTCHA challenge (immunity period)
4. After 5 minutes, submit another comment
5. CAPTCHA should appear again

### Test Rate Limiting Fallback

1. Disable CAPTCHA in settings
2. Submit 5 comments from the same IP (the `comments_enabled` setting must also be on)
3. The 6th comment should be blocked with a 429 rate limit error
4. Wait 1 hour and try again
5. Note: when CAPTCHA is enabled and solved, the per-IP rate limit check is skipped (CAPTCHA is the primary protection)

## Monitoring

### CloudWatch Metrics

Check these metrics in CloudWatch:

WAF metrics (namespace `AWS/WAFV2`):

- `cms-rate-limit-{env}` - Number of requests blocked by rate limiting
- `cms-comment-captcha-{env}` - Number of CAPTCHA challenges
- `cms-aws-common-rules-{env}` - Requests matched by common rules
- `cms-aws-bad-inputs-{env}` - Requests matched by bad input rules

Application metrics (namespace `ServerlessCMS`, emitted by the comments Lambda):

- `CaptchaValidationSuccess` - CAPTCHA verification observed by the Lambda
- `CommentSpamDetected` - Comment marked as spam during moderation

### WAF Dashboard

1. Go to AWS Console → WAF & Shield
2. Select your Web ACL
3. View the "Overview" tab for:
   - Request count
   - Blocked requests
   - CAPTCHA challenges
   - Rule metrics

## Troubleshooting

### CAPTCHA Widget Not Appearing

1. Check browser console for JavaScript errors
2. Verify `VITE_CAPTCHA_SCRIPT_URL` and `VITE_CAPTCHA_API_KEY` are set in `frontend/public-website/.env` and the frontend was rebuilt/redeployed after setting them
3. Ensure `captcha_enabled` is true in settings (it is served publicly via `GET /api/v1/settings/public`)
4. Check that WAF is associated with API Gateway

### CAPTCHA Verification Failing

1. Check Lambda logs for the `x-captcha-verified` header: the WAF CAPTCHA rule inserts `x-captcha-verified: true` into requests that pass the challenge, and the Lambda only skips rate limiting when it sees it (it does not reject requests without it — an unsolved CAPTCHA never reaches the Lambda, WAF returns the challenge itself)
2. Verify the WAF rule is configured correctly (it must match `POST` requests whose URI path starts with `/api/v1/content/` and ends with `/comments`)
3. Ensure API Gateway stage matches WAF association
4. Check CloudWatch logs for WAF blocks

### Rate Limiting Too Aggressive

1. Adjust `RATE_LIMIT_MAX` in `lambda/comments/create.py`
2. Adjust `RATE_LIMIT_WINDOW` for different time periods
3. Redeploy Lambda function

### WAF Blocking Legitimate Requests

1. Check WAF logs for blocked requests
2. Review which rule is blocking
3. Add exclusions to managed rule sets if needed
4. Adjust rate limit threshold

## Configuration Options

### Rate Limiting

Edit `lambda/comments/create.py`:

```python
RATE_LIMIT_WINDOW = 3600  # 1 hour in seconds
RATE_LIMIT_MAX = 5        # Maximum comments per window
```

### CAPTCHA Immunity

Edit `lib/constructs/waf.ts`:

```typescript
captchaConfig: {
  immunityTimeProperty: {
    immunityTime: 300, // 5 minutes (adjust as needed)
  },
},
```

### WAF Rate Limit

Edit `lib/constructs/waf.ts`:

```typescript
rateBasedStatement: {
  limit: 2000, // Requests per 5 minutes per IP
  aggregateKeyType: 'IP',
},
```

## Security Best Practices

1. **Keep CAPTCHA API Key Private**: Don't commit it to version control
2. **Monitor WAF Metrics**: Set up CloudWatch alarms for unusual patterns
3. **Review Blocked Requests**: Regularly check for false positives
4. **Update Managed Rules**: AWS updates these automatically
5. **Test After Changes**: Always test CAPTCHA flow after infrastructure changes

## Cost Considerations

### WAF Pricing (as of 2026)
- Web ACL: $5.00/month
- Rules: $1.00/month per rule (4 rules = $4.00/month)
- Requests: $0.60 per million requests
- CAPTCHA: $0.40 per 1,000 CAPTCHA challenges

### Estimated Monthly Cost
- Low traffic (10K requests): ~$10/month
- Medium traffic (100K requests): ~$15/month
- High traffic (1M requests): ~$30/month

## Additional Resources

- [AWS WAF Documentation](https://docs.aws.amazon.com/waf/)
- [CAPTCHA Integration Guide](https://docs.aws.amazon.com/waf/latest/developerguide/waf-captcha.html)
- [WAF Managed Rules](https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups.html)
- [CloudWatch Metrics for WAF](https://docs.aws.amazon.com/waf/latest/developerguide/monitoring-cloudwatch.html)
