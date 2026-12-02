# Front-end Review Checklist

Apply this systematically when reviewing any front-end file.

The shared engineering guidelines at [`protocols/engineering_guidelines.md`](../../../protocols/engineering_guidelines.md) define the implicit standard against which the code is measured. Flag departures (overcomplication, speculative scope, drifting refactors, unverified work) under the appropriate section below or as their own finding.

Scope: TypeScript/JavaScript (`.ts/.tsx/.js/.jsx`), React/Next, Vue, Svelte, Angular, CSS/SCSS/Tailwind/CSS modules/design tokens, HTML templates, front-end build config, and JavaScript/TypeScript server code within the limits under Data Contract.

## Correctness and Security
- Logic does what the names and callers expect: off-by-one, wrong conditions
- Promises awaited and rejections handled; no floating promises
- Errors surfaced to the user, not swallowed in `catch {}`
- XSS: no `dangerouslySetInnerHTML`, `v-html`, `innerHTML` or `{@html}` with
  untrusted data; URLs sanitised (`javascript:` hrefs)
- No secrets, API keys or tokens in client code or in public env vars
  (`NEXT_PUBLIC_*`, `VITE_*`)
- Auth tokens not in `localStorage` when an httpOnly cookie is available
- Untrusted input validated before use
- `target="_blank"` links carry `rel="noopener noreferrer"`

## Structure
- Imports organised; no circular imports between features
- One component per file for non-trivial components
- Feature/folder boundaries follow the project's existing convention
- Consistent error-handling and data-fetching strategy across the app

## Simplicity, Duplication and Cruft
- **Cruft:** flag unused components, props, exports, CSS classes or feature flags; commented-out JSX; stale polyfills.
- **Duplication:** flag copy-pasted components differing only by a prop; repeated class strings or style values that belong in an existing token, utility or variant; near-identical hooks; utilities reimplemented that the framework or project already provides.
- **Overly complex code:** flag deeply nested ternaries in JSX; prop drilling through many levels where composition fixes it; `useEffect` chains syncing derived state; premature abstractions (generic "Base" components, config-driven renderers) for one or two call sites; speculative props nobody passes.
- **Unnecessary wrappers and indirection:** flag single-use wrapper components that only forward props; thin wrappers around `fetch` or a UI-library component that just rename props; context providers holding one static value.
- **Reporting standard:** cite concrete `file:line`, name the specific simplification (inline, delete, consolidate, flatten), and explain the concrete risk (copy drift, hidden control flow, cognitive load, maintenance drag); acknowledge clean, simple code rather than inventing issues.

## TypeScript
- `strict` on (or flag its absence)
- No `any`, `as any` or non-null `!` without justification
- `unknown` plus narrowing at boundaries
- API responses typed, and runtime-validated with the project's schema library
  (such as zod) if one exists
- Discriminated unions for UI state (`idle | loading | error | success`) over
  boolean soup
- Props typed explicitly
- No `@ts-ignore` without a comment
- Generics only when they earn their keep

## Components and State
- Single responsibility; props minimal and named for intent
- State lives at the lowest common owner; derived values computed, not stored
- Effects only for syncing with external systems, with correct dependency arrays
  and cleanup (subscriptions, timers, aborts)
- Stable `key`s (not array index for reorderable lists)
- Controlled vs uncontrolled inputs used deliberately
- Server state via the project's existing data layer (React Query, SWR, loaders,
  stores) rather than ad hoc fetch-in-effect
- Framework idioms respected: Vue reactivity pitfalls, Svelte stores, Angular
  change detection and subscriptions unsubscribed

## Styling and Design System
- Find the system first (component library, `components/ui`, tokens, theme,
  `tailwind.config.*`, CSS variables) and judge against it
- Reuse existing components and variants before creating new ones
- Colours, spacing, radii, typography and shadows come from tokens, not magic
  values
- No one-off overrides fighting the library (`!important`, deep selectors)
- Responsive behaviour at the project's breakpoints
- Dark mode and theming respected if the project supports them
- Class lists readable; extract a variant when the same long list repeats
- A deviation from the design system is a finding unless justified; suggest the
  existing token or component to use

## Accessibility
- Semantic elements: `button` not clickable `div`, headings in order, landmarks,
  lists
- Every interactive element keyboard-reachable and operable, visible focus, no
  keyboard traps
- Focus managed on route change and in modals/dialogs (trap and restore)
- Form inputs have labels; errors are announced and associated
  (`aria-describedby`)
- Images have meaningful `alt` or `alt=""`
- ARIA used only when native semantics cannot do it, and correctly
- Colour contrast meets WCAG AA; colour is not the only signal
- `prefers-reduced-motion` respected for non-essential animation
- Target sizes comfortable on touch

## UX Workflow
- Count the steps and clicks for the primary task and flag avoidable ones
- Every async view has loading, empty, error and success states
- Feedback on every action (pending, success, failure); no double-submit
- Destructive actions confirmed or undoable
- Inline validation at the right moment (not on first keystroke), preserving user
  input on error
- Sensible defaults and remembered choices
- Navigation and back button behave predictably; URL reflects shareable state
  (filters, tabs, pagination)
- Copy is clear and consistent with the rest of the product
- Phrase findings as concrete improvements that use existing components and
  patterns

## Performance
- Avoid unnecessary re-renders: unstable object/array/function props to memoised
  children, context values recreated every render
- Memoisation only where measured or obvious
- Long lists virtualised; routes and heavy components code-split
- Images sized, lazy-loaded and in modern formats
- No large dependencies for trivial jobs (flag bundle impact)
- Request waterfalls and duplicate fetches
- Debounced search and resize handlers
- Layout shift (reserve space); Core Web Vitals (LCP, INP, CLS) on key pages

## Data Contract
- Client side of the API seam: request and response types match the server
  contract (generated types or a shared schema where the project has one)
- Nullable and optional fields handled
- Errors and non-2xx responses mapped to user-facing states
- Pagination and cursor handling correct
- No business rules duplicated on the client that the server already enforces
  (or, if duplicated for UX, kept consistent)
- Python server code goes to the Backend Engineer. JavaScript or TypeScript
  server code (Express or Fastify handlers, Next.js API routes, server actions)
  is reviewed here with Correctness and Security, TypeScript, Simplicity and
  this section: inputs validated on the server, auth checked in each handler,
  no secrets returned to the client. Note that auth design, scaling and
  persistence were not reviewed
