import { addDevtoolsTab, createResolver, defineModule } from "hamur/kit"
import { setupBundle, type BundleState } from "./build/bundle.ts"
import { setupProxy } from "./build/proxy.ts"
import { setupRuntime } from "./build/runtime.ts"
import { resolveOptions } from "./options.ts"
import type { ScriptsOptions } from "./types.ts"

const SCRIPTS_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z" fill="currentColor" fill-opacity="0.16" stroke="none"></path><path d="M8 6.5 2.5 12 8 17.5M16 6.5l5.5 5.5-5.5 5.5"></path></svg>'

export default defineModule<ScriptsOptions>({
  meta: { name: "scripts", configKey: "scripts", hooks: ["scripts:registry"] },
  setup(input, hamur) {
    const options = resolveOptions(input)
    const bundled: BundleState = { table: {}, sources: {} }
    const entries = setupRuntime(options, hamur, bundled)
    setupBundle(options, hamur, entries, bundled, setupProxy(options, hamur, entries))
    addDevtoolsTab({
      name: "scripts",
      title: "Scripts",
      icon: SCRIPTS_ICON,
      view: { type: "module", entry: createResolver(import.meta.url).resolve("./devtools.ts") },
    })
  },
})
