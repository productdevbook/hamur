import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import type { BunPlugin } from "bun"
import ui from "@nuxt/ui/vite"

interface UiPlugin {
  name: string
  config?: (config: { root: string }) => Promise<{ resolve: { alias: Record<string, string> } }>
  configResolved?: (config: { root: string; command: string }) => void
  resolveId?: (id: string, importer?: string) => string | undefined
  load?: (id: string) => string | Promise<string>
}

const here = (name: string) => fileURLToPath(new URL(name, import.meta.url))

/** Resolves what Nuxt UI imports from Nuxt (`#imports`, `#build/*`, `vue-router`) with the files Nuxt UI writes for a Vue app and the two files beside this one. */
export async function nuxtUi(options: Parameters<typeof ui>[0]): Promise<BunPlugin> {
  const root = here("../..")
  const plugins = [ui({ autoImport: false, components: false, ...options })].flat(3) as unknown as UiPlugin[]
  const plugin = (name: string) => plugins.find((plugin) => plugin.name === name)!

  const { resolve } = await plugin("nuxt:ui:templates").config!({ root })
  const files: Record<string, string> = {
    ...resolve.alias,
    "#imports": here("./imports.ts"),
    "vue-router": here("./vue-router.ts"),
  }

  const dir = join(root, "node_modules/.nuxt-ui")
  await mkdir(dir, { recursive: true })
  plugin("nuxt:ui:icons").configResolved!({ root, command: "build" })
  for (const [id, name, file] of [
    ["#build/app.config", "nuxt:ui:app-config", "app.config.js"],
    ["virtual:nuxt-ui-icons", "nuxt:ui:icons", "icons.js"],
  ] as const) {
    files[id] = join(dir, file)
    await Bun.write(files[id], await plugin(name).load!(plugin(name).resolveId!(id)!))
  }

  const components = plugin("nuxt:ui:components")
  return {
    name: "nuxt-ui",
    setup(build) {
      build.onResolve({ filter: /^(?:#imports|#build\/.*|virtual:nuxt-ui-icons|vue-router)$/ }, ({ path }) => {
        const file = files[path] ?? files[`${path}.ts`]
        return file ? { path: file } : undefined
      })
      build.onResolve({ filter: /^(?:@nuxt\/ui\/|\.{1,2}\/).*\.vue$/ }, ({ path, importer }) => {
        const file = components.resolveId!(path, importer)
        return file ? { path: file } : undefined
      })
    },
  }
}
