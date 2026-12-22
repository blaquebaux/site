# Scheduled Bumble editions

The cloud Market Pulse and Weekly Brief tasks retain their existing times. They submit one complete, dated JSON source through the GitHub connector. Follow the [article schema](PUBLISHING.md). Keep each observation time, URL, table and interpretation. Each automated article carries archived-unverified status until separate editorial review.

1. Read the current main revision and look for the exact edition ID in the source folder, its branch and open PRs. Reuse an identical pending edition. Stop on any conflicting payload. Never overwrite an existing edition.
2. Branch from the current main revision using the name bumble/YYYY-MM-DD-kind. Add only bumble/briefings/YYYY-MM-DD-kind.json. Commit to that branch. Never advance main directly or force a branch update.
3. Confirm the diff has exactly that one addition. Open a ready PR to main and request GitHub squash auto-merge. Keep the required quality check and all rules. Report any conflict, authorization issue or failed check in the scheduled chat and preserve the exact edition for recovery.
4. The required check validates the article and compiles the archive from source before staging the preview. A single new edition on main starts another check and stages Pages for the owner's approval. A PR alone never deploys. A changed main revision invalidates an older deployment.
5. Report the PR and release state accurately. Verify the public archive contains the exact edition and its article route works before calling it live. Leave the approval to the owner.

The source files are authoritative. The checked-in archive is a convenience copy. Each release rebuilds it. Do not include generated files in a scheduled PR. A mixed change, correction or backfill requires manual release review.
