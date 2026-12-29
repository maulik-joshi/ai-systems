# Data lifecycle and sample data

### Data lifecycle and sample data [DATA]

- Persist all changes across browser refreshes and application restarts.
- Seed realistic sample organizations, contacts at every status, deals at every stage (including historical wins/losses, future closes and late deals) and activities with upcoming and overdue follow-ups.
- Development and tests use isolated local SQLite databases. Supabase-backed environments start with the sample data and do not migrate existing local development or test data.
- Seed two open deals in each open stage, with gross stage totals of New $800,000, Qualified $600,000, Proposal $500,000 and Negotiation $400,000. Seed 18 Won deals totaling $247,850 and two Lost deals totaling $300,000; show Lost as a separate outcome, outside the funnel. The open deals total $2,300,000 gross and $780,000 probability-weighted expected revenue. This creates a funnel where New is largest and Won is smallest by gross value.
- The documented seed command resets the local database to the sample data.
- Support approximately 50 organizations, 100 contacts and 50 deals, plus an effectively unbounded number of activities for the local SQLite database.
