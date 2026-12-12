import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E4101: {
    title: "A Vue <style> block has a lang the adapter does not support",
    messages: ['<style lang="<lang>"> is not supported (<SUPPORTED_LANGS>)'],
    cause: "A `<style>` block of a Vue component has a `lang` that the adapter does not compile.",
    fix: "Use one of `css`, `postcss`, `scss`, `sass`, `less`, `styl` or `stylus`.",
  },
  HAMUR_E4102: {
    title: "A Vue <style> block needs the @hamur/css module",
    messages: [
      '<style lang="<lang>"> needs the @hamur/css module: install @hamur/css and <PREPROCESSED> and add "@hamur/css" to modules',
    ],
    cause: 'A Vue `<style lang="…">` needs a preprocessor, and `@hamur/css` is not in `modules`.',
    fix: 'Install `@hamur/css` and the preprocessor the message names, and add `"@hamur/css"` to `modules`.',
  },
  HAMUR_E4103: {
    title: "A Vue <style src> file is not found",
    messages: ['<style src="<style>"> was not found (looked for <file>)'],
    cause:
      'A `<style src="…">` of a Vue component names a file that does not exist. The message names the path it looked for.',
    fix: "Fix the path, or create the file.",
  },
  HAMUR_E4104: {
    title: "A Vue hook or component of Hamur is used outside a Hamur app",
    messages: [
      "<name>() must be called inside a Hamur app",
      "Island must be rendered inside a Hamur app",
      "ServerIsland must be rendered inside a Hamur app",
      'Link to the route "<name>" must be rendered inside a Hamur app',
    ],
    cause:
      "A composable (`useRoute`, `useData`, `useHead`, \u2026) of `@hamur/adapter-vue`, an `Island`, a `ServerIsland` or a `Link` to a named route runs in a Vue tree that Hamur did not render, such as a root the app creates itself or a component rendered alone, so the app's context is not there.",
    fix: "Call it in a page, layout or component that Hamur renders; in a test, render the component with `renderComponent` of `hamur/test`.",
  },
  HAMUR_E4105: {
    title: "A Vue Link to a named route is rendered in an island",
    messages: ['Link to the route "<name>" cannot render in an island; give it a path'],
    cause:
      "An island renders apart from the app's route table, so a `Link` inside it cannot turn `{ name, params }` into a path.",
    fix: 'Give the `Link` a path, such as `to="/posts/1"`.',
  },
} as const satisfies Record<string, DiagnosticRow>
