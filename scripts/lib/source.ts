import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

const SOURCE_FILE = /\.(?:[cm]?[jt]s|[jt]sx)$/

export function sourceFiles(dir: string, pattern: RegExp = SOURCE_FILE): string[] {
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return []
  }
  const out: string[] = []
  for (const name of entries.sort()) {
    if (name === "node_modules") continue
    const path = join(dir, name)
    if (statSync(path).isDirectory()) out.push(...sourceFiles(path, pattern))
    else if (pattern.test(name)) out.push(path)
  }
  return out
}

export function packageDirs(root: string): string[] {
  const base = join(root, "packages")
  let names: string[]
  try {
    names = readdirSync(base)
  } catch {
    return []
  }
  return names
    .sort()
    .map((name) => join(base, name))
    .filter((dir) => statSync(dir).isDirectory())
}

export function packageSourceFiles(packageDir: string): string[] {
  return [...sourceFiles(join(packageDir, "src")), ...sourceFiles(join(packageDir, "bin"))]
}

export function readPackageJson(dir: string): Record<string, unknown> | undefined {
  try {
    return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
  } catch {
    return undefined
  }
}

export function lineOf(text: string, index: number): number {
  let line = 1
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++
  return line
}

export function lineOfKey(text: string, key: string): number {
  const index = text.indexOf(`"${key}"`)
  return index === -1 ? 1 : lineOf(text, index)
}

const REGEX_AFTER_WORD = /(?:^|[^\w$])(?:return|typeof|instanceof|in|of|case|do|else|void|delete|throw|yield|await)$/

function regexMayStart(before: string): boolean {
  const trimmed = before.trimEnd()
  if (trimmed === "") return true
  if (/[\w$)\]]!$/.test(trimmed)) return false
  return "([{,;:=!&|?+-*%<>~^".includes(trimmed.at(-1)!) || REGEX_AFTER_WORD.test(trimmed)
}

// Blanks comments (and string and regex contents unless keepStrings) so offsets and line numbers stay intact.
export function mask(text: string, keepStrings: boolean): string {
  let out = ""
  let i = 0
  const templateDepth: number[] = []
  let braces = 0
  const blank = (ch: string) => (ch === "\n" ? "\n" : " ")
  const readTemplate = () => {
    while (i < text.length) {
      const ch = text[i]!
      if (ch === "\\") {
        out += keepStrings ? ch + (text[i + 1] ?? "") : blank(ch) + blank(text[i + 1] ?? "")
        i += 2
      } else if (ch === "`") {
        out += ch
        i++
        return
      } else if (ch === "$" && text[i + 1] === "{") {
        out += "${"
        i += 2
        templateDepth.push(braces)
        braces = 0
        return
      } else {
        out += keepStrings ? ch : blank(ch)
        i++
      }
    }
  }
  while (i < text.length) {
    const ch = text[i]!
    const next = text[i + 1]
    if (ch === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") ((out += " "), i++)
    } else if (ch === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2)
      const stop = end === -1 ? text.length : end + 2
      for (; i < stop; i++) out += blank(text[i]!)
    } else if (ch === "/" && regexMayStart(out)) {
      out += ch
      i++
      let inClass = false
      while (i < text.length && text[i] !== "\n" && (inClass || text[i] !== "/")) {
        if (text[i] === "\\") {
          out += keepStrings ? text[i]! + (text[i + 1] ?? "") : blank(text[i]!) + blank(text[i + 1] ?? "")
          i += 2
          continue
        }
        if (text[i] === "[") inClass = true
        else if (text[i] === "]") inClass = false
        out += keepStrings ? text[i]! : blank(text[i]!)
        i++
      }
      if (i < text.length && text[i] === "/") ((out += "/"), i++)
    } else if (ch === '"' || ch === "'") {
      out += ch
      i++
      while (i < text.length && text[i] !== ch && text[i] !== "\n") {
        if (text[i] === "\\") {
          out += keepStrings ? text[i]! + (text[i + 1] ?? "") : blank(text[i]!) + blank(text[i + 1] ?? "")
          i += 2
        } else {
          out += keepStrings ? text[i]! : blank(text[i]!)
          i++
        }
      }
      if (i < text.length && text[i] === ch) ((out += ch), i++)
    } else if (ch === "`") {
      out += ch
      i++
      readTemplate()
    } else if (ch === "{") {
      braces++
      out += ch
      i++
    } else if (ch === "}") {
      if (templateDepth.length > 0 && braces === 0) {
        braces = templateDepth.pop()!
        out += ch
        i++
        readTemplate()
      } else {
        braces--
        out += ch
        i++
      }
    } else {
      out += ch
      i++
    }
  }
  return out
}

export interface JsdocBlock {
  /** Offset of the opening `/**`. */
  index: number
  text: string
}

/** The `/** … *\/` blocks of a source text; a `/**` inside a string is not one. */
export function jsdocBlocks(text: string): JsdocBlock[] {
  const masked = mask(text, true)
  const blocks: JsdocBlock[] = []
  let from = 0
  for (;;) {
    const index = text.indexOf("/**", from)
    if (index === -1) return blocks
    const end = text.indexOf("*/", index + 3)
    const stop = end === -1 ? text.length : end + 2
    if (masked[index] === " ") blocks.push({ index, text: text.slice(index, stop) })
    from = stop
  }
}
