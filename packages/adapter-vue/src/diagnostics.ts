import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E4101: {
    title: "A Vue <style> block has a lang the adapter does not support",
    message: '<style lang="{lang}"> is not supported ({supported})',
    cause: "A `<style>` block of a Vue component has a `lang` that the adapter does not compile.",
    fix: "Use one of `css`, `postcss`, `scss`, `sass`, `less`, `styl` or `stylus`.",
  },
  HAMUR_E4102: {
    title: "A Vue <style> block needs the @hamur/css module",
    message:
      '<style lang="{lang}"> needs the @hamur/css module: install @hamur/css and {preprocessed} and add css() to use in hamur.config.ts',
    cause: 'A Vue `<style lang="…">` needs a preprocessor, and `css()` is not in `use`.',
    fix: "Install `@hamur/css` and the preprocessor the message names, and add `css()` to `use`.",
  },
  HAMUR_E4103: {
    title: "A Vue <style src> file is not found",
    message: '<style src="{style}"> was not found (looked for {file})',
    cause:
      'A `<style src="…">` of a Vue component names a file that does not exist. The message names the path it looked for.',
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E4104: {
    title: "A Vue hook or component of Hamur is used outside a Hamur app",
    message: "{name} must be used inside a Hamur app",
    cause:
      "A composable (`useRoute`, `useData`, `useHead`, \u2026) of `@hamur/adapter-vue`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Vue tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4105: {
    title: "A Vue Link to a named route is rendered in an island",
    message: 'Link to the route "{name}" cannot render in an island; give it a path',
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
  HAMUR_E4106: {
    title: "useCookie of the Vue adapter runs outside a component on the server",
    message:
      'useCookie("{name}") of @hamur/adapter-vue needs a component on the server; in a route middleware use useCookie("{name}", {{ app: ctx.app }}).get() of hamur/app',
    cause:
      "`useCookie` of `@hamur/adapter-vue` finds the request it reads through the component that calls it. A route middleware, a plugin or a function called after an `await` has no component, and a server answers many requests at once, so the cookies could be another visitor's.",
    fix: 'In a route middleware import `useCookie` from `hamur/app` and give it the app of the third argument: `useCookie("session", { app: ctx.app })`. It has `get()` and `set(value)` in place of `.value`.',
  },
} as const satisfies Record<string, DiagnosticRow>
