# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
2. Record every Important finding in `docs/changes/<branch name>/review.md`, including its fixed/unfixed status, the specific check that proves it, and any runtime or visual/accessibility gap. Do not treat a passing static or unit check as proof of a live deployment or external-service behavior.
3. For a mistake that has happened twice, add the correction to `AGENTS.md` or `docs/REVIEW.md`, or suggest a change to `docs/STANDARDS.md` for the person to make. If a tool can catch it, add it to the checks instead. Do not add a rule for a one-off finding.
4. Remove anything out of date, including stale review records, instructions and acceptance claims.
5. Improve this file so the next round makes a better change. Keep this as the last step.
