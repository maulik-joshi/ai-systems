# Deals and probability

## Functional requirements

## Deals and probability [DEAL]

A deal has a name, organization, required primary-contact reference, stage, USD value, probability of close and expected or actual close date. On creation or when changing the primary contact or organization, require an active primary contact belonging to the selected organization. If that contact is later deleted, preserve the required stored reference while redacting the contact in responses; allow unrelated edits and stage changes, or selection of an active replacement. Deal stages and default probabilities are:

| Deal stage  | Default probability |
| ----------- | ------------------: |
| New         |                 10% |
| Qualified   |                 25% |
| Proposal    |                 50% |
| Negotiation |                 75% |
| Won         |                100% |
| Lost        |                  0% |

- Creating a deal in a stage initializes its probability to that stage's default.
- Moving a deal to a different stage replaces its probability with the new stage's default, including after a manual probability edit.
- Probability can be edited by hand from 0% to 100%. The manual value remains until the deal changes stage.
- Value must be non-negative. Store and calculate USD amounts without floating-point rounding errors.
- An open deal past its expected close date is late. Won and Lost are terminal closed stages and cannot be reopened or changed into one another.
- When a deal enters Won or Lost, record its actual close date. When it enters Won, retain the value and date from that transition for historical revenue, even if the deal's current value later changes. Record every stage change, including its previous and new stage and timestamp.
- Stage changes and value/probability updates must be persisted and reflected immediately in the pipeline, tables and dashboard.
