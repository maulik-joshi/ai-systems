# Dashboard

### Dashboard [DASH]

Show sales performance for the most recent 12 months, grouped by calendar month, plus current work and follow-ups:

- Summary values for deals won, revenue won, total open pipeline value and expected revenue.
- A line chart of monthly won revenue and deals won. Revenue uses the amount captured when a deal entered Won.
- A bar-chart funnel of gross value for deals currently in each stage, excluding records hidden by soft deletion. Do not probability-weight these bars.
- Show probability-weighted expected revenue separately as a dashboard summary and in the open-stage pipeline totals. This lets the gross-value funnel be compared with the open-pipeline total without conflating it with forecast revenue.
- A compact pipeline visualization showing stage order, deal counts and gross value, with stage probability available in the stage summary.
- Recent activity, including automatic deal-stage changes, and follow-ups grouped as upcoming or overdue. Marking a follow-up done removes it from active tasks while retaining its completion history.
- Provide useful empty states when a chart, activity list or task list has no data.

The weighted expected revenue for an open deal is `deal value * probability / 100`. Won and Lost deals are excluded from open-pipeline and expected-revenue totals, but remain available in historical reporting unless hidden because of soft deletion of the deal or its organization. Deleting a primary contact does not remove a visible deal from dashboard figures.
