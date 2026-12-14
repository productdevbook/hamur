import { join } from "node:path"
import { compileSvelte } from "../../../../adapter-svelte/src/plugin.ts"

const adapter = join(import.meta.dir, "../../../../adapter-svelte")

/** Compiles the test components, and points their `svelte` imports at the adapter's install, which is where the repo has it. */
export function registerSvelte(mode: "server" | "client"): void {
  Bun.plugin({
    name: `hamur-i18n-svelte-${mode}`,
    setup(build) {
      build.onLoad({ filter: /packages[\\/]i18n[\\/]src[\\/]adapters[\\/]test[\\/].*\.svelte$/ }, async ({ path }) => ({
        contents: compileSvelte(path, await Bun.file(path).text(), mode).code.replace(
          /(from|import) ['"](svelte(?:\/[^'"]*)?)['"]/g,
          (_, keyword: string, specifier: string) => `${keyword} "${Bun.resolveSync(specifier, adapter)}"`,
        ),
        loader: "js",
      }))
    },
  })
}
