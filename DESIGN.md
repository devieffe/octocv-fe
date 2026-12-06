# OctoCV Design System

This document records the visual and interaction patterns currently used by OctoCV. It is a practical guide for extending the existing UI, not a separate component library. Prefer the Tailwind classes and shared SCSS patterns already in the app over introducing one-off styling.

## Product feel

OctoCV is a focused, approachable career toolkit. The interface should feel confident and modern while keeping the user's CV, assessments, and next steps easy to understand.

- Prioritize clear hierarchy and readable content over decoration.
- Use coral as the primary action and emphasis color; reserve other accents for meaning.
- Keep surfaces calm and low-contrast, especially behind long-form content and forms.
- Avoid pure-black page backgrounds. The darkest brand surface is deep navy (`#020617`).

## Color and themes

The app supports dark and light themes. Dark is the fallback; saved user choice takes precedence, followed by the operating-system preference. Theme choice is stored as `octocv_theme` in local storage and a cookie. Theme-aware components use `useTheme()` and the root `data-theme` attribute.

| Role | Dark theme | Light theme | Typical use |
| --- | --- | --- | --- |
| Primary page background | `#020617` / Tailwind `slate-950` | `#F8FAFC` | Hero, landing bands, app shell |
| Raised section / header | `#0F172A` / `slate-900` | `#FFFFFF` | Navigation, alternating sections |
| Card surface | `slate-900` or `slate-950` | `slate-100` or white | Cards, forms, menus |
| Primary text | `#F8FAFC` / white | `#0F172A` / `slate-900` | Headings and key content |
| Secondary text | `gray-400` | `slate-600` | Descriptions, supporting copy |
| Muted text | `gray-500` | `slate-500` | Metadata and quiet labels |
| Brand coral | `#F97070` / `red-500` | `#F97070` / `red-500` | Primary actions, links, emphasis |
| Coral hover | `#E05252` / `red-700` | `#E05252` / `red-700` | Hover and active feedback |

Use emerald/green for success, amber/orange for warnings, and blue for informational or technical accents. These are semantic accents, not alternatives to the coral brand color. Light mode has overrides in `src/index.css`; check both themes when adding a Tailwind color utility.

## Typography

- **Typeface:** Poppins, loaded globally in `src/style.scss`.
- **Display headings:** bold or black weights (`font-bold` to `font-black`), tight line height, and responsive Tailwind sizes. Landing section titles commonly use `text-4xl sm:text-5xl`.
- **Card headings:** usually `text-xl` and bold; supporting headings are smaller and should remain clearly subordinate.
- **Body copy:** regular weight, relaxed line height, and `gray-400` / `slate-600` in supporting roles.
- Do not place eyebrow text above headings. Let the heading and a concise supporting sentence establish context.
- Use sentence case for UI labels, headings, and compact metadata.

The root font size is intentionally adjusted in `src/style.scss`; prefer Tailwind's responsive type utilities over adding fixed pixel sizes.

## Layout and spacing

- Landing sections use a centered `max-w-7xl` content area with responsive horizontal padding (`px-4 sm:px-6 lg:px-8`).
- Narrow reading and form flows use smaller max widths (`max-w-4xl`, `max-w-md`).
- Use Tailwind's 4px spacing scale and responsive spacing utilities. Common section padding is `py-12 sm:py-16`; cards commonly use `p-6` or `p-8`.
- Cards use `rounded-2xl`; controls and buttons generally use `rounded-xl`. Menus may use `rounded-lg` for compact items.
- Do not use 1px borders or divider lines in the interface. Separate content with spacing, background surfaces, and hierarchy. Apply shadows to floating or elevated elements, not every card.
- Keep columns responsive: stack on narrow screens, then introduce multi-column grids when their content remains readable. The custom `nav` breakpoint is 980px; Tailwind's standard breakpoints and the custom `xxl` breakpoint are defined in `tailwind.config.js`.

## Components and states

### Buttons

- **Primary:** `.hero-cta-primary` — coral base, white semibold text, rounded-xl shape, and a subtle warm highlight. Use for the main action in a flow.
- **Secondary:** `.hero-cta-secondary` — neutral translucent surface with theme-appropriate text. Use for alternate or less prominent actions.
- **Text action:** coral text with a darker coral hover state.
- Disabled controls should remain legible and communicate that they cannot currently be used.
- Preserve visible keyboard focus; `:focus-visible` uses a 2px coral outline with offset.

### Cards and forms

- Cards group related information and use dark/light theme surfaces with rounded-2xl corners.
- Dashboard surfaces should make primary actions and next steps easy to find, with quiet supporting content and generous breathing room.
- Inputs and selects use rounded-xl shapes, clear labels, adequate touch height, and visible focus states.
- Keep validation and status messages close to the control or action they describe. Use red for errors, amber for warnings, and emerald for success.
- In the dashboard, use a small centered dialog for action results, request errors, and destructive confirmations. Match the login card’s rounded surface and keep the copy short. Keep field labels, native validation, and persistent results in the form itself.
- Auth cards reuse the hero's dotted overlay and soft ambient gradients; keep their text and controls above decorative layers.
- Resume-template previews represent exported document layouts and should remain visually distinct from the app's own card styling.

### Navigation and icons

- The landing navigation is fixed, compact, and uses coral for the active or primary state.
- App navigation uses a fixed top bar and a narrow icon sidebar; retain clear active, hover, and focus states.
- Lucide React is the standard interface icon set. Keep icons consistent in stroke weight and size within a control.

## Visual effects and motion

- The hero uses a repeating 12px dotted mask over three soft, independently drifting gradient glows. Reuse this layered treatment sparingly for branded emphasis (including auth cards), not as a general page background.
- Hero content and landing cards use restrained fade-and-rise reveals. Avoid adding motion that delays access to content or repeats unexpectedly.
- How-it-works connector details reveal in the order dots → arrow → dots; keep the arrow aligned with the dot trail.
- Follow `prefers-reduced-motion`: `src/index.css` reduces animation, transition, and smooth-scroll durations for users who request it.
- Avoid large, fast, high-contrast movement behind dense text.

## Accessibility and content

- Use semantic headings in order and label every form control.
- Provide text labels or accessible names for icon-only buttons; decorative artwork should be hidden from assistive technology.
- Maintain readable contrast in both themes and do not communicate status with color alone.
- Keep descriptions concise and action-oriented; use sentence case and plain language.
- Ensure buttons and inputs remain usable at mobile widths without reducing type below a comfortable reading size.

## Source of truth

- Global typography, branded effects, and shared component effects: `src/style.scss`
- Theme overrides, focus styles, and reduced-motion behavior: `src/index.css`
- Dashboard surface, borderless controls, and focus treatment: `src/components/dashboard.css`
- Tailwind breakpoints and project color extensions: `tailwind.config.js`
- Theme preference and root theme application: `src/context/ThemeContext.jsx`
- Landing-page component examples: `src/components/Home/`
- App shell, top bar, and sidebar examples: `src/components/DashboardLayout.js` and `src/components/Sidebar.js`
