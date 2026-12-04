import { spyOn } from "bun:test"

/** One call Bun made into a plugin callback. */
export interface Crossing {
  /** The index of the `Bun.build` call during `countCrossings`. */
  build: number
  hook: "onLoad" | "onResolve"
  plugin: string
  path: string
  namespace: string
}

function counted(plugin: Bun.BunPlugin, build: number, crossings: Crossing[]): Bun.BunPlugin {
  return {
    ...plugin,
    setup(builder) {
      const proxy: Bun.PluginBuilder = new Proxy(builder, {
        get(target, key) {
          if (key === "onLoad") {
            return (constraints: Bun.PluginConstraints, callback: Bun.OnLoadCallback) => {
              target.onLoad(constraints, (args) => {
                crossings.push({
                  build,
                  hook: "onLoad",
                  plugin: plugin.name,
                  path: args.path,
                  namespace: args.namespace || "file",
                })
                return callback(args)
              })
              return proxy
            }
          }
          if (key === "onResolve") {
            return (constraints: Bun.PluginConstraints, callback: Bun.OnResolveCallback) => {
              target.onResolve(constraints, (args) => {
                crossings.push({
                  build,
                  hook: "onResolve",
                  plugin: plugin.name,
                  path: args.path,
                  namespace: args.namespace || "file",
                })
                return callback(args)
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
  }
}

/**
 * Runs `fn` with `Bun.build` patched to wrap every plugin of each config at the outermost level, so a callback counts once per
 * call Bun makes, whatever Hamur wraps inside it; `Bun.build` is restored afterwards.
 */
export async function countCrossings<T>(fn: () => Promise<T>): Promise<{ result: T; crossings: Crossing[] }> {
  const crossings: Crossing[] = []
  const original = Bun.build.bind(Bun)
  let builds = 0
  const spy = spyOn(Bun, "build").mockImplementation(((config: Bun.BuildConfig) => {
    const build = builds++
    return original({ ...config, plugins: (config.plugins ?? []).map((plugin) => counted(plugin, build, crossings)) })
  }) as typeof Bun.build)
  try {
    return { result: await fn(), crossings }
  } finally {
    spy.mockRestore()
  }
}
