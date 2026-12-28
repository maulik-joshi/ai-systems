# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Clarifications

- Use one persistent, keyboard-accessible toggle in the shared app shell/navigation so it is available on every page. Give it a clear text and ARIA label.
- Use dark-mode-specific tokens that preserve the brand hues and semantic chart/stage meanings. Target WCAG 2.2 AA: 4.5:1 for normal text and 3:1 for large text and UI graphics.
- Store the choice in `localStorage` for the current browser profile. Save PNG screenshots as `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
