# Contacts

## Functional requirements

## Contacts [CONTACT]

A contact has a name, email, phone, job title, organization and status (`lead`, `qualified` or `customer`). A contact is the lead; there is no separate Lead record or list. Contact status is independent of deal stage and does not set a deal's probability; "Qualified" as a contact status and "Qualified" as a deal stage are separate concepts. Contacts can be searched, sorted, filtered by status, edited and soft-deleted. Soft-deleting a contact hides that contact and its linked activities, but not its organization or deals; all rows remain in storage.
