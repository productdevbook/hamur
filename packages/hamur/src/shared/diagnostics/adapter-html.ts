import type { DiagnosticRow } from "./row.ts"
import { HAMUR_E4501 } from "./adapter-html/HAMUR_E4501.ts"
import { HAMUR_E4502 } from "./adapter-html/HAMUR_E4502.ts"
import { HAMUR_E4503 } from "./adapter-html/HAMUR_E4503.ts"

export { HAMUR_E4501, HAMUR_E4502, HAMUR_E4503 }

export const DIAGNOSTICS = {
  HAMUR_E4501: {
    title: "An html function of Hamur is called outside a Hamur app",
    message: HAMUR_E4501,
    cause:
      "A function of `@hamur/adapter-html` (`useRoute`, `useData`, `useState`, \u2026), a `.server` component or a `Link` to a named route runs outside the render of the app's pages, such as at a module's top level, in an event handler or in a component rendered alone, so the app's context is not there.",
    fix: "Call it while a page, layout or component of the app renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4502: {
    title: "An html component does not return a string",
    message: HAMUR_E4502,
    cause:
      "A page, layout or component of an html app returned something other than a string, and the html adapter writes only strings.",
    fix: "Return the component's markup as a string.",
  },
  HAMUR_E4503: {
    title: "The html adapter is asked to render a value that is not a component",
    message: HAMUR_E4503,
    cause:
      "A component rendered alone, such as a mail template or a component of `renderComponent` in a test, is neither a function nor an object with a `render` function.",
    fix: "Default-export a function that returns the markup as a string, or an object whose `render` is one.",
  },
} as const satisfies Record<string, DiagnosticRow>
