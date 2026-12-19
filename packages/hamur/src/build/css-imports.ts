import { existsSync } from "node:fs"
import { dirname, isAbsolute, join } from "node:path"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { mapImport } from "./imports.ts"
import { importPath, shownPath } from "./paths.ts"
import { applyEdits, type Edit } from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"

export const TOKEN =
  /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?|\burl\((?!\s*["'])(?:\\[\s\S]|[^)\\])*\)|\\[\s\S]|[{}();]/gi
export const COMMENT = /\/\*[\s\S]*?\*\//g
export const STYLES = /\.(?:css|s[ac]ss|less|styl)$/
const IMPORT_HEAD = /^@import\s*(?:url\(\s*)?$/i
const IMPORT_URL_HEAD = /^@import\s*$/i
const BARE_CSS = /^(?![./~#]|[a-zA-Z][a-zA-Z0-9+.-]*:).*\.css$/

/** The specifier of each `@import` of `css`, with where it stands in the text. */
export function cssImportsOf(css: string): Edit[] {
  const found: Edit[] = []
  let start = 0
  let taken = false
  for (const match of css.matchAll(TOKEN)) {
    const token = match[0]
    const at = match.index
    if (token === ";" || token === "{" || token === "}") {
      start = at + 1
      taken = false
      continue
    }
    if (taken || token.startsWith("/*")) continue
    const quoted = token[0] === '"' || token[0] === "'"
    const url = !quoted && /^url\(/i.test(token)
    if (!quoted && !url) continue
    const head = css.slice(start, at).replace(COMMENT, "").trim()
    if (!(quoted ? IMPORT_HEAD : IMPORT_URL_HEAD).test(head)) continue
    taken = true
    if (quoted) {
      const closed = token.length > 1 && token.endsWith(token[0]!)
      found.push({
        start: at + 1,
        end: at + token.length - (closed ? 1 : 0),
        text: token.slice(1, closed ? -1 : undefined),
      })
      continue
    }
    const inner = token.slice(4, -1)
    const lead = inner.length - inner.trimStart().length
    const text = inner.trim()
    found.push({ start: at + 4 + lead, end: at + 4 + lead + text.length, text })
  }
  return found
}

/**
 * A stylesheet's `@import`s as Bun's CSS bundler can read them: a `#…` specifier through the `imports` of its `package.json`, a bare
 * `.css` one from the stylesheet's folder as Bun resolves it when no file of that name is beside it, and `~pkg/x.css` an error.
 */
export function cssImportsStep(rootDir: string): ChainStep {
  return {
    name: "hamur:css-imports",
    files: /\.css$/,
    code: /@import/i,
    sees: (path) => STYLES.test(path),
    transform(code, { path, loader }) {
      if (loader !== "css") return undefined
      const dir = dirname(path)
      const edits: Edit[] = []
      for (const entry of cssImportsOf(code)) {
        const specifier = entry.text
        if (/^~[^/]/.test(specifier))
          throw new DiagnosticError("HAMUR_E1388", diagnostic("HAMUR_E1388", { specifier }), {
            at: `${shownPath(rootDir, path)}:${code.slice(0, entry.start).split("\n").length}`,
          })
        const target = specifier.startsWith("#") ? mapImport(specifier, dir) : specifier
        let written = target
        if (isAbsolute(target)) written = importPath(path, target)
        else if (BARE_CSS.test(target) && !existsSync(join(dir, target)))
          try {
            written = importPath(path, Bun.resolveSync(target, dir))
          } catch {}
        if (written !== specifier) edits.push({ ...entry, text: written })
      }
      return edits.length ? applyEdits(code, edits) : undefined
    },
  }
}
