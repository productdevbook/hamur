import type { BunPlugin, PluginBuilder } from "bun"
import { appGlobal } from "../shared/app-id.ts"

export const DEV_PLUGINS_KEY = appGlobal("DevPlugins")

/** The `<script src>` of the dev shell. */
export const SHELL_ENTRY = "./virtual/client-entry.ts"

const NOT_SHELL_ENTRY = `^(?!${SHELL_ENTRY.replaceAll(".", "\\.")}$)`

/**
 * `filter` without the shell's entry: Bun 1.4.5's dev bundler never finds a page's script once an `onResolve` filter matched it,
 * whatever the callback returns (oven-sh/bun#19951).
 */
export function withoutShellEntry(filter: RegExp): RegExp {
  return new RegExp(`${NOT_SHELL_ENTRY}(?=[^]*?(?:${filter.source}))`, filter.flags)
}

function guarded(build: PluginBuilder): PluginBuilder {
  const proxy: PluginBuilder = new Proxy(build, {
    get(target, key) {
      if (key === "onResolve")
        return (...[constraints, callback]: Parameters<PluginBuilder["onResolve"]>) => {
          target.onResolve({ ...constraints, filter: withoutShellEntry(constraints.filter) }, callback)
          return proxy
        }
      const value = Reflect.get(target, key)
      return typeof value === "function" ? value.bind(target) : value
    },
  })
  return proxy
}

const bridge: BunPlugin = {
  name: "hamur-dev-bridge",
  async setup(build) {
    const plugins = ((globalThis as Record<string, unknown>)[DEV_PLUGINS_KEY] ?? []) as BunPlugin[]
    const builder = guarded(build)
    for (const plugin of plugins) await plugin.setup(builder)
  },
}

export default bridge
