import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E4201: {
    title: "A Svelte <style> block needs the @hamur/css module",
    messages: [
      '<style lang="<lang>"> needs the @hamur/css module: install @hamur/css and <PREPROCESSED> and add "@hamur/css" to modules',
    ],
    cause: 'A Svelte `<style lang="…">` needs a preprocessor, and `@hamur/css` is not in `modules`.',
    fix: 'Install `@hamur/css` and the preprocessor the message names, and add `"@hamur/css"` to `modules`.',
  },
  HAMUR_E4202: {
    title: "A Svelte hook or component of Hamur is used outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "Outlet must be rendered inside a Hamur app",
      "Island must be rendered inside a Hamur app",
      "ServerIsland must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A function (`useRoute`, `useData`, `useId`, \u2026) or the `Outlet` of `@hamur/adapter-svelte`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Svelte tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4203: {
    title: "A Svelte Link to a named route is rendered in an island",
    messages: ['Link to the route "<name>" cannot render in an island; give it a path'],
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
} as const satisfies Record<string, DiagnosticRow>
