import type { BunPlugin, OnLoadCallback, OnLoadResult, PluginBuilder, PluginConstraints } from "bun"

export interface SourceCss {
  /** The plugin, with every CSS module its `onLoad` returns importing the stamp file first. */
  wrap(plugin: BunPlugin): BunPlugin
  /** Rewrites the stamp file when a changed file is not one of those CSS modules. */
  changed(files: string[]): Promise<void>
}

const CHARSET = /^@charset\s+("[^"]*"|'[^']*')\s*;/

/** Bun's dev bundler re-runs a CSS module's `onLoad` only when it or a file it imports changes, not when a source a plugin scans for its CSS (Tailwind) does. */
export async function createSourceCss(stamp: string): Promise<SourceCss> {
  let count = 0
  const write = () => Bun.write(stamp, `/* ${count++} */\n`)
  await write()
  const modules = new Set<string>()
  const isCss = (path: string, loader: string | undefined) =>
    (loader ?? (path.endsWith(".css") ? "css" : undefined)) === "css"
  return {
    wrap: (plugin) => ({
      ...plugin,
      setup(build) {
        const proxy: PluginBuilder = new Proxy(build, {
          get(target, key) {
            if (key === "onLoad") {
              return (options: PluginConstraints, callback: OnLoadCallback) => {
                target.onLoad(options, async (args) => {
                  const result = (await callback(args)) as OnLoadResult
                  if (!result || !("contents" in result) || args.path === stamp || !isCss(args.path, result.loader))
                    return result
                  modules.add(args.path)
                  const css =
                    typeof result.contents === "string" ? result.contents : new TextDecoder().decode(result.contents)
                  const charset = CHARSET.exec(css)?.[0] ?? ""
                  return {
                    ...result,
                    contents: `${charset}@import ${JSON.stringify(stamp)};\n${css.slice(charset.length)}`,
                  }
                })
                return proxy
              }
            }
            const value = Reflect.get(target, key)
            return typeof value === "function" ? value.bind(target) : value
          },
        })
        return plugin.setup(proxy)
      },
    }),
    async changed(files) {
      if (modules.size && files.some((file) => !modules.has(file))) await write()
    },
  }
}
