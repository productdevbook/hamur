import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import type { HamurContext, ServerPlugins } from "hamur/kit"

export interface OverviewAnswer {
  versions: { hamur: string | null; adapter: string | null; library: string | null; bun: string }
  counts: { pages: number; serverRoutes: number; modules: number; appPlugins: number; serverPlugins: number | null }
}

const LIBRARIES: Record<string, string | undefined> = { html: undefined, solid: "solid-js" }

/** The `version` of the package `name`, found by resolving `specifier` from `from` and walking up to the `package.json` that carries that name. */
export function packageVersion(specifier: string, name: string, from: string): string | null {
  let dir: string
  try {
    dir = dirname(Bun.resolveSync(specifier, from))
  } catch {
    return null
  }
  for (;;) {
    const file = join(dir, "package.json")
    if (existsSync(file)) {
      const pkg = JSON.parse(readFileSync(file, "utf8")) as { name?: string; version?: string }
      if (pkg.name === name) return pkg.version ?? null
    }
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

const pageCount = (routes: ReadonlyArray<{ pathless?: true; children?: readonly unknown[] }>): number =>
  routes.reduce((sum, route) => sum + (route.pathless ? 0 : 1) + pageCount((route.children ?? []) as typeof routes), 0)

/** `api/overview`: what the build already knows, counted without a scan; `serverPlugins` comes from `useServerPlugins()`. */
export function overviewAnswer(
  hamur: Pick<HamurContext, "options" | "routes" | "serverRoutes" | "plugins">,
  serverPlugins: ServerPlugins,
): OverviewAnswer {
  const { rootDir, framework } = hamur.options
  const library = LIBRARIES[framework] ?? (framework in LIBRARIES ? undefined : framework)
  return {
    versions: {
      hamur: packageVersion("hamur/kit", "hamur", rootDir),
      adapter: packageVersion(`@hamur/adapter-${framework}`, `@hamur/adapter-${framework}`, rootDir),
      library: library ? packageVersion(library, library, rootDir) : null,
      bun: Bun.version,
    },
    counts: {
      pages: pageCount(hamur.routes),
      serverRoutes: hamur.serverRoutes.length,
      modules: hamur.options.modules.length,
      appPlugins: hamur.plugins.length,
      serverPlugins: serverPlugins.count ?? null,
    },
  }
}
