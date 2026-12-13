import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E4302 } from "./adapter-solid/HAMUR_E4302.ts"
import { HAMUR_E4303 } from "./adapter-solid/HAMUR_E4303.ts"
import { HAMUR_E4304 } from "./adapter-solid/HAMUR_E4304.ts"

export { HAMUR_E4302, HAMUR_E4303, HAMUR_E4304 }

export const DIAGNOSTICS = {
  HAMUR_E4301: {
    title: "The installed Solid is not Solid 2",
    message:
      "@hamur/adapter-solid supports Solid 2 only: solid-js {version} is installed in {rootDir}. Install it with: bun add solid-js@latest @solidjs/web@latest @solidjs/babel-plugin@latest",
    cause: "The app has a `solid-js` of another major than 2, and the adapter compiles only Solid 2.",
    fix: "Run the `bun add` command of the message.",
  },
  HAMUR_E4302: {
    title: "A Solid hook or component of Hamur is used outside a Hamur app",
    message: HAMUR_E4302,
    cause:
      "A hook (`useRoute`, `useData`, `useHead`, \u2026) or the `Outlet` of `@hamur/adapter-solid`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Solid tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4303: {
    title: "A Solid Link to a named route is rendered in an island",
    message: HAMUR_E4303,
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4304: {
    title: "A Solid Portal's children wait for data on the server",
    message: HAMUR_E4304,
    cause:
      "On the server a `Portal` writes its children at once, and something inside them waits for data, so the markup it would write is not complete.",
    fix: "Wrap what they wait for in a `Loading` boundary inside the component the `Portal` renders.",
  },
} as const satisfies Record<string, DiagnosticRow>
