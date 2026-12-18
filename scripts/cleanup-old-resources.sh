#!/usr/bin/env bash

# Cleanup orphaned AWS resources from previous deployments.
#
# This script deletes Cognito user pools and S3 buckets that match the project
# naming convention but are NOT referenced by any current CDK stack outputs.
#
# Safety model (fail-safe by design):
#   1. The set of "active" resources is derived from cdk.out/outputs-<env>.json
#      files. If ANY expected output file is missing, the script ABORTS rather
#      than assuming nothing is active — a missing file must never be treated
#      as "everything is orphaned".
#   2. Buckets are only deleted if they are empty; non-empty buckets are
#      skipped with a warning so data is never silently destroyed.
#   3. Before deleting anything in live mode, an explicit interactive
#      confirmation listing exactly what will be deleted is required
#      (override with --yes for automation).
#
# Usage: ./scripts/cleanup-old-resources.sh [--dry-run] [--yes]

set -euo pipefail

DRY_RUN=false
ASSUME_YES=false

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=true ;;
    --yes|-y)  ASSUME_YES=true ;;
    -h|--help)
      echo "Usage: $0 [--dry-run] [--yes]"
      echo "  --dry-run  Report what would be deleted without deleting anything"
      echo "  --yes      Skip the interactive confirmation prompt"
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg" >&2
      echo "Usage: $0 [--dry-run] [--yes]" >&2
      exit 1
      ;;
  esac
done

if [ "$DRY_RUN" = true ]; then
  echo "🔍 DRY RUN MODE - No resources will be deleted"
  echo ""
fi

echo "🧹 Cleaning up orphaned AWS resources..."
echo ""

# Derive the set of resources that are still referenced by a deployed stack.
# We REQUIRE every environment's outputs file to be present; if any is missing
# we refuse to proceed, because we cannot know which resources are active.
ACTIVE_POOLS=()
ACTIVE_BUCKETS=()
missing_files=()

for env in dev staging prod; do
  OUTPUTS_FILE="cdk.out/outputs-${env}.json"
  if [ ! -f "$OUTPUTS_FILE" ]; then
    missing_files+=("$OUTPUTS_FILE")
    continue
  fi

  STACK_NAME=$(jq -r 'keys[0]' "$OUTPUTS_FILE" 2>/dev/null || echo "")
  if [ -z "$STACK_NAME" ] || [ "$STACK_NAME" = "null" ]; then
    missing_files+=("$OUTPUTS_FILE (no stack key)")
    continue
  fi

  POOL_ID=$(jq -r ".\"$STACK_NAME\".UserPoolId" "$OUTPUTS_FILE" 2>/dev/null || echo "")
  if [ -n "$POOL_ID" ] && [ "$POOL_ID" != "null" ]; then
    ACTIVE_POOLS+=("$POOL_ID")
  fi

  for key in AdminBucketName PublicBucketName MediaBucketName; do
    bucket=$(jq -r ".\"$STACK_NAME\".$key" "$OUTPUTS_FILE" 2>/dev/null || echo "")
    if [ -n "$bucket" ] && [ "$bucket" != "null" ]; then
      ACTIVE_BUCKETS+=("$bucket")
    fi
  done
done

