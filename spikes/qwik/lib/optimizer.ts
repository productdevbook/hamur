import type { BunPlugin } from "bun"
import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import { dirname, join, relative, resolve } from "node:path"
import { createOptimizer, type Diagnostic, type TransformModulesOptions } from "@qwik.dev/core/optimizer"

export const ROOT = join(import.meta.dir, "..")
export const ENABLED_EXPERIMENTS = new Set(["catchBoundary", "pendingBoundary"])
export const REGISTER_MODULE = join(ROOT, "dev/register.ts")

export const optimizer = await createOptimizer()

const CORE_DIST = /[/\\]@qwik\.dev[/\\]core[/\\]dist[/\\][^/\\]+\.mjs$/
const QWIK_LIBRARY = /[/\\]node_modules[/\\].+\.qwik\.mjs$/
const APP_FILE = /\.(?:tsx|jsx|ts|mts|js|mjs)$/
const SEGMENT = /\.(?:tsx|jsx|ts|mts|js|mjs|mdx)_\w+\.js$/
const NOOP_QRL = /_noopQrl(?:DEV)?\("(\w+)"/g
const DEV_QRL = /\bconst (\w+) = \/\*#__PURE__\*\/ _noopQrlDEV\("(\w+)"/g
const SET_SYMBOL = /^(\w+)\.s\((\w+)\);$/gm

export interface Segment {
  code: string
  symbol: string
  origin: string
  ctxName: string
}

export interface StepRecord {
  replaced: Map<string, number>
  optimized: Set<string>
  segments: Map<string, Segment>
  noopSymbols: Map<string, string>
  registered: Map<string, string>
  selfImports: Set<string>
}

export const newRecord = (): StepRecord => ({
  replaced: new Map(),
  optimized: new Set(),
  segments: new Map(),
  noopSymbols: new Map(),
  registered: new Map(),
  selfImports: new Set(),
})

export interface StepOptions {
  target: "client" | "server"
  dev: boolean
  record: StepRecord
  manifestSource?: () => string
}

const formatDiagnostic = (d: Diagnostic) => {
  const where = d.highlights?.[0] ? `${d.file}(${d.highlights[0].startLine},${d.highlights[0].startCol})` : d.file
  const kind = d.category === "warning" ? "warning" : "error"
  return d.code ? `${where}: ${kind} ${d.code}: ${d.message}` : `${where}: ${kind}: ${d.message}`
}

/** The symbols a dev `hoist` module sets on its `_noopQrlDEV`s, keyed by the name its QRL carries. */
function hoistedSymbols(code: string): Map<string, string> {
  const qrlSymbol = new Map<string, string>()
  for (const [, variable, symbol] of code.matchAll(DEV_QRL)) qrlSymbol.set(variable!, symbol!)
  const symbols = new Map<string, string>()
  for (const [, variable, local] of code.matchAll(SET_SYMBOL)) {
    const symbol = qrlSymbol.get(variable!)
    if (symbol) symbols.set(symbol, local!)
  }
  return symbols
}

const SELF_IMPORT = /\bimport \{([^}]*)\} from "@qwik\.dev\/core";/g

/**
 * The core's own `hoist` output imports the optimizer's helpers from `@qwik.dev/core`, itself, and calls them at the top level.
 * Bun's dev bundler hands a module that imports itself a null namespace while it evaluates, so each such import becomes a
 * function that calls the core's own binding when called, which is when a live binding would be read.
 */
function withoutSelfImport(code: string, input: string, record: StepRecord): string {
  const exportClause = /\bexport \{([^}]*)\};/.exec(code)?.[1] ?? ""
  const localOf = new Map<string, string>()
  for (const entry of exportClause.split(",")) {
    const [local, exported = local] = entry.trim().split(/\s+as\s+/)
    if (local) localOf.set(exported!.trim(), local.trim())
  }
  const wrappers: string[] = []
  const rest = code.replace(SELF_IMPORT, (_, names: string) => {
    for (const entry of names
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)) {
      const [imported, alias = imported] = entry.split(/\s+as\s+/).map((part) => part.trim())
      const local = localOf.get(imported!)
      if (!local) throw new Error(`${input}: the core imports ${imported} from itself and does not export it`)
      record.selfImports.add(`${imported} -> ${local}`)
      wrappers.push(`var ${alias} = (...args) => ${local}(...args);`)
    }
    return ""
  })
  return wrappers.length ? `${wrappers.join("\n")}\n${rest}` : rest
}

