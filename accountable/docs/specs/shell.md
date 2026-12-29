# App shell and brand

## Information architecture and visual design

### App shell [SHELL]

- Land on the Dashboard after startup.
- Provide persistent navigation to Dashboard, Organizations, Contacts, Deals and Pipeline.
- Provide a keyboard-accessible user menu under the signed-in user's initials in the shared app shell. The menu contains the user's identity, theme choices (Light, Dark and System), and Sign out.
- Use Light as the default theme. Persist Light, Dark or System in `localStorage` for the current browser profile. System follows the device's color-scheme setting and reacts to later device-theme changes.
- Use clear page titles, concise action labels, and an obvious primary action for adding a record.
- On desktop, keep navigation and content within a restrained, consistent layout. Do not design a phone layout for this MVP.
- Use Instrument Sans for headings and body text, Instrument Serif sparingly for an accent, and JetBrains Mono for numbers and identifiers.

### Brand system [BRAND]

- Define colors as shared light and dark mode tokens. Do not scatter theme-specific overrides through feature components.
- In light mode, use a page background of `#F0F4F5` with white, rounded panels and cards. In dark mode, use a page background of `#04232E` with black panels and cards. Avoid panel outlines and one-edge borders in both modes.
- Use Midnight (`#073B4C`) for ink on light surfaces and Sea Mist (`#CDD8DB`) for ink on dark surfaces. Use Sea Green (`#06D6A0`) for primary actions, Marigold (`#FFC145`) and Coral (`#F78C6B`) as supporting accents. Darken bright accent colors where needed for readable small text on light backgrounds and lighten them where needed on dark backgrounds.
- Use Cerulean (`#118AB2`, white text) for information and Raspberry (`#EF476F`, white text) for alerts. Use the brand colors consistently across charts and pipeline stages; never use color alone to communicate meaning.
- Preserve the same semantic colors and visible labels in both modes. Text and UI graphics must meet WCAG 2.2 AA contrast targets: 4.5:1 for normal text and 3:1 for large text and UI graphics.
- Charts, dialogs, messages and empty states must use the active mode's tokens and remain readable.
- Keep gradients rare. Format every monetary amount with its USD currency symbol.
- Keep interface copy plain and businesslike, with short labels and no exclamation marks.
