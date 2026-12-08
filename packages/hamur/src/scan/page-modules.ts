import { relative } from "node:path"
import { formatPosition } from "../config/errors.ts"
import { suggest } from "../shared/suggest.ts"
import { buildLogger } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import type { RouteRecord } from "./types.ts"
import { blockingOf, dynamicParamsOf, ScanError, searchKeysOf } from "./pages.ts"
import { slashPath } from "../shared/slash-path.ts"

export const LOAD_EXTENSIONS = [".ts", ".mts", ".js", ".mjs"]
const LOAD_SUFFIXES = LOAD_EXTENSIONS.map((extension) => `.load${extension}`)
const OLD_FILE = /^(.+)\.(server|shared|client)(\.(?:ts|mts|js|mjs|tsx|jsx))$/

export const isLoadFile = (rel: string) => LOAD_SUFFIXES.some((suffix) => rel.endsWith(suffix))

/** The value exports an `x.load.ts` may have. */
export const LOAD_EXPORTS = [
  "load",
  "head",
  "headers",
  "entries",
  "dynamicParams",
  "blocking",
  "searchKeys",
  "serialization",
] as const

const transpiler = new Bun.Transpiler({ loader: "ts" })

/** `x.server.ts`, `x.shared.ts` and `x.client.ts` under `app/pages` or `app/layouts` fail, each with what replaces it; `shown` gives a file's path in the message. */
export function oldFileError(rel: string, shown: (rel: string) => string): ScanError | undefined {
  const old = OLD_FILE.exec(rel)
  if (!old) return undefined
  const load = shown(`${old[1]}.load${LOAD_EXTENSIONS.includes(old[3]!) ? old[3] : ".ts"}`)
  if (old[2] === "server")
    return new ScanError("HAMUR_E1067", `app/ holds no server code; put it in a handler and call it from ${load}`, {
      at: shown(rel),
    })
  if (old[2] === "client")
    return new ScanError(
      "HAMUR_E1068",
      `a page has no client file; read browser-only data with useAsyncData(key, handler, { server: false })`,
      { at: shown(rel) },
    )
  return new ScanError("HAMUR_E1069", `rename it ${load}`, { at: shown(rel) })
}

/** The `x.load.ts` beside the page whose base name is `base`; two fail. */
export function loadFileOf(base: string, files: ReadonlySet<string>): string | undefined {
  const found = LOAD_SUFFIXES.map((suffix) => `${base}${suffix}`).filter((file) => files.has(file))
  if (found.length > 1) throw new ScanError("HAMUR_E1070", `Two load files for page ${base}: ${found.join(" and ")}`)
  return found[0]
}

/** The build error of an `x.load.ts` that no page claims. */
export function orphanError(rel: string, shown: string): ScanError | undefined {
  return isLoadFile(rel)
    ? new ScanError("HAMUR_E1071", `Load file ${shown} has no page with the same base name`)
    : undefined
}

const shownOf = (file: string, rootDir: string | undefined) => slashPath(rootDir ? relative(rootDir, file) : file)

const escapeName = (name: string) => name.replace(/[$]/g, "\\$&")

/** One warning for each value export of a load file that is not in `LOAD_EXPORTS`, with its line and column. */
export function unknownLoadExports(source: string, exports: readonly string[], shown: string): string[] {
  const known: readonly string[] = LOAD_EXPORTS
  const lines = source.split("\n")
  return [...new Set(exports)]
    .filter((name) => !known.includes(name))
    .map((name) => {
      const declared = new RegExp(
        `export\\s+(?:declare\\s+)?(?:async\\s+)?(?:const|let|var|function\\s*\\*?|class|enum)\\s+${escapeName(name)}(?![\\w$])`,
      ).exec(source)
      const listed = declared
        ? undefined
        : new RegExp(`export\\s*\\{[^}]*?(?<![\\w$])${escapeName(name)}(?![\\w$])`).exec(source)
      const at = declared
        ? declared.index + declared[0].length - name.length
        : listed
          ? listed.index + listed[0].length - name.length
          : 0
      const line = source.slice(0, at).split("\n").length
      const column = at - source.lastIndexOf("\n", at - 1)
      const hint = suggest(name, LOAD_EXPORTS)
      return formatPosition(
        "",
        diagnostic("HAMUR_W1242", `Unknown export "${name}" in ${shown}${hint ? ` (did you mean "${hint}"?)` : ""}`),
        { file: shown, line, column, lineText: lines[line - 1] },
      )
    })
}

/** An `x.load.ts` must export `load`, `head` or `entries`; with `load` or `head` it is the route's loader on both sides, with `entries` alone the server reads it at build. */
export async function loadFields(
  file: string,
  rootDir: string | undefined,
): Promise<
  Pick<RouteRecord, "loader" | "hasLoader" | "sharedLoader" | "searchKeys" | "entries" | "fixedParams" | "blocking">
> {
  const source = await Bun.file(file).text()
  const exports = transpiler.scan(source).exports
  const shown = shownOf(file, rootDir)
  for (const warning of unknownLoadExports(source, exports, shown)) buildLogger("hamur").warn(warning)
  if (exports.includes("generateStaticParams"))
    throw new ScanError("HAMUR_E1072", `${shown} exports generateStaticParams; Hamur reads entries`)
  const entries = exports.includes("entries")
  if (exports.includes("dynamicParams") && !entries)
    throw new ScanError("HAMUR_E1073", `${shown} exports dynamicParams without entries`)
  const fixedParams = dynamicParamsOf(source, exports, shown) === false
  const blocking = blockingOf(source, exports, shown)
  if (blocking === false && exports.includes("headers"))
    throw new ScanError(
      "HAMUR_E1074",
      `${shown} exports headers and blocking = false; the answer's headers are sent before such a load's data exists`,
    )
  if (!exports.includes("load") && !exports.includes("head")) {
    if (!entries) throw new ScanError("HAMUR_E1075", `${shown} exports no load, head or entries`)
    return { loader: file, entries: true, ...(fixedParams ? { fixedParams: true as const } : {}) }
  }
  const action = ["action", "actions"].find((name) => exports.includes(name))
  if (action) throw new ScanError("HAMUR_E1076", `${shown} exports ${action}; a form calls a handler: Form action={fn}`)
  const searchKeys = searchKeysOf(source, exports, shown)
  return {
    loader: file,
    hasLoader: true,
    sharedLoader: true,
    ...(entries ? { entries: true as const } : {}),
    ...(fixedParams ? { fixedParams: true as const } : {}),
    ...(searchKeys ? { searchKeys } : {}),
    ...(blocking === false && exports.includes("load") ? { blocking } : {}),
  }
}
