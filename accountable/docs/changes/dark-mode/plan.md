# Dark mode plan

## Files that change

| File                                                 | Change                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/src/App.tsx`                               | Add shared theme state with light mode as the default, restore the saved `localStorage` preference, render the keyboard-accessible toggle in the shell, and pass the active theme to chart presentation where SVG colors cannot consume CSS tokens directly.                                        |
| `frontend/src/styles.css`                            | Consolidate the existing light colors into shared tokens, add dark-mode token values from the brand guidance, apply tokens to every surface and state, and style the toggle without changing the existing light-mode layout. Replace hardcoded colors that would otherwise bypass the active theme. |
| `frontend/src/test/setup.ts`                         | Reset theme-related browser storage between unit tests so tests remain isolated and deterministic.                                                                                                                                                                                                  |
| `frontend/src/features/dashboard/dashboard.test.tsx` | Verify dashboard charts, metrics, panels, feedback states and mode-sensitive presentation continue to render with the active theme.                                                                                                                                                                 |
| `frontend/src/features/pipeline/pipeline.test.tsx`   | Verify pipeline cards, stage colors, totals, controls and error states remain readable and semantically labeled in both themes.                                                                                                                                                                     |
| `e2e/dark-mode.spec.ts`                              | Add the required browser journey for the default light mode, accessible toggle, dashboard/pipeline mode changes, reload persistence, console-error checks and four screenshots.                                                                                                                     |
| `e2e/fixtures.ts`                                    | Clear the theme preference before each isolated browser test and restore the expected light-mode starting state without affecting the seeded database.                                                                                                                                              |
| `docs/changes/dark-mode/dashboard-light.png`         | Save the accepted light dashboard screenshot.                                                                                                                                                                                                                                                       |
| `docs/changes/dark-mode/dashboard-dark.png`          | Save the accepted dark dashboard screenshot.                                                                                                                                                                                                                                                        |
| `docs/changes/dark-mode/pipeline-light.png`          | Save the accepted light pipeline screenshot.                                                                                                                                                                                                                                                        |
| `docs/changes/dark-mode/pipeline-dark.png`           | Save the accepted dark pipeline screenshot.                                                                                                                                                                                                                                                         |
| `docs/STATUS.md`                                     | Append the implementation, test and screenshot completion entry.                                                                                                                                                                                                                                    |

No backend, API, database or dependency-manifest changes are expected.

## Order of work

Execute the phases in order. Each phase must preserve the existing desktop layout and leave light mode visually unchanged except for the new toggle.

### Phase 1: Inventory and token foundation

1. Audit `App.tsx` and `styles.css` for hardcoded colors, chart colors, status colors, focus states, dialogs, messages, empty states and inline SVG presentation.
2. Define one shared set of light and dark tokens for page surfaces, panels, text, muted text, controls, focus indicators, borders where existing controls require them, and semantic chart/stage colors.
3. Keep the existing light values as the light token values wherever possible. Add dark values using the brand guidance: `#04232E` page background, black panels/cards, Sea Mist ink, and adjusted accent values where needed.
4. Confirm token pairings against WCAG 2.2 AA targets before applying them broadly; preserve stage labels and other non-color cues.

**Exit:** every color needed by shared UI, dashboard, pipeline, dialogs and messages has a named token or a deliberate chart value derived from the same theme source; no new dependency is required.

### Phase 2: Shell preference and accessible control

1. Add a theme preference type and initialize it to light unless `localStorage` contains a valid saved choice.
2. Apply the active theme at the app root before rendering the shell so the page does not remain in the wrong mode after reload.
3. Add one persistent toggle to the shared navigation shell. Give it a clear visible label and ARIA label, expose its current state, and make it operable by keyboard.
4. Save changes to the agreed `localStorage` key and do not read or react to the device color-scheme preference.
5. Keep route changes, form state and API behavior independent from the theme preference.

**Exit:** the toggle is available on Dashboard, Organizations, Contacts, Deals and Pipeline, light mode remains the default, and a valid preference survives reload.

### Phase 3: Apply themes to all visual surfaces

