import { join, resolve } from "node:path"
import { formatPosition } from "../config/errors.ts"
import { buildLogger } from "../log/index.ts"
import { sourceFile } from "./env-reads.ts"
import type { HamurContext } from "./context.ts"
import { GLOB_CHARS } from "./glob.ts"
import { parseFirst, position } from "./asset-url.ts"
import { fromRealPath, importPath, realPath } from "./paths.ts"
import { applyEdits, findCalls, mask, members, type Edit } from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"
import type { BuildTarget } from "./vfs.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const RUNTIME = join(import.meta.dir, "../runtime/dynamic.ts")
const SCRIPT = /\.[cm]?[jt]sx?$/
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte|mdx)$/
const FROM_DISK = /\.(?:[cm]?[jt]sx?|mdx)$/
const CALL = /\bimport\s*\(/
const IGNORE = /\/\*\s*@(?:hamur|vite)-ignore\s*\*\//
const EXTENSION = /\.[A-Za-z0-9]+$/
const LITERAL = /^(["'`])\s*\1$/
const DIRECTORY = /^(?:\.{1,2}\/)+/

export interface ComputedImport {
  line: number
  column: number
}

/** The glob pattern a template literal's parts name, or `undefined` when the build does not rewrite it: relative, one static directory at least, an extension. */
function patternOf(quasis: string[]): string | undefined {
  if (quasis.length < 2) return undefined
  const lead = DIRECTORY.exec(quasis[0]!)?.[0]
  if (lead === undefined || !quasis[0]!.slice(lead.length).includes("/") || !EXTENSION.test(quasis.at(-1)!))
    return undefined
  return quasis.some((quasi) => GLOB_CHARS.test(quasi)) ? undefined : quasis.join("*")
}

/**
 * `` import(`./dir/${x}.ext`) `` becomes a lookup over `import.meta.glob("./dir/*.ext")`, which `hamur:glob` expands next.
 * Every other `import()` whose argument is not a string literal is returned as a position, unless it carries an ignore comment.
 */
export function rewriteDynamicImports(
  code: string,
  file: string,
  jsx: boolean,
): { code?: string; computed: ComputedImport[] } {
  const masked = mask(code, { jsx })
  const edits: Edit[] = []
  const computed: ComputedImport[] = []
  for (const call of findCalls(masked, ["import"])) {
    const args = members(masked, call.open, call.close)
    if (args.length < 1) continue
    const blanked = masked.slice(args[0]!.start, args[0]!.end)
    const lead = blanked.length - blanked.trimStart().length
    const from = args[0]!.start + lead
    const first = code.slice(from, from + blanked.trim().length)
    // Masked, one literal is quotes around blanks; `parseFirst` refuses escapes, which every Windows path has.
    if (LITERAL.test(blanked.trim())) continue
    const parsed = first && parseFirst(first, masked.slice(from, from + first.length))
    const pattern = parsed && args.length === 1 ? patternOf(parsed.quasis) : undefined
    if (pattern !== undefined) {
      edits.push({
        start: call.start,
        end: call.close + 1,
        text: `__hamurDynamicImport(import.meta.glob(${JSON.stringify(pattern)}), ${first})`,
      })
      continue
    }
    if (!IGNORE.test(code.slice(call.open + 1, args[0]!.end))) computed.push(position(code, call.start))
  }
  if (!edits.length) return { computed }
  const statement = `import { __hamurDynamicImport } from ${JSON.stringify(importPath(file, RUNTIME))};`
  const body = applyEdits(code, edits)
  if (body.startsWith("#!")) {
    const line = body.indexOf("\n")
    return {
      code: line === -1 ? `${body}\n${statement}` : `${body.slice(0, line + 1)}${statement} ${body.slice(line + 1)}`,
      computed,
    }
  }
  return { code: `${statement} ${body}`, computed }
}

interface DynamicState {
  /** Computed imports of the app files the client build transformed, by real path. */
  found: Map<string, ComputedImport[]>
  warned: Set<string>
}

const states = new WeakMap<HamurContext, DynamicState>()

function dynamicState(hamur: HamurContext): DynamicState {
  let state = states.get(hamur)
  if (!state) states.set(hamur, (state = { found: new Map(), warned: new Set() }))
  return state
}

function warnOnce(hamur: HamurContext, file: string, at: ComputedImport): void {
  const { warned } = dynamicState(hamur)
  const message = formatPosition(hamur.options.rootDir, diagnostic("HAMUR_W1218", diagnostic("HAMUR_W1218", {})), {
    file: fromRealPath([hamur.options.rootDir])(file),
    ...at,
  })
  if (warned.has(message)) return
  warned.add(message)
  buildLogger("hamur").warn(message)
}

/** After the client build: warns once per location for each computed import in a file that is an input of the metafile, so tree-shaken code stays quiet. */
export function warnComputedImports(hamur: HamurContext, metafile: Bun.BuildMetafile): void {
  const { found } = dynamicState(hamur)
  const { rootDir } = hamur.options
  const inputs = new Set(
    Object.keys(metafile.inputs).flatMap((input) => [sourceFile(input), sourceFile(resolve(rootDir, input))]),
  )
  for (const [file, locations] of found) {
    if (!inputs.has(file)) continue
    for (const at of locations) warnOnce(hamur, file, at)
  }
}

/** `hamur:dynamic-import`, before `hamur:glob`. Build: records the computed imports of the client build for `warnComputedImports`; dev: warns when the file is loaded. */
export function dynamicImportStep(hamur: HamurContext, target: BuildTarget): ChainStep {
  const state = dynamicState(hamur)
  return {
    name: "hamur:dynamic-import",
    files: SCRIPT,
    code: CALL,
    sees: (path, namespace, loaded) => namespace === "file" && (loaded ? COMPILED : FROM_DISK).test(path),
    transform(code, { path, loader }) {
      const out = rewriteDynamicImports(code, path, loader !== "ts")
      if (target === "client" && sourceFile(path)) {
        const file = realPath(path)
        if (hamur.options.dev) for (const at of out.computed) warnOnce(hamur, file, at)
        else state.found.set(file, out.computed)
      }
      return out.code
    },
  }
}
