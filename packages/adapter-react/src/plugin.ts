import { realpathSync } from "node:fs"
import { join, posix, win32 } from "node:path"
import { dropDevOnly } from "hamur/adapter/build"
import { slashPath } from "hamur/kit"
import type { BunPlugin } from "bun"
import type { AdapterBuildContext, AdapterTransform } from "hamur/adapter"
import { locateJsx } from "./jsx-locator.ts"

const WINDOWS = /^[A-Za-z]:[\\/]/
const NODE_MODULES = /[\\/]node_modules[\\/]/

/** The module's path relative to `rootDir` when it is an app source (not under `node_modules` or the build dir). */
export function appModuleId(rootDir: string, buildDir: string): (path: string) => string | undefined {
  const at = WINDOWS.test(rootDir) ? win32 : posix
  let real = rootDir
  try {
    real = realpathSync(rootDir)
  } catch {}
  const roots = [...new Set([rootDir, real])]
  const build = slashPath(at.relative(rootDir, buildDir))
  const inBuild = (id: string) =>
    build !== "" && !build.startsWith("..") && (id === build || id.startsWith(`${build}/`))
  return (path) => {
    if (NODE_MODULES.test(path)) return undefined
    for (const root of roots) {
      const id = slashPath(at.relative(root, path))
      if (!id.startsWith("..") && !at.isAbsolute(id)) return inBuild(id) ? undefined : id
    }
    return undefined
  }
}

/** The source locator: in `hamur dev`, each app component's root host element gets `data-hamur-src`, on the server and in the client alike. */
export function reactLocatorPlugin(ctx: AdapterBuildContext): AdapterTransform {
  const appModule = appModuleId(ctx.rootDir, ctx.buildDir)
  return {
    name: `hamur-react-locator-${ctx.target}`,
    filter: { id: /\.[jt]sx$/ },
    transform(code, { id }) {
      const file = appModule(id)
      if (file === undefined) return undefined
      const located = locateJsx(code, file)
      return located === code ? undefined : located
    },
  }
}

/** A production build empties the children of every `<DevOnly>` imported from `@hamur/adapter-react`. */
export function reactPlugin(ctx: AdapterBuildContext): AdapterTransform {
  return {
    name: `hamur-react-${ctx.target}`,
    filter: { id: /\.[jt]sx$/ },
    transform(code, { id }) {
      if (NODE_MODULES.test(id)) return undefined
      const contents = dropDevOnly(code, "@hamur/adapter-react", "markup")
      return contents === code ? undefined : contents
    },
  }
}

/** `experimental.reactCompiler`: Bun's compiler over a build; the server build says `"ssr"` because the cloudflare one targets `browser`. */
export function reactCompilerPlugin(ctx: AdapterBuildContext): BunPlugin {
  return {
    name: `hamur-react-compiler-${ctx.target}`,
    setup(build) {
      build.config.reactCompiler = true
      if (ctx.target === "server") build.config.reactCompilerOutputMode = "ssr"
    },
  }
}

/** `experimental.reactCompiler` in the dev client bundle, which Bun's dev bundler builds with no compiler option: each file goes through its own `Bun.build` with every import left for the bundler. */
export function reactCompilerDevTransform(): AdapterTransform {
  return {
    name: "hamur-react-compiler-dev",
    filter: { id: /\.[jt]sx$/ },
    async transform(code, { id }) {
      if (NODE_MODULES.test(id)) return undefined
      const result = await Bun.build({
        entrypoints: [id],
        files: { [id]: code },
        target: "browser",
        format: "esm",
        external: ["*"],
        reactCompiler: true,
        reactCompilerOutputMode: "client",
        jsx: { runtime: "automatic", importSource: "react", development: true },
      })
      if (!result.success) throw new AggregateError(result.logs, `React Compiler failed on ${id}`)
      return await result.outputs[0]!.text()
    },
  }
}

const CLIENT_RUNTIME = join(import.meta.dir, "runtime/client.ts")
const HYDRATION_DEV = join(import.meta.dir, "runtime/hydration-dev.ts")

/** In `hamur dev` the client runtime imports `runtime/hydration-dev.ts` first, which feeds the hydration mismatch report; a build adds nothing. */
export function reactHydrationPlugin(): AdapterTransform {
  return {
    name: "hamur-react-hydration",
    filter: { id: new RegExp(`^${CLIENT_RUNTIME.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) },
    transform: (code) => `import ${JSON.stringify(HYDRATION_DEV)}; ${code}`,
  }
}