1. Replace scattered CSS color literals with the token values while preserving the current light-mode geometry, spacing, typography and content.
2. Theme the app shell, navigation, tables, forms, buttons, focus states, panels, metric cards, dialogs, validation/error messages, loading states and empty states.
3. Theme dashboard charts, funnel graphics and legends, using the active token set rather than a second untracked palette.
4. Theme pipeline columns, cards, stage indicators and totals while keeping stage names visible and meaning independent of color.
5. Check every route and detail view for inherited text/background combinations and unintended white or dark-only overrides.

**Exit:** both modes are coherent across all sections; charts, dialogs and messages remain readable; light-mode screenshots show no visual change other than the toggle.

### Phase 4: Unit and browser proof

1. Add focused unit coverage for default theme selection, valid preference restoration, preference updates, invalid/missing storage fallback and accessible toggle state.
2. Extend dashboard and pipeline tests for theme-sensitive rendering, semantic labels, charts and failure/empty states without duplicating implementation details.
3. Add `e2e/dark-mode.spec.ts` using the existing isolated fixture. Verify light default, toggle operation, navigation coverage, reload persistence and no page-console errors.
4. Capture the four named screenshots from stable seeded Dashboard and Pipeline states in both modes.
5. Run `npm run check`, review the diff for scattered overrides and confirm the screenshot files are present under the change directory.

**Exit:** the targeted unit/browser proof and full check pass, the four screenshots are saved, and the change is ready for handoff.

## Risks

- **Light-mode regression:** Replacing existing literals can subtly change the current appearance. Preserve current light token values and compare the light dashboard and pipeline screenshots before and after the change.
- **Chart color drift:** Recharts and other SVG presentation values may not inherit CSS variables consistently. Keep chart values derived from the same token source rather than duplicating an unrelated dark palette.
- **Contrast failures:** Bright Sea Green, Marigold and Coral require adjusted text treatments in both modes. Check normal text, large text, focus indicators and meaningful UI graphics against the WCAG 2.2 AA targets.
- **Color-only meaning:** Darkening or lightening stage colors can weaken distinctions. Keep stage names, labels and other textual cues visible in charts, cards and pipeline columns.
- **Preference leakage:** Browser storage can make one E2E test affect another. Clear the theme preference in the fixture and explicitly test both default and persisted states.
- **Flash or inconsistent startup theme:** Applying the theme after the first render can briefly show the wrong surface. Initialize from storage before the shell is displayed and test a reload path.
- **Screenshot instability:** Chart animation, seeded data and viewport differences can make evidence noisy. Use the existing test setup, stable data and deterministic waits before capture.
- **Scope expansion:** Theme work may expose unrelated layout or accessibility issues. Fix issues caused by the new tokens or toggle, but do not redesign the desktop layout or add device-theme behavior.

## Proof

### Unit tests

- Theme initialization defaults to light when storage is empty, malformed or contains an unsupported value.
- A valid stored theme is restored and applied to the app root.
- Toggling updates the active theme, persists the choice and exposes an accurate accessible name/state.
- Existing dashboard unit coverage renders metrics, charts, funnel, empty states and messages with the active theme.
- Existing pipeline unit coverage renders stage colors, labels, totals, cards, controls and error states with the active theme.
- Shared feedback, dialogs, form controls and focus states use theme tokens rather than hardcoded mode-specific overrides.

### End-to-end tests

- A new `e2e/dark-mode.spec.ts` test starts in light mode, finds the shell toggle by its accessible name, switches to dark mode and verifies the active mode on Dashboard and Pipeline.
- The same journey reloads the browser and verifies that dark mode remains selected, then switches back to light mode and verifies the preference is updated.
- The journey checks that the toggle is available across the shared shell and that no browser-console errors occur.
- The journey saves `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png` under `docs/changes/dark-mode/`.
- The existing dashboard, pipeline, records, activities and lifecycle browser suites continue to pass with the fixture's light-mode isolation.
- `npm run check` passes, including formatting, linting, type checking, secret scanning and the complete test suite.
