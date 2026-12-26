import { tokenize, type Token } from "./handler-tokens.ts"

/**
 * Recognise a complete, self-contained handler module. Accept only the direct
 * Hamur import and a single exported definition. A wrapper, an extra statement
 * or any unconsumed token leaves the module on the general request path.
 */
export function literalHandler(source: string): string | undefined {
  const candidate = inspectHandler(source)
  return candidate?.literal ? candidate.name : undefined
}

/** A zero-parameter arrow cannot observe supplied arguments. A binding can still change on every request. */
export function inspectHandler(source: string): { name: string; literal: boolean } | undefined {
  const tokens = tokenize(source, false)
  if (typeof tokens === "string") return
  const parser = new LiteralParser(tokens)
  return parser.definition()
}

class LiteralParser {
  index = 0

  constructor(readonly tokens: Token[]) {}

  take(value: string) {
    if (this.tokens[this.index]?.value !== value) return false
    this.index++
    return true
  }

  definition() {
    if (!this.take("import") || !this.take("{") || !this.take("defineHandler")) return
    this.take(",")
    if (!this.take("}") || !this.take("from") || this.tokens[this.index++]?.raw !== "hamur/server") return
    this.take(";")
    let literal = true
    if (this.tokens[this.index]?.value === "const") {
      // A module initializer can produce mutable data. Only inspect the exported arrow after it.
      literal = false
      while (this.index < this.tokens.length && this.tokens[this.index]?.value !== "export") this.index++
    }
    if (!this.take("export") || !this.take("const")) return
    const name = this.tokens[this.index++]
    if (name?.kind !== "name" || !this.take("=") || !this.take("defineHandler") || !this.take("(") || !this.take("{"))
      return
    const seen = new Set<string>()
    while (!this.take("}")) {
      const field = this.tokens[this.index++]
      if (field?.kind !== "name" || seen.has(field.value) || !this.take(":")) return
      seen.add(field.value)
      switch (field.value) {
        case "method":
          if (this.tokens[this.index++]?.raw !== "GET") return
          break
        case "route":
          if (!this.tokens[this.index++]?.raw?.startsWith("/")) return
          break
        case "handler": {
          if (!this.take("(") || !this.take(")") || !this.take("=>")) return
          if (this.tokens[this.index]?.kind === "name") {
            literal = false
            this.index++
            if (this.take("(") && !this.take(")")) return
            break
          }
          const wrapped = this.take("(")
          if (!wrapped && this.tokens[this.index]?.value !== "[") return
          if (!this.value(0) || (wrapped && !this.take(")"))) return
          break
        }
        default:
          return
      }
      if (!this.take(",") && this.tokens[this.index]?.value !== "}") return
    }
    this.take(",")
    if (seen.size !== 3 || !this.take(")")) return
    this.take(";")
    return this.index === this.tokens.length ? { name: name.value, literal } : undefined
  }

  value(depth: number): boolean {
    if (depth > 64) return false
    const object = this.take("{")
    if (!object && !this.take("[")) {
      if (!depth) return false
      if (this.take("true") || this.take("false") || this.take("null")) return true
      const negative = this.take("-")
      const token = this.tokens[this.index++]
      if (token?.kind === "num") return Number.isFinite(Number(token.value))
      return !negative && token?.raw !== undefined
    }
    const end = object ? "}" : "]"
    while (!this.take(end)) {
      if (object) {
        const key = this.tokens[this.index++]
        const name = key?.kind === "name" ? key.value : key?.raw
        if (name === undefined || name.includes("\\") || name === "__proto__" || !this.take(":")) return false
      }
      if (!this.value(depth + 1)) return false
      if (!this.take(",")) return this.take(end)
    }
    return true
  }
}
