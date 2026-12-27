# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

- Run `npm test` before handing off changes. It runs backend pytest, frontend Vitest unit tests and Playwright end-to-end tests, and returns a nonzero exit code if any suite fails.
- Fix failing tests rather than skipping or weakening them. Do not report the work complete until `npm test` passes.
