# Comment ordering migration

Comments use a required `orderKey` derived from their immutable creation time
and document ID. The key breaks ties when comments have identical timestamps.
New writes create the key transactionally. Existing deployments must backfill
before accepting the required schema; a fresh empty deployment needs no backfill.

On development deployment `woozy-spaniel-283`, the migration dry run and actual
run each processed 30 records. A read-only check immediately afterward found 30
comments, 30 distinct keys, and no missing keys. The required-key schema and
indexes subsequently deployed successfully. Existing comments were retained.

For another deployment containing older comments, use a maintenance window.
Stop all comment writes before the staging deployment and keep them stopped
until the final schema is deployed and verified; otherwise new legacy writers
can create comments without keys during the backfill:

1. Follow the deployment-target guard and obtain any required production consent.
2. Deploy a staging copy of this revision with `comments.orderKey` in
   `convex/schema.ts` and `commentResultValidator.orderKey` in
   `convex/comments.ts` temporarily changed to `v.optional(v.string())`.
   Do not use the new comment reads during this maintenance stage: ordering is
   not guaranteed until every record is backfilled.
3. Run `migrations:backfillCommentOrderKeys` with `{"dryRun":true}`, then run
   it without `dryRun`. Check migration status and verify every comment has a
   distinct key before continuing. Keep existing content and counts intact.
4. Restore both required `v.string()` validators and deploy the final revision.
   Verify the deployment and comment queries before reopening access.

The migration is idempotent and rewrites a missing or incorrect key from the
comment ID and creation time. Do not tighten the schema until verification has
completed for the target deployment.
