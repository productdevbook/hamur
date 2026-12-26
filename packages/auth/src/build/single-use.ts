import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { DiagnosticError, addTemplate, hasStorageMount, type HamurContext } from "hamur/kit"
import { inProcessDriver, singleUseProblem, type SingleUseMount, type SingleUseName } from "../single-use.ts"
import { usedHandlers } from "./webauthn.ts"

const SERVER = "@hamur/auth/server"
const SOURCE = /\.(?:[cm]?[jt]s|[jt]sx)$/
const IGNORED_FILE = /\.(test|spec)\.[^/]+$|\.d\.[cm]?ts$/
// Matched against the transpiler's printed output: one canonical form, comments gone, type-only imports dropped.
const NAMED_IMPORT = /^import\s+(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*"@hamur\/auth\/server"/gm
const NAMESPACE_IMPORT = /^import\s+(?:[\w$]+\s*,\s*)?\*\s*as\s+([\w$]+)\s+from\s*"@hamur\/auth\/server"/gm

/** The app source files under `dir`, without tests, declaration files, `node_modules` and dot folders. */
export function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry): string[] => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === "node_modules" || entry.name.startsWith(".") ? [] : sourceFiles(path)
    return SOURCE.test(entry.name) && !IGNORED_FILE.test(entry.name) ? [path] : []
  })
}

const TRANSPILERS = {
  ts: new Bun.Transpiler({ loader: "ts" }),
  tsx: new Bun.Transpiler({ loader: "tsx" }),
  jsx: new Bun.Transpiler({ loader: "jsx" }),
}

/** The server names whose import the build looks for, after the passkey handlers it finds by their handler files. */
const IMPORTED = ["consumeAuthToken", "verifyTotp"] as const satisfies readonly SingleUseName[]

/** `text` imports `name` from `@hamur/auth/server` as a value: by name, or through a namespace it reads it from; comments and strings do not count. `kind` is the file's loader. */
export function importsAuthName(name: string, text: string, kind: keyof typeof TRANSPILERS = "ts"): boolean {
  const transpiler = TRANSPILERS[kind]
  let source: string
  try {
    if (!transpiler.scanImports(text).some((entry) => entry.kind === "import-statement" && entry.path === SERVER))
      return false
    source = transpiler.transformSync(text)
  } catch {
    return false
  }
  const named = new RegExp(`^${name}\\b`)
  for (const [, names] of source.matchAll(NAMED_IMPORT)) {
    if (names!.split(",").some((part) => named.test(part.trim()))) return true
  }
  for (const [, space] of source.matchAll(NAMESPACE_IMPORT)) {
    if (new RegExp(`\\b${space!.replace(/\$/g, "\\$")}\\s*\\.\\s*${name}\\b`).test(source)) return true
  }
  return false
}

const loaderOf = (file: string): keyof typeof TRANSPILERS =>
  file.endsWith("x") ? (file.endsWith("tsx") ? "tsx" : "jsx") : "ts"

/** `name` is imported from `@hamur/auth/server` in a server file of the app or of a layer. */
export function serverImports(hamur: HamurContext): (name: string) => boolean {
  const dirs = [hamur.options.serverDir, ...hamur.options.layers.map((layer) => layer.serverDir)]
  const files = dirs.flatMap((dir) =>
    sourceFiles(dir).map((file) => ({ text: readFileSync(file, "utf8"), kind: loaderOf(file) })),
  )
  return (name) => files.some((file) => importsAuthName(name, file.text, file.kind))
}

/** The single-use names the app uses: the passkey handlers, then `consumeAuthToken` and `verifyTotp` imported in a server file. */
function usedNames(hamur: HamurContext): SingleUseName[] {
  return [...usedHandlers(hamur), ...IMPORTED.filter(serverImports(hamur))]
}

/** The build's `session` mount: `storage.session`, else the preset's default; `null` for a driver that is not built in, which the first call checks by the name it gives itself. */
function sessionMount(hamur: HamurContext): SingleUseMount | null {
  const configured = hamur.options.storage.session
  if (configured) {
    if (typeof configured.builtIn !== "string") return null
    const options = (configured.options ?? {}) as { encrypt?: unknown; max?: unknown; maxBytes?: unknown }
    return {
      driver: configured.builtIn,
      encrypt: options.encrypt !== undefined,
      evicts: configured.builtIn === "memory" && (options.max !== undefined || options.maxBytes !== undefined),
    }
  }
  if (!hasStorageMount("session")) return undefined
  return {
    driver: hamur.options.preset === "cloudflare" && !hamur.options.dev ? "cloudflare-kv" : "fs",
    encrypt: false,
  }
}

/** The build check of the `session` mount for the single-use challenges and tokens of the app and of the modules (`auth:singleUse`), and what the first call and the start read. */
export function setupSingleUse(hamur: HamurContext): void {
  let inProcess: string | undefined
  addTemplate({
    filename: "auth/single-use",
    getContents: (ctx) =>
      `export const singleUse = ${JSON.stringify({ preset: ctx.options.preset, ...(inProcess === undefined ? {} : { inProcess }) })};\n`,
  })
  hamur.hooks.hook("build:before", async () => {
    inProcess = undefined
    const uses: string[] = usedNames(hamur)
    await hamur.hooks.callHook("auth:singleUse", uses)
    const [name] = uses
    if (name === undefined) return
    const mount = sessionMount(hamur)
    if (mount === null) return
    const problem = singleUseProblem(DiagnosticError, mount, {
      name,
      preset: hamur.options.preset,
      dev: hamur.options.dev,
    })
    if (problem) throw problem
    inProcess = inProcessDriver(mount)
  })
}
