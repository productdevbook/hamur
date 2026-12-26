const TOKEN =
  /(\s+|,(?=\s*[)\]}]))|([A-Za-z_$][\w$]*)|("(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'|`(?:[^`\\]|\\[^])*`|\.?\d(?:[eE][+-]\d|[\w.])*)|([^])/y

const PROPERTY = "\0"

/** The names, strings, numbers and signs of `code` from `from`, at most `limit`; a name after a dot is marked, since a bundler never renames it. */
export function codeTokens(code: string, from = 0, limit = Infinity): string[] {
  const tokens: string[] = []
  TOKEN.lastIndex = from
  let match: RegExpExecArray | null
  while (tokens.length < limit && (match = TOKEN.exec(code))) {
    if (match[1] !== undefined) continue
    tokens.push(match[2] !== undefined && tokens[tokens.length - 1] === "." ? PROPERTY + match[2] : match[0])
  }
  return tokens
}

const isName = (token: string) => /^[A-Za-z_$]/.test(token)
const bare = (name: string) => name.replace(/\d+$/, "")

/**
 * Whether two emissions of one module are the same code. Bun's dev bundler gives a module's names a number when another
 * module of the same bundle has them (`page` is `page2`), so a name may differ by that number, the same way throughout.
 */
export function sameCode(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false
  const forward = new Map<string, string>()
  const back = new Map<string, string>()
  for (let i = 0; i < a.length; i++) {
    const [x, y] = [a[i]!, b[i]!]
    if (!isName(x) || !isName(y)) {
      if (x !== y) return false
      continue
    }
    if (forward.has(x) || back.has(y)) {
      if (forward.get(x) !== y || back.get(y) !== x) return false
      continue
    }
    if (x !== y && x !== bare(y) && y !== bare(x)) return false
    forward.set(x, y)
    back.set(y, x)
  }
  return true
}
