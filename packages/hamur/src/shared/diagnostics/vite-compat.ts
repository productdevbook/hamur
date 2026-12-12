import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E6601: {
    title: "A Vite plugin uses an API that @hamur/vite-compat does not provide",
    messages: ['vite plugin "<plugin>": <what> is not available in @hamur/vite-compat'],
    cause: "A Vite plugin used an API that `@hamur/vite-compat` does not provide.",
    fix: "Use another plugin, or write the transform as a Hamur module.",
  },
  HAMUR_E6602: {
    title: "A Vite plugin emits an asset with no file extension",
    messages: ['vite plugin "<plugin>": this.emitFile name "<name>" needs an extension'],
    cause: "A Vite plugin called `this.emitFile` with a name that has no file extension.",
    fix: "Fix the plugin, or use another.",
  },
  HAMUR_E6603: {
    title: "A Vite plugin asks for the file name of an asset that was not emitted",
    messages: ['vite plugin "<plugin>": this.getFileName("<ref>") names no emitted file'],
    cause: "A Vite plugin called `this.getFileName` for a reference that was not emitted.",
    fix: "Fix the plugin, or use another.",
  },
  HAMUR_W6604: {
    title: "A Vite plugin's config() returns a key Hamur does not read",
    messages: ['vite plugin "<plugin>": config() returned <key>, which Hamur does not read'],
    cause: "A Vite plugin's `config()` returned a key that Hamur does not read. The key has no effect.",
    fix: "Nothing to change, or configure Hamur directly.",
  },
  HAMUR_W6605: {
    title: "A Vite plugin has a hook that @hamur/vite-compat does not run",
    messages: ['vite plugin "<plugin>": <hook> is not run by @hamur/vite-compat'],
    cause:
      "`@hamur/vite-compat` runs the hooks that map onto Hamur's build; a dev-server, output or chunk hook such as `configureServer` or `renderChunk` is never called.",
    fix: "Use another plugin if the hook matters.",
  },
  HAMUR_W6606: {
    title: "A Vite plugin resolves every import",
    messages: [
      'vite plugin "<plugin>" resolves every import, so each edit reloads the page. A resolveId hook filter avoids it',
    ],
    cause:
      "A Vite plugin's `resolveId` hook sees every import. On a hot update Bun's dev bundler then runs the imports of an edited module again, a second copy of the UI library among them, so `hamur dev` reloads the page instead.",
    fix: "Add a filter to the `resolveId` hook.",
  },
} as const satisfies Record<string, DiagnosticRow>
