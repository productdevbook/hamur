import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E4401: {
    title: "A Preact hook or component of Hamur is used outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "Island must be rendered inside a Hamur app",
      "ServerIsland must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A hook (`useRoute`, `useData`, `useHead`, \u2026) of `@hamur/adapter-preact`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Preact tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4402: {
    title: "A Preact Link to a named route is rendered in an island",
    messages: ['Link to the route "<name>" cannot render in an island; give it a path'],
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
} as const satisfies Record<string, DiagnosticRow>
