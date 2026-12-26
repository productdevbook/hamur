import { handlerDeclarations } from "./door.ts"
import type { ServerFunctionFile } from "./functions.ts"
import { closing, jsxOf, mask, members, parseImports, type CallSite } from "./source-scan.ts"

/** Emit only fixed expressions. The actual handler and the route reader are bound once when the module loads. */
function compileGet(source: string, masked: string, call: CallSite, raw: boolean): string | undefined {
  const start = masked.slice(call.open + 1, call.close).search(/\S/)
  const open = call.open + 1 + start
  if (start < 0 || masked[open] !== "{") return
  const close = closing(masked, open)
  if (close < 0 || !/^\s*,?\s*$/.test(masked.slice(close + 1, call.close))) return
  const seen = new Set<string>()
  let input = false
  for (const { start, end } of members(masked, open, close)) {
    const field = source.slice(start, end).trim()
    const key = /^(handler|method|route|raw)\s*:\s*/.exec(field)
    if (!key) {
      // A method can read both arguments even when its signature names neither. Inspect
      // the original text so template expressions and escaped identifiers cannot hide a read.
      const method = /^(?:async\s+)?handler\s*\(\s*([\w$]+(?:\s*:\s*[\w$.]+)?)?\s*\)\s*\{/.exec(field)
      if (!method || seen.has("handler") || /\\|\b(?:arguments|eval)\b/.test(field)) return
      seen.add("handler")
      input = method[1] !== undefined
      continue
    }
    if (seen.has(key[1]!)) return
    seen.add(key[1]!)
    const value = field.slice(key[0].length)
    if (key[1] === "raw" && (!raw || value !== "true")) return
    if (key[1] === "method" && !/^(["'])GET\1$/.test(value)) return
    if (key[1] === "route" && !/^(["'])\/[^"'\\]*\1$/.test(value)) return
    if (key[1] === "handler") {
      // Defaults, rest and context parameters need the full call.
      if (/^(?:async\s+)?\(\s*\)\s*=>/.test(value)) continue
      const single = /^(?:async\s+)?(?:[\w$]+|\(\s*[\w$]+(?:\s*:\s*[\w$.]+)?\s*\))\s*=>/
      const fields = /^(?:async\s+)?\(\s*\{[\w$,\s]+\}\s*\)\s*=>/
      if (!single.test(value) && !fields.test(value)) return
      input = true
    }
  }
  if (seen.size !== (raw ? 4 : 3)) return
  return input
    ? "(handler, read) => event => handler(read(event))"
    : '(handler, read, queryOnly) => queryOnly ? () => handler() : (event, url) => { if (url.includes("?")) read(event); return handler() }'
}

/** Inspect the final source of each server module. Never attach executable code to a client stub. */
export function compileServerRoutes(file: ServerFunctionFile, source: string): Map<string, string> {
  const compiled = new Map<string, string>()
  const candidates = new Map(
    file.exports
      .filter((fn) => fn.route && fn.method === "GET" && !fn.chain && !fn.middleware && !fn.authorize)
      .map((fn) => [fn.local ?? fn.export, fn.raw === true] as const),
  )
  if (!candidates.size) return compiled
  const masked = mask(source, { jsx: jsxOf(file.file) })
  const direct = parseImports(source, masked).some(
    (entry) =>
      entry.specifier === "hamur/server" &&
      !entry.typeOnly &&
      entry.bindings.some(
        (binding) => !binding.typeOnly && binding.imported === "defineHandler" && binding.local === "defineHandler",
      ),
  )
  if (!direct) return compiled
  for (const { name, call } of handlerDeclarations(masked)) {
    const raw = candidates.get(name)
    if (!call || raw === undefined) continue
    const code = compileGet(source, masked, call, raw)
    if (code) compiled.set(name, code)
  }
  return compiled
}
