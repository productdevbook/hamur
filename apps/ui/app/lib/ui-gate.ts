/**
 * The `/ui` section's gate (docs/design/10-ui.md, Docs: open since 2026-11-21). `vite dev` and a
 * build have it unless `UI_PREVIEW=0`, which builds the site without it. `routes.ts` and
 * `react-router.config.ts` read the choice here; the app's code reads it as `__UI_PREVIEW__` (a
 * `define`), so a build without the section drops every branch that names it.
 */

declare global {
  /** Whether this build or dev server has the `/ui` section and `/r/*.json`. */
  const __UI_PREVIEW__: boolean
  /** The origin a build's registry names in its URLs (`registryDependencies`, `homepage`). */
  const __UI_ORIGIN__: string
}

export const uiPreview = () => process.env.UI_PREVIEW !== '0'

/** The deploy origin (`app/root.tsx`'s), unless `UI_ORIGIN` names another. */
export const uiOrigin = () => process.env.UI_ORIGIN || 'https://hamur.dev'
