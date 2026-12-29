# Pipeline

### Pipeline [BOARD]

- Show six columns in this fixed order: New, Qualified, Proposal, Negotiation, Won, Lost.
- Show each deal as a card with its name, organization, value, probability and close date. Make overdue open deals stand out.
- Show total value and expected revenue for open deals on the board and for each open stage. Closed stages show their deal count and value but do not contribute to open totals.
- Allow a deal to be dragged between columns to change stage and dragged within a column to change its manual priority. Dropping anywhere in a column inserts it at the chosen position. Persist order after refresh.
- A stage change is recorded automatically in the deal timeline and Dashboard recent activity. Changing stage applies that stage's default probability; reordering within the same stage does not.
- Allow a deal to be added directly to a chosen column, initialized at that stage and its default probability.
- Won and Lost are terminal: cards in either column cannot move to another stage, though their order within that closed column may be changed.
- Provide a keyboard-accessible alternative for changing a deal's stage and priority. Keep stage names visible so color is not the only cue.
