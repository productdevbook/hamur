import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E4701: {
    title: "The installed Qwik is outside the supported range",
    messages: [
      "@hamur/adapter-qwik supports @qwik.dev/core <range>: <version> is installed in <rootDir>. Install it with: bun add @qwik.dev/core@<range>",
    ],
    cause: "The `@qwik.dev/core` in the app is of a version the adapter does not support.",
    fix: "Run the `bun add` command of the message.",
  },
  HAMUR_E4702: {
    title: "The app lists @builder.io/qwik, which is Qwik 1",
    messages: [
      "@hamur/adapter-qwik supports Qwik 2 (@qwik.dev/core); @builder.io/qwik is Qwik 1. Move the components with bunx @qwik.dev/core@<range> migrate-v2 and remove @builder.io/qwik",
    ],
    cause: "The app's `dependencies` or `devDependencies` hold `@builder.io/qwik`, the package of Qwik 1.",
    fix: "Run `bunx @qwik.dev/core@<range> migrate-v2` as the message says, then remove `@builder.io/qwik`.",
  },
  HAMUR_E4703: {
    title: "The Qwik optimizer reports errors in a file",
    messages: ["<file>:<line>:<column>: <message>"],
    cause: "The Qwik optimizer found an error in a component file, as a value a `$` function cannot capture.",
    fix: "Fix each error the message lists.",
  },
  HAMUR_E4704: {
    title: "A Qwik client file uses server$",
    messages: ["<file>: server$ is Qwik Router's; call a handler through #server instead"],
    cause:
      "A file that goes to the browser calls `server$`, which belongs to Qwik Router and which Hamur does not provide.",
    fix: "Move the work into a handler under `server/` and call it through `#server`.",
  },
  HAMUR_E4705: {
    title: "The default export of a Qwik page, layout or error page is not a component$",
    messages: ["<file>: the default export of a Qwik <kind> must be a component$ (found: <found>)"],
    cause:
      "A page, layout or error page of a Qwik app default-exports something other than the result of `component$`.",
    fix: "Wrap the default export in `component$`.",
  },
  HAMUR_E4706: {
    title: "A Qwik app builds with a single or inline client bundle",
    messages: [
      '@hamur/adapter-qwik: build.clientBundle <value> cannot build a Qwik app: each segment is a chunk of its own, loaded on its first event. Set build.clientBundle to "split"',
    ],
    cause: '`build.clientBundle` is `"single"` or `"inline"`, which join the chunks that Qwik loads one by one.',
    fix: 'Set `build.clientBundle` to `"split"`.',
  },
  HAMUR_E4707: {
    title: "A Qwik hook of Hamur is used outside a Hamur app",
    messages: ["<name>() must be called inside a Hamur app"],
    cause:
      "A hook of `@hamur/adapter-qwik` (`useRoute`, `useData`, `useHead`, \u2026) runs in a `component$` that Hamur did not render, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4708: {
    title: "A Qwik Link to a named route is rendered where the app has no route table",
    messages: ['@hamur/adapter-qwik: the route "<name>" cannot be linked to where the app has no route table'],
    cause:
      "A `Link` with `{ name, params }` renders in an island or in a component rendered alone, which has no route table to turn the name into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4709: {
    title: "A Qwik useHead() receives a titleTemplate that is a function",
    messages: [
      "@hamur/adapter-qwik: useHead({ titleTemplate }) got a function, which the page cannot carry to the browser; use a string with %s",
    ],
    cause:
      "Qwik resumes the page in the browser from what the server wrote into it, and a function cannot be written there, so the browser would have no `titleTemplate`.",
    fix: 'Write `titleTemplate` as a string with `%s` where the page\'s title goes, such as `"%s \u00b7 Site"`.',
  },
  HAMUR_E4710: {
    title: "@hamur/adapter-qwik/manifest is imported outside a Hamur build",
    messages: [
      "@hamur/adapter-qwik/manifest is written by the adapter's build plugin; import it only from code that Hamur builds",
    ],
    cause:
      "The module stands in for the client build's map of Qwik symbols to chunks, which the adapter's build plugin writes; code that runs without that build, such as a script run with `bun`, gets the stand-in.",
    fix: "Import it only from code that `hamur build` or `hamur dev` builds.",
  },
  HAMUR_E4711: {
    title: "Qwik's Catch or Pending is used in a render that sends no script",
    messages: [
      "Qwik's Catch or Pending on the script-free page <path> needs its inline script, which the page does not send; use ErrorBoundary or Await of @hamur/adapter-qwik",
      "Qwik's Catch or Pending in a component rendered alone needs its inline script, which such output does not send; use ErrorBoundary or Await of @hamur/adapter-qwik",
    ],
    cause:
      "A page with `meta.scripts: false`, or a component rendered alone such as a mail template, sends no `<script>`, and Qwik's own `Catch` and `Pending` show what they caught or waited for only through an inline script.",
    fix: "Use `ErrorBoundary` or `Await` of `@hamur/adapter-qwik`, which render in place.",
  },
  HAMUR_E4712: {
    title: "A Qwik page's data holds a value Qwik cannot serialize",
    messages: [
      "@hamur/adapter-qwik: the data of <pathname> holds <kind> at <path>, which Qwik cannot serialize into the page; return plain objects, arrays, primitives, Date, URL, Map or Set from the loader",
    ],
    cause:
      "Qwik writes the page's data into the HTML to resume it in the browser, and the loader returned a class instance, a function or a symbol, which Qwik cannot write.",
    fix: "Return plain objects, arrays, primitives, `Date`, `URL`, `Map` or `Set` from the loader.",
  },
} as const satisfies Record<string, DiagnosticRow>
