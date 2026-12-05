import { join, relative } from "node:path"
import type { AdapterBuildContext, AdapterTransform } from "hamur/adapter"
import { dropDevOnly } from "hamur/adapter/build"

const HMR_RUNTIME = join(import.meta.dir, "runtime/hmr.ts")
const CLIENT_RUNTIME = join(import.meta.dir, "runtime/client.ts")
const HYDRATION_DEV = join(import.meta.dir, "runtime/hydration-dev.ts")
const ROUTE_MODULE = /(^|\/)((pages|layouts)\/|app\.[jt]s$)/
const DEFAULT_FUNCTION = /^export default function\s+([A-Za-z_$][\w$]*)/m
const DEFAULT_ANY = /^export default /m

/**
 * Wraps a route module's default export in a stable function and self-accepts, so a re-evaluated module
 * swaps the implementation behind it and renders the tree again. A module without a default export is left alone.
 */
export function hotTransform(source: string, id: string): string {
  if (!DEFAULT_ANY.test(source)) return source
  const named = source.match(DEFAULT_FUNCTION)?.[1]
  const body = named
    ? source.replace(DEFAULT_FUNCTION, `function ${named}`)
    : source.replace(DEFAULT_ANY, "const __hamurImpl = ")
  return [
    body,
    // The import follows the body so the module's lines keep their numbers in client error reports.
    `import { hot as __hamurHot, rerender as __hamurRerender } from ${JSON.stringify(HMR_RUNTIME)};`,
    `const __hamurDefault = __hamurHot(${JSON.stringify(id)}, ${named ?? "__hamurImpl"});`,
    `export default __hamurDefault;`,
    // Bun calls this before it runs the other modules of the same update, which the page may import.
    `if (import.meta.hot) import.meta.hot.accept(() => void setTimeout(__hamurRerender));`,
  ].join("\n")
}

export function htmlPlugin(ctx: AdapterBuildContext): AdapterTransform {
  const build = relative(ctx.rootDir, ctx.buildDir)
  return {
    name: `hamur-html-${ctx.target}`,
    filter: { id: /\.[jt]s$/ },
    transform(code, { id: path }) {
      const id = relative(ctx.rootDir, path)
      if (
        path.includes("/node_modules/") ||
        !ROUTE_MODULE.test(id) ||
        (build !== "" && !build.startsWith("..") && id.startsWith(`${build}/`))
      )
        return undefined
      return hotTransform(code, id)
    },
  }
}

/** A production build turns the children of every `DevOnly(fn, …)` imported from `@hamur/adapter-html` into `undefined`. */
export function htmlProductionPlugin(ctx: AdapterBuildContext): AdapterTransform {
  return {
    name: `hamur-html-production-${ctx.target}`,
    filter: { id: /\.[jt]s$/ },
    transform(code, { id }) {
      if (id.includes("/node_modules/")) return undefined
      const contents = dropDevOnly(code, "@hamur/adapter-html", "call")
      return contents === code ? undefined : contents
    },
  }
}

/** In `hamur dev` the client runtime imports `runtime/hydration-dev.ts` first, which feeds the hydration mismatch report; a build adds nothing. */
export function htmlHydrationPlugin(): AdapterTransform {
  return {
    name: "hamur-html-hydration",
    filter: { id: new RegExp(`^${CLIENT_RUNTIME.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) },
    transform: (code) => `import ${JSON.stringify(HYDRATION_DEV)}; ${code}`,
  }
}
