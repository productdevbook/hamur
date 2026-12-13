import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import type { HamurContext } from "./context.ts"
import { applyEdits, findCalls, mask, parseImports, type Edit } from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"

const SCRIPT = /\.[cm]?[jt]sx?$/
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte)$/
const IMPORT = /bun:bundle/
const FLAG = /^\s*(["'])([^"'\\\n]*)\1\s*$/

/** `feature("X")` of `bun:bundle` as `true` or `false`, and the import gone; `undefined` when the module does not import it. */
export function foldFeatures(code: string, flags: ReadonlySet<string>, jsx: boolean): string | undefined {
  const masked = mask(code, { jsx })
  const imports = parseImports(code, masked).filter(
    (statement) => statement.specifier === "bun:bundle" && !statement.typeOnly,
  )
  if (!imports.length) return undefined
  const edits: Edit[] = imports.map(({ start, end }) => ({ start, end, text: "" }))
  const locals = imports.flatMap(({ bindings }) =>
    bindings
      .filter((binding) => binding.kind === "named" && binding.imported === "feature")
      .map((binding) => binding.local),
  )
  for (const call of locals.length
    ? findCalls(
        masked,
        locals.map((name) => name.replace(/\$/g, "\\$")),
      )
    : []) {
    const flag = FLAG.exec(code.slice(call.open + 1, call.close))?.[2]
    if (flag === undefined)
      throw new DiagnosticError(
        "HAMUR_E1386",
        diagnostic("HAMUR_E1386", { got: code.slice(call.start, call.close + 1) }),
      )
    edits.push({ start: call.start, end: call.close + 1, text: String(flags.has(flag)) })
  }
  return applyEdits(code, edits)
}

/** `hamur:features`, the dev client only: Bun's dev bundler has no `features` option, so the flags fold here. */
export function featuresStep(hamur: HamurContext): ChainStep {
  const flags = new Set(hamur.options.build.features)
  return {
    name: "hamur:features",
    files: SCRIPT,
    code: IMPORT,
    sees: (path, namespace, loaded) => namespace === "file" && (loaded ? COMPILED : SCRIPT).test(path),
    transform: (code, { loader }) => foldFeatures(code, flags, loader !== "ts"),
  }
}
