# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the authoritative product summary and index; read this first
- `docs/specs/<area>.md`: detailed requirements for each product area; read only the area files touched by the current change
- `docs/changes/<branch name>/intent.md`: the intent for the current change
- `docs/changes/<branch name>/plan.md`: the plan for the current change
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Read only the current change's folder under `docs/changes/<branch name>/`; do not read intent or plan documents for other changes.
Keep every `docs/specs/<area>.md` file affected by a change up to date in the same change.

Update `docs/STATUS.md` when you finish a piece of work

## Testing

- Run `npm test` before handing off changes. It runs backend pytest, frontend Vitest unit tests and Playwright end-to-end tests, and returns a nonzero exit code if any suite fails.
- Run `npm run check` before handing off changes. It runs formatting, linting, complexity, type checking, secret scanning and the full test suite.
- Fix failing tests rather than skipping or weakening them. Do not report the work complete until `npm test` passes.
- At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.
