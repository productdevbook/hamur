import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E4401 } from "./adapter-preact/HAMUR_E4401.ts"
import { HAMUR_E4402 } from "./adapter-preact/HAMUR_E4402.ts"

export { HAMUR_E4401, HAMUR_E4402 }

export const DIAGNOSTICS = {
  HAMUR_E4401: {
    title: "A Preact hook or component of Hamur is used outside a Hamur app",
    message: HAMUR_E4401,
    cause:
      "A hook (`useRoute`, `useData`, `useHead`, \u2026) of `@hamur/adapter-preact`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Preact tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4402: {
    title: "A Preact Link to a named route is rendered in an island",
    message: HAMUR_E4402,
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
} as const satisfies Record<string, DiagnosticRow>
