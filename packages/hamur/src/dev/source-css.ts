import type { BunPlugin, OnLoadArgs, OnLoadCallback, OnLoadResult, PluginBuilder, PluginConstraints } from "bun"

export interface SourceCss {
  /** The plugin, with every CSS module its `onLoad` returns importing the stamp file first. */
  wrap(plugin: BunPlugin): BunPlugin
  /**
   * Rewrites the stamp file when a changed file gives one of those CSS modules other CSS; returns the files written. Each
   * write bundles the client again, which makes a page that is opening load twice.
   */
  changed(files: string[]): Promise<string[]>
}

const CHARSET = /^@charset\s+("[^"]*"|'[^']*')\s*;/

/** Bun's dev bundler re-runs a CSS module's `onLoad` only when it or a file it imports changes, not when a source a plugin scans for its CSS (Tailwind) does. */
export async function createSourceCss(stamp: string): Promise<SourceCss> {
  let count = 0
  const write = () => Bun.write(stamp, `/* ${count++} */\n`)
  await write()
  const modules = new Map<string, { args: OnLoadArgs; callback: OnLoadCallback; css: string }>()
  const cssOf = ({ contents }: { contents: unknown }) =>
    typeof contents === "string" ? contents : new TextDecoder().decode(contents as Uint8Array)

  /** A plugin that waits for the other modules of its build (`defer`) cannot run outside it, so its CSS counts as changed. */
  async function differs(module: { args: OnLoadArgs; callback: OnLoadCallback; css: string }): Promise<boolean> {
    try {
      const defer = () => Promise.reject(new Error("no build"))
      const result = (await module.callback({ ...module.args, defer })) as OnLoadResult
      return !result || !("contents" in result) || cssOf(result) !== module.css
    } catch {
      return true
    }
  }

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
                  const css = cssOf(result)
                  modules.set(args.path, { args, callback, css })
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
      if (!modules.size || files.every((file) => modules.has(file))) return []
      if (!(await Promise.all([...modules.values()].map(differs))).includes(true)) return []
      await write()
      return [stamp]
    },
  }
}
