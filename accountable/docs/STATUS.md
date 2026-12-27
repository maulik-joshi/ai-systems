# Status history

- Moved the brand guidelines into the `brand` project skill for UI work.
- Defined the MVP intent, including its primary workflows, scale, persistence and deletion rules, dashboard and pipeline behavior, runtime constraints, and success priorities.
- Added default close probabilities for each deal stage and clarified that deal probabilities are independent of contact status.
- Wrote the MVP requirements and design spec using the brand direction.
- Clarified the spec's terminology, gross-value funnel and separate expected revenue, terminal Won/Lost stages, linked-record visibility after soft deletion, and required primary contact for every deal.
- Added the architecture design for the stack, UI and backend modules, data model, API contracts, backend rules, and transactional stage changes.
- Created three distinct, brand-guided Dashboard and Pipeline HTML mockups with Playwright screenshots.
- Added a tapered stage-by-stage gross-value funnel to mockup 1.
- Selected Forecast Desk (mockup 1) as the implementation direction and recorded the rationale in the spec.
- Rebalanced the seeded pipeline sample totals so gross value narrows from New through Won, with Lost shown separately.
- Aligned mockup 1 pipeline cards and totals with the seeded stage distribution and the $780,000 weighted open-revenue total.
- Refreshed mockup 1 dashboard and pipeline screenshots to reflect the updated layout and sample values.
- Added a phased MVP implementation plan covering planned files, work order, risks and unit/end-to-end proof.
- Expanded the MVP plan with a proposed file inventory, detailed phase steps and individually checkable test cases.
- Added spec requirement-group IDs and mapped the detailed implementation phases to every spec requirement in the plan.
- Revised soft-delete visibility so contact and deal deletion do not hide active parent records, and contact deletion does not hide deals.
- Refined the planned feature-oriented frontend and backend structure, isolated database-specific setup, and added versioned migration and recovery requirements.
