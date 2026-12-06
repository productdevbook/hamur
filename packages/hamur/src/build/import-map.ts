import type { HamurContext } from "./context.ts"

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** An `app.importMap` key is a module Hamur never sees, so every bundler leaves its `import()` as written. */
export function importMapExternals(hamur: HamurContext): Bun.BunPlugin[] {
  const keys = new Set(Object.keys(hamur.options.app.importMap))
  if (!keys.size) return []
  const filter = new RegExp(`^(?:${[...keys].map(escape).join("|")})$`)
  return [
    {
      name: "hamur-import-map-externals",
      setup(build) {
        build.onResolve({ filter }, ({ path }) => (keys.has(path) ? { path, external: true } : undefined))
      },
    },
  ]
}
