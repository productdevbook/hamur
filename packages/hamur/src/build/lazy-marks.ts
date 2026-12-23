import { LAZY_RAN } from "../runtime/lazy-styles.ts"
import type { HamurContext } from "./context.ts"
import { realPathOf } from "./paths.ts"
import { applyEdits, findCalls, mask, members, type Edit } from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"

const LITERAL = /^(["'`])([^"'`\\\n]*)\1$/

/** `code` with a note of its id in front of each `import()` whose specifier `marks` has, or `undefined` without one. */
export function markLazyImports(code: string, marks: ReadonlyMap<string, string>, jsx: boolean): string | undefined {
  const masked = mask(code, { jsx })
  const edits: Edit[] = []
  for (const { start, open, close } of findCalls(masked, ["import"])) {
    const [first] = members(masked, open, close)
    if (!first) continue
    // The mask blanks comments, and the text of the literal between its quotes.
    const blanked = masked.slice(first.start, first.end)
    const from = first.start + blanked.length - blanked.trimStart().length
    const id = marks.get(LITERAL.exec(code.slice(from, from + blanked.trim().length))?.[2] ?? "")
    if (id === undefined) continue
    edits.push({ start, end: start, text: `((globalThis.${LAZY_RAN}??=new Set).add(${JSON.stringify(id)}),` })
    edits.push({ start: close + 1, end: close + 1, text: ")" })
  }
  return edits.length ? applyEdits(code, edits) : undefined
}

/** `hamur:lazy-marks`, on the server build: an `import()` whose chunk has CSS notes its id as it runs, from which a page's render links that CSS (`lazyCss`). */
export function lazyMarksStep(hamur: HamurContext): ChainStep {
  const marksOf = (path: string) => hamur.lazyImports?.get(realPathOf(path))
  return {
    name: "hamur:lazy-marks",
    files: /\.(?:[cm]?[jt]sx?|mdx)$/,
    code: /\bimport\s*\(/,
    sees: (path, namespace) => namespace === "file" && marksOf(path) !== undefined,
    transform: (code, { path, loader }) => markLazyImports(code, marksOf(path)!, loader !== "ts"),
  }
}