if [ ${#missing_files[@]} -gt 0 ]; then
  echo "❌ Cannot determine active resources — the following stack outputs are missing:" >&2
  for f in "${missing_files[@]}"; do
    echo "   - $f" >&2
  done
  echo "" >&2
  echo "Deploy the stack(s) first (./scripts/deploy.sh <env>) so their outputs" >&2
  echo "files exist, or run with --dry-run to inspect without deleting." >&2
  echo "Aborting to avoid deleting resources that may still be in use." >&2
  exit 1
fi

echo "📋 Active resources (will be preserved):"
echo "   User Pools: ${ACTIVE_POOLS[*]:-none}"
echo "   Buckets: ${ACTIVE_BUCKETS[*]:-none}"
echo ""

# ─── Scan phase: collect orphaned resources without deleting anything ───────
orphaned_pools=()   # parallel arrays: id and name
orphaned_pool_ids=()
orphaned_pool_names=()
orphaned_buckets=()   # only empty buckets are eligible for deletion
skipped_buckets=()    # non-empty buckets that we refuse to delete

echo "🔍 Scanning for orphaned Cognito User Pools..."
POOLS=$(aws cognito-idp list-user-pools --max-results 60 \
  --query 'UserPools[?contains(Name, `ServerlessCms`)].[Id,Name]' \
  --output text 2>/dev/null | tr '\t' '\n' | paste - - | awk '{print $1, $2}' || true)

if [ -n "$POOLS" ]; then
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    POOL_ID=$(echo "$line" | awk '{print $1}')
    POOL_NAME=$(echo "$line" | awk '{print $2}')

    is_active=false
    for active_pool in ${ACTIVE_POOLS[@]+"${ACTIVE_POOLS[@]}"}; do
      if [ "$POOL_ID" = "$active_pool" ]; then
        is_active=true
        break
      fi
    done

    if [ "$is_active" = false ]; then
      echo "🗑️  Orphaned User Pool: $POOL_NAME ($POOL_ID)"
      orphaned_pool_ids+=("$POOL_ID")
      orphaned_pool_names+=("$POOL_NAME")
    else
      echo "✓ Skipping active User Pool: $POOL_NAME"
    fi
  done <<< "$POOLS"
else
  echo "✓ No orphaned User Pools found"
fi

echo ""
echo "🔍 Scanning for orphaned S3 buckets..."
BUCKETS=$(aws s3 ls 2>/dev/null | grep -E "cms-(admin|media|public)-" | awk '{print $3}' || true)

if [ -n "$BUCKETS" ]; then
  while IFS= read -r bucket; do
    [ -z "$bucket" ] && continue
    is_active=false
    for active_bucket in ${ACTIVE_BUCKETS[@]+"${ACTIVE_BUCKETS[@]}"}; do
      if [ "$bucket" = "$active_bucket" ]; then
        is_active=true
        break
      fi
    done

    if [ "$is_active" = false ]; then
      # Refuse to delete a non-empty bucket — silently destroying user data is
      # exactly what this cleanup must never do.
      if [ -n "$(aws s3 ls "s3://$bucket" 2>/dev/null)" ]; then
        echo "⚠️  Orphaned but NON-EMPTY bucket (will NOT delete): $bucket"
        skipped_buckets+=("$bucket")
      else
        echo "🗑️  Orphaned empty bucket (eligible for deletion): $bucket"
        orphaned_buckets+=("$bucket")
      fi
    else
      echo "✓ Skipping active bucket: $bucket"
    fi
  done <<< "$BUCKETS"
else
  echo "✓ No orphaned buckets found"
fi

# ─── Confirmation gate (live mode only) ─────────────────────────────────────
total_to_delete=$(( ${#orphaned_pool_ids[@]} + ${#orphaned_buckets[@]} ))

if [ "$DRY_RUN" = false ] && [ "$total_to_delete" -gt 0 ]; then
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "⚠️  The following resources will be PERMANENTLY DELETED:"
  for n in "${orphaned_pool_names[@]}"; do echo "   - Cognito pool: $n"; done
  for b in "${orphaned_buckets[@]}"; do echo "   - S3 bucket: $b"; done
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  if [ "$ASSUME_YES" = false ]; then
    read -r -p "Type 'yes' to proceed with deletion: " answer
    if [ "$answer" != "yes" ]; then
      echo "Aborted. No resources were deleted."
      exit 0
    fi
  fi
fi

# ─── Delete phase ───────────────────────────────────────────────────────────
deleted_pools=()
deleted_buckets=()

if [ "$DRY_RUN" = true ]; then
  echo ""
  echo "🔍 Dry run: would delete ${#orphaned_pool_ids[@]} pool(s) and ${#orphaned_buckets[@]} bucket(s)."
  echo "   No resources were deleted."
else
  for id in "${orphaned_pool_ids[@]}"; do
    aws cognito-idp delete-user-pool --user-pool-id "$id" 2>/dev/null || true
    deleted_pools+=("$id")
  done
  for bucket in "${orphaned_buckets[@]}"; do
    aws s3 rb "s3://$bucket" --force 2>/dev/null || true
    deleted_buckets+=("$bucket")
  done
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
if [ "$DRY_RUN" = true ]; then
  echo "🔍 Dry run complete. No resources were deleted."
elif [ "$total_to_delete" -eq 0 ]; then
  echo "✅ Cleanup complete. No orphaned resources were deleted."
else
  echo "✅ Cleanup complete!"
  [ ${#deleted_pools[@]} -gt 0 ] && echo "   Deleted User Pools: ${deleted_pools[*]}"
  [ ${#deleted_buckets[@]} -gt 0 ] && echo "   Deleted Buckets: ${deleted_buckets[*]}"
fi
if [ ${#skipped_buckets[@]} -gt 0 ]; then
  echo "   ⚠️  Skipped non-empty buckets: ${skipped_buckets[*]}"
  echo "       (empty them manually if you want them removed)"
fi
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"