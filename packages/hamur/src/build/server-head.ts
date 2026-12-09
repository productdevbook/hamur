import { applyEdits, closing, mask, parseImports, type Edit } from "./source-scan.ts"

/** The head composables in every adapter; angular's are `inject*`. */
const SERVER_HEAD = ["useServerHead", "useServerSeoMeta", "injectServerHead", "injectServerSeoMeta"]

const escape = (name: string) => name.replace(/[$.*+?^{}()|[\]\\]/g, "\\$&")

/** The offset after the balanced `<…>` that opens at `open` in masked code, or -1; the `>` of `=>` does not close it. */
function afterTypeArguments(masked: string, open: number): number {
  let depth = 0
  for (let i = open; i < masked.length; i++) {
    const c = masked[i]
    if (c === "<") depth++
    else if (c === ">" && masked[i - 1] !== "=") {
      if (--depth === 0) return i + 1
    } else if (c === ";" || c === "{" || c === "}") return -1
  }
  return -1
}

interface Call {
  start: number
  open: number
  close: number
}

/** Every call `callee(…)`, `callee?.(…)` and `callee<T>(…)` of the server head functions imported from `adapter` in masked code, nested calls included. */
function serverHeadCalls(source: string, masked: string, adapter: string): Call[] {
  const callees = new Set<string>()
  for (const statement of parseImports(source, masked)) {
    if (statement.specifier !== adapter) continue
    for (const binding of statement.bindings) {
      if (binding.typeOnly) continue
      for (const name of SERVER_HEAD) {
        if (binding.kind === "named" && binding.imported === name) callees.add(binding.local)
        else if (binding.kind === "namespace") callees.add(`${binding.local}.${name}`)
      }
    }
  }
  if (!callees.size) return []
  const pattern = new RegExp(
    `(?<![\\w$.])(${[...callees].map((callee) => escape(callee).replace(/\\\./g, "\\s*\\.\\s*")).join("|")})(?![\\w$])`,
    "g",
  )
  const calls: Call[] = []
  for (const found of masked.matchAll(pattern)) {
    let at = found.index + found[0].length
    const skip = () => void (at += /^\s*/.exec(masked.slice(at))![0].length)
    skip()
    if (masked.startsWith("?.", at)) {
      at += 2
      skip()
    }
    if (masked[at] === "<") {
      at = afterTypeArguments(masked, at)
      if (at === -1) continue
      skip()
    }
    if (masked[at] !== "(") continue
    const close = closing(masked, at)
    if (close !== -1) calls.push({ start: found.index, open: at, close })
  }
  return calls
}

/**
 * The client build drops the arguments of each call of `useServerHead` and `useServerSeoMeta` (angular's
 * `injectServerHead` and `injectServerSeoMeta`) imported from
 * `adapter` (named or through a namespace), so their strings stay out of the client chunks. The call stays: react's calls
 * `useId` on both sides, so the ids after it match. Returns `undefined` when nothing changes.
 */
export function removeServerHead(source: string, adapter: string, jsx: boolean): string | undefined {
  if (!SERVER_HEAD.some((name) => source.includes(name))) return undefined
  const masked = mask(source, { jsx })
  const edits: Edit[] = []
  let end = -1
  for (const call of serverHeadCalls(source, masked, adapter)) {
    if (call.start < end) continue
    end = call.close + 1
    edits.push({ start: call.open, end, text: "()" })
  }
  return edits.length ? applyEdits(source, edits) : undefined
}