export function qwikPlugin({ target, dev, record, manifestSource }: StepOptions): BunPlugin {
  const isServer = target === "server"
  const hoist = isServer || dev
  const strip: Partial<TransformModulesOptions> = isServer
    ? {
        entryStrategy: { type: "hoist" },
        stripCtxName: ["useClient", "useBrowser", "useVisibleTask", "client", "browser", "event$"],
        stripEventHandlers: true,
        regCtxName: ["server"],
      }
    : { entryStrategy: { type: hoist ? "hoist" : "segment" }, stripCtxName: ["useServer", "server"] }

  return {
    name: "hamur-qwik",
    setup(build) {
      build.onResolve({ filter: /^@qwik\.dev\/core\/build$/ }, () => ({ path: "build", namespace: "hamur-qwik" }))
      build.onResolve({ filter: /^@hamur\/adapter-qwik\/manifest$/ }, () => ({
        path: "manifest",
        namespace: "hamur-qwik",
      }))
      build.onResolve({ filter: /^@hamur\/adapter-qwik\/dev$/ }, () => ({ path: REGISTER_MODULE, namespace: "file" }))
      build.onLoad({ filter: /.*/, namespace: "hamur-qwik" }, ({ path }) => ({
        loader: "js",
        contents:
          path === "build"
            ? `export const isServer = ${isServer}, isBrowser = ${!isServer}, isDev = ${dev}`
            : (manifestSource?.() ?? "export const manifest = null"),
      }))

      if (!hoist) {
        build.onResolve({ filter: SEGMENT }, ({ path, importer }) => {
          if (!importer) return undefined
          const absolute = resolve(dirname(importer), path)
          return record.segments.has(absolute) ? { path: absolute, namespace: "file" } : undefined
        })
        build.onLoad({ filter: SEGMENT, namespace: "file" }, ({ path }) => {
          const segment = record.segments.get(path)
          return segment ? { contents: segment.code, loader: "js" } : undefined
        })
      }

      build.onLoad({ filter: APP_FILE, namespace: "file" }, async ({ path }) => {
        if (SEGMENT.test(path) || path.endsWith(".d.ts")) return undefined
        const inApp = path.startsWith(join(ROOT, "app") + "/")
        const coreDist = CORE_DIST.test(path)
        const library = QWIK_LIBRARY.test(path)
        if (!inApp && !coreDist && !library) return undefined

        let count = 0
        const code = (await readFile(path, "utf8")).replace(/__EXPERIMENTAL__\.(\w+)/g, (_, name: string) => {
          count++
          return ENABLED_EXPERIMENTS.has(name) ? "true" : "false"
        })
        if (count) record.replaced.set(relative(ROOT, path), count)
        if (!inApp && !library) return { contents: code, loader: "js" }
        if (inApp && !/\.(?:tsx|jsx)$/.test(path) && !/\$[(<]/.test(code))
          return { contents: code, loader: /\.m?ts$/.test(path) ? "ts" : "js" }

        const input = relative(ROOT, path).replaceAll("\\", "/")
        const output = await optimizer.transformModules({
          input: [{ path: input, code }],
          srcDir: ROOT,
          rootDir: ROOT,
          transpileTs: true,
          transpileJsx: true,
          explicitExtensions: true,
          preserveFilenames: true,
          minify: "simplify",
          sourceMaps: false,
          mode: dev ? "dev" : "prod",
          isServer,
          ...strip,
        })
        const errors = output.diagnostics.filter((d) => d.category !== "warning")
        for (const warning of output.diagnostics.filter((d) => d.category === "warning"))
          console.warn(formatDiagnostic(warning))
        if (errors.length) throw new Error(errors.map(formatDiagnostic).join("\n"))
        record.optimized.add(input)

        const parent = output.modules.find((module) => module.segment === null)
        if (!parent) throw new Error(`${input}: the optimizer emitted no parent module`)
        for (const module of output.modules) {
          if (!module.segment) continue
          if (hoist) throw new Error(`${input}: the ${target} step (hoist) emitted a segment module ${module.path}`)
          record.segments.set(join(ROOT, module.path), {
            code: module.code,
            symbol: module.segment.name,
            origin: input,
            ctxName: module.segment.ctxName,
          })
        }
        for (const [, symbol] of parent.code.matchAll(NOOP_QRL)) record.noopSymbols.set(symbol!, input)
        if (!(dev && !isServer)) return { contents: parent.code, loader: "js" }

        const parentCode = coreDist ? withoutSelfImport(parent.code, input, record) : parent.code
        const symbols = hoistedSymbols(parentCode)
        for (const symbol of symbols.keys()) record.registered.set(symbol, input)
        if (!symbols.size) return { contents: parentCode, loader: "js" }
        const entries = [...symbols].map(([symbol, local]) => `${JSON.stringify(symbol)}: ${local}`).join(", ")
        return {
          contents: `${parentCode}\nimport { registerSymbols as ɵhamurQwikRegister } from "@hamur/adapter-qwik/dev";\nɵhamurQwikRegister({ ${entries} });\n`,
          loader: "js",
        }
      })
    },
  }
}

export const manifestHashOf = (mapping: Record<string, string>) =>
  createHash("sha256")
    .update(JSON.stringify(Object.entries(mapping).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))))
    .digest("hex")
    .slice(0, 8)

export async function versionsRead(): Promise<string> {
  const read = async (name: string) =>
    JSON.parse(await readFile(join(ROOT, `node_modules/${name}/package.json`), "utf8")).version as string
  return `Bun ${Bun.version} (${process.platform}-${process.arch}), @qwik.dev/core ${await read("@qwik.dev/core")}, @qwik.dev/optimizer ${await read("@qwik.dev/optimizer")}, optimizer env ${optimizer.sys.env}`
}
