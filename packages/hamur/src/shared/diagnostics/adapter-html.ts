import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E4501: {
    title: "An html function of Hamur is called outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "<name>.server must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A function of `@hamur/adapter-html` (`useRoute`, `useData`, `useState`, \u2026), a `.server` component or a `Link` to a named route runs outside the render of the app's pages, such as at a module's top level, in an event handler or in a component rendered alone, so the app's context is not there.",
    fix: "Call it while a page, layout or component of the app renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4502: {
    title: "An html component does not return a string",
    messages: [
      '"<name>" must return a string',
      "renderComponent of the html adapter: the component must return a string",
    ],
    cause:
      "A page, layout or component of an html app returned something other than a string, and the html adapter writes only strings.",
    fix: "Return the component's markup as a string.",
  },
  HAMUR_E4503: {
    title: "The html adapter is asked to render a value that is not a component",
    messages: [
      "renderComponent of the html adapter takes a function returning a string, or an object with a render function",
    ],
    cause:
      "A component rendered alone, such as a mail template or a component of `renderComponent` in a test, is neither a function nor an object with a `render` function.",
    fix: "Default-export a function that returns the markup as a string, or an object whose `render` is one.",
  },
} as const satisfies Record<string, DiagnosticRow>
