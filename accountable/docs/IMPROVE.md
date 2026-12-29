# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Do not add a rule for a one-off finding.
3. For every Important finding, record whether it was fixed and which check proves the fix. If a visual or accessibility finding is not covered by automation, record that gap explicitly rather than treating passing tests as proof.
4. Remove anything out of date.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
