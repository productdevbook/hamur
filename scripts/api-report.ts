import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { availableParallelism, tmpdir } from "node:os"
import { basename, join, posix } from "node:path"
import { mask } from "../packages/hamur/src/build/source-scan.ts"
import { tokenize, type Token } from "../packages/hamur/src/scan/tokens.ts"
import { declarations, internalEntries } from "./release.ts"
import { packageDirs, readPackageJson, relativePath, sourceFiles } from "./lib/source.ts"
import { experimentalTag, type StabilityManifest } from "./lib/stability.ts"

export const REPORT_FILE = "api-report.d.ts"

const HEADER =
  "// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.\n"

export interface ReportPackage {
  name: string
  /** The package's folder, relative to the repository: `packages/<package>`. */
  dir: string
  exports: Record<string, unknown>
  hamur?: StabilityManifest["hamur"]
}

interface Declaration {
  file: string
  local: string
  kind: string
  /** The keyword written before a declarator of a `const`, `let` or `var` statement with several. */
  keyword?: string
  /** The `experimental.*` keys its `@experimental` tag names. */
  experimental?: string
  tokens: Token[]
  from: number
  to: number
}

type Target = { local: string } | { from: string; name: string }

interface Parsed {
  code: string
  declarations: Map<string, Declaration[]>
  exported: Map<string, Target>
  stars: string[]
  imports: Map<string, { from: string; name: string }>
  /** Specifiers of the `import` and `export … from` statements. */
  deps: string[]
  augmentations: Declaration[]
}

type Found = { declaration: Declaration[] } | { file: string; spec: string; name: string }

const BLOCKS = new Set(["interface", "class", "namespace", "module", "global", "enum"])
const STARTS = new Set([
  "export",
  "declare",
  "import",
  "interface",
  "type",
  "class",
  "namespace",
  "module",
  "function",
  "const",
  "let",
  "var",
  "enum",
  "abstract",
])
const MODIFIERS = new Set(["export", "default", "declare", "abstract"])
const VARIABLES = new Set(["const", "let", "var"])
const DEFAULT_FORMS = new Set(["function", "class", "interface"])
const MEMBER_STARTS = new Set(["{", ";", "get", "set", "static", "private", "protected", "public", "abstract"])
const LABEL_STARTS = new Set([...MEMBER_STARTS, "(", ",", "[", "...", "readonly"])

const isOpen = (t: Token) =>
  t.type === "punct" && (t.value === "{" || t.value === "(" || t.value === "[" || t.value === "${")
const isClose = (t: Token) => t.type === "punct" && (t.value === "}" || t.value === ")" || t.value === "]")
const ends = (t: Token) =>
  t.type !== "punct" || t.value === "}" || t.value === ")" || t.value === "]" || t.value === ">"
const angleChange = (t: Token) =>
  t.type !== "punct"
    ? 0
    : t.value === "<"
      ? 1
      : t.value === ">"
        ? -1
        : t.value === ">>"
          ? -2
          : t.value === ">>>"
            ? -3
            : 0
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

function headOf(tokens: Token[]): string {
  let i = 0
  while (i < tokens.length - 1 && tokens[i]!.type === "name" && MODIFIERS.has(tokens[i]!.value)) i++
  const head = tokens[i]?.value ?? ""
  return head === "const" && tokens[i + 1]?.value === "enum" ? "enum" : head
}

/** A property, method or parameter name, or a tuple label: it refers to no declaration. */
function isKey(tokens: Token[], i: number): boolean {
  const before = tokens[i - 1]?.value
  if (before === undefined) return false
  const at = tokens[i + 1]?.value === "?" ? i + 2 : i + 1
  const next = tokens[at]?.value
  if (next === ":") return LABEL_STARTS.has(before)
  return (next === "(" || next === "<") && MEMBER_STARTS.has(before)
}

/** The top-level statements of a declaration file, its comments already blanked. */
function statements(tokens: Token[]): Token[][] {
  const out: Token[][] = []
  let current: Token[] = []
  let depth = 0
  let angle = 0
  let body = false
  const flush = () => {
    if (current.length) out.push(current)
    current = []
    angle = 0
    body = false
  }
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!
    if (
      depth === 0 &&
      current.length &&
      token.nl &&
      token.type === "name" &&
      STARTS.has(token.value) &&
      ends(current.at(-1)!)
    )
      flush()
    current.push(token)
    if (depth === 0) angle += angleChange(token)
    if (isOpen(token)) {
      if (depth === 0 && angle <= 0 && token.value === "{") body = true
      depth++
    } else if (isClose(token)) depth--
    if (depth !== 0) continue
    if (token.type === "punct" && token.value === ";") flush()
    else if (token.value === "}" && body && BLOCKS.has(headOf(current)) && tokens[i + 1]?.value !== ";") flush()
  }
  flush()
  return out
}

/** The names a `{ … }` list binds, from the token after `{`: `[imported or local, alias]`. */
function specifiers(tokens: Token[], open: number): { pairs: [string, string][]; end: number } {
  const pairs: [string, string][] = []
  let i = open + 1
  while (i < tokens.length && tokens[i]!.value !== "}") {
    if (tokens[i]!.value === ",") {
      i++
      continue
    }
    if (
      tokens[i]!.value === "type" &&
      tokens[i + 1] &&
      tokens[i + 1]!.value !== "," &&
      tokens[i + 1]!.value !== "}" &&
      tokens[i + 1]!.value !== "as"
    )
      i++
    const name = tokens[i]!.value
    let alias = name
    if (tokens[i + 1]?.value === "as") {
      alias = tokens[i + 2]!.value
      i += 2
    }
    pairs.push([name, alias])
    i++
  }
  return { pairs, end: i }
}

/** The doc comment right before `start`. */
function docBefore(text: string, start: number): string {
  const before = text.slice(0, start).trimEnd()
  const open = before.endsWith("*/") ? before.lastIndexOf("/*") : -1
  return before.startsWith("/**", open) ? before.slice(open) : ""
}

function stringAfter(tokens: Token[], from: number): string | undefined {
  for (let i = from; i < tokens.length; i++) if (tokens[i]!.type === "string") return tokens[i]!.value
  return undefined
}

/** The declarations one statement makes: a `const` with several declarators gives one each. */
function declarationsOf(file: string, tokens: Token[], start: number, end: number): Declaration[] {
  let i = 0
  while (
    i < tokens.length &&
    tokens[i]!.type === "name" &&
    (tokens[i]!.value === "export" || tokens[i]!.value === "default" || tokens[i]!.value === "declare")
  )
    i++
  const first = i
  if (tokens[i]?.value === "abstract") i++
  const kind = headOf(tokens.slice(i))
  if (VARIABLES.has(kind)) {
    const out: Declaration[] = []
    let depth = 0
    let angle = 0
    let from = i + 1
    for (let k = i + 1; k <= tokens.length; k++) {
      const token = tokens[k]
      if (token && (isOpen(token) || isClose(token))) depth += isOpen(token) ? 1 : -1
      else if (token && depth === 0) angle += angleChange(token)
      if (token && !(token.value === "," && depth === 0 && angle <= 0)) continue
      const part = tokens.slice(from, k)
      if (part.length)
        out.push({
          file,
          local: part[0]!.value,
          kind,
          keyword: tokens[i]!.value,
          tokens: part,
          from: part[0]!.start,
          to: token ? token.start : end,
        })
      from = k + 1
    }
    return out
  }
  const keyword = kind === "enum" && tokens[i]!.value === "const" ? i + 1 : i
  const name = tokens[keyword + 1]
  const anonymous = !name || name.type !== "name" || name.value === "extends" || name.value === "implements"
  return [
    {
      file,
      local: anonymous ? "default" : name.value,
      kind,
      tokens: tokens.slice(first),
      from: tokens[first]!.start,
      to: end,
    },
  ]
}

export function parseDeclarations(file: string, text: string): Parsed {
  const code = mask(text, { jsx: false, keepStrings: true })
  const parsed: Parsed = {
    code,
    declarations: new Map(),
    exported: new Map(),
    stars: [],
    imports: new Map(),
    deps: [],
    augmentations: [],
  }
  const all = statements(tokenize(code))
  const declare = (list: Declaration[], exported: boolean) => {
    for (const declaration of list) {
      const known = parsed.declarations.get(declaration.local) ?? []
      known.push(declaration)
      parsed.declarations.set(declaration.local, known)
      if (exported) parsed.exported.set(declaration.local, { local: declaration.local })
    }
  }
  all.forEach((tokens, index) => {
    const start = tokens[0]!.start
    const end = all[index + 1]?.[0]!.start ?? code.length
    const [a, b, c] = tokens
    const made = () => {
      const experimental = experimentalTag(docBefore(text, start))
      const list = declarationsOf(file, tokens, start, end)
      return experimental ? list.map((declaration) => ({ ...declaration, experimental })) : list
    }
    if (a!.value === "import") {
      const spec = stringAfter(tokens, 1)
      if (spec === undefined || tokens.some((t) => t.value === "require")) return
      parsed.deps.push(spec)
      let i = 1
      if (tokens[i]?.value === "type" && tokens[i + 1]?.type !== "string" && tokens[i + 1]?.value !== "from") i++
      while (i < tokens.length && tokens[i]!.value !== "from" && tokens[i]!.type !== "string") {
        const token = tokens[i]!
        if (token.value === "{") {
          const list = specifiers(tokens, i)
          for (const [name, alias] of list.pairs) parsed.imports.set(alias, { from: spec, name })
          i = list.end
        } else if (token.value === "*" && tokens[i + 1]?.value === "as") {
          parsed.imports.set(tokens[i + 2]!.value, { from: spec, name: "*" })
          i += 2
        } else if (token.type === "name") parsed.imports.set(token.value, { from: spec, name: "default" })
        i++
      }
      return
    }
    if (a!.value === "declare" && (b?.value === "global" || (b?.value === "module" && c?.type === "string"))) {
      parsed.augmentations.push({ file, local: "", kind: "augmentation", tokens, from: start, to: end })
      return
    }
    if (a!.value !== "export") {
      if (BLOCKS.has(headOf(tokens)) || VARIABLES.has(headOf(tokens)) || ["function", "type"].includes(headOf(tokens)))
        declare(made(), false)
      return
    }
    let i = 1
    if (b?.value === "type" && (c?.value === "{" || c?.value === "*")) i = 2
    const next = tokens[i]!
    if (next.value === "*") {
      const spec = stringAfter(tokens, i)
      if (spec === undefined) return
      parsed.deps.push(spec)
      if (tokens[i + 1]?.value === "as") parsed.exported.set(tokens[i + 2]!.value, { from: spec, name: "*" })
      else parsed.stars.push(spec)
      return
    }
    if (next.value === "{") {
      const list = specifiers(tokens, i)
      const spec = tokens[list.end + 1]?.value === "from" ? tokens[list.end + 2]?.value : undefined
      if (spec !== undefined) parsed.deps.push(spec)
      for (const [name, alias] of list.pairs)
        parsed.exported.set(alias, spec === undefined ? { local: name } : { from: spec, name })
      return
    }
    if (next.value === "=" || next.value === "import" || next.value === "as") return
    if (next.value === "default") {
      const after = tokens[i + 1]
      if (
        after?.type === "name" &&
        (tokens[i + 2] === undefined || tokens[i + 2]!.value === ";") &&
        !DEFAULT_FORMS.has(after.value)
      ) {
        parsed.exported.set("default", { local: after.value })
        return
      }
      const kind = headOf(tokens.slice(i + 1))
      if (BLOCKS.has(kind) || kind === "function") {
        const [declaration] = made()
        declare([declaration!], false)
        parsed.exported.set("default", { local: declaration!.local })
        return
      }
      declare(
        [{ file, local: "default", kind: "expression", tokens: tokens.slice(i + 1), from: after!.start, to: end }],
        true,
      )
      return
    }
    declare(made(), true)
  })
  return parsed
}

const tagOf = ({ experimental }: Declaration): string => (experimental ? `/** @experimental ${experimental} */\n` : "")

/** Renders the reports from declaration files keyed by their source path without extension, relative to `root` (`packages/hamur/src/index`). */
export class Reporter {
  readonly #files: ReadonlyMap<string, string>
  readonly #parsed = new Map<string, Parsed>()
  readonly #root: string

  constructor(files: ReadonlyMap<string, string>, root: string) {
    this.#files = files
    this.#root = root
  }

  #parse(file: string): Parsed {
    let parsed = this.#parsed.get(file)
    if (!parsed) {
      parsed = parseDeclarations(file, this.#files.get(file)!)
      this.#parsed.set(file, parsed)
    }
    return parsed
  }

  #resolve(spec: string, file: string): string | undefined {
    if (!spec.startsWith(".")) return undefined
    const base = posix.join(posix.dirname(file), spec).replace(/(?:\.d)?\.[cm]?[jt]sx?$/, "")
    return [base, `${base}/index`].find((key) => this.#files.has(key))
  }

  #names(file: string, seen = new Set<string>()): string[] {
    if (seen.has(file)) return []
    seen.add(file)
    const parsed = this.#parse(file)
    const names = new Set(parsed.exported.keys())
    for (const spec of parsed.stars) {
      const target = this.#resolve(spec, file)
      if (target) for (const name of this.#names(target, seen)) if (name !== "default") names.add(name)
    }
    return [...names]
  }

  #unresolvedStars(file: string, seen = new Set<string>()): { file: string; spec: string }[] {
    if (seen.has(file)) return []
    seen.add(file)
    return this.#parse(file).stars.flatMap((spec) => {
      const target = this.#resolve(spec, file)
      return target ? this.#unresolvedStars(target, seen) : [{ file, spec }]
    })
  }

  #find(file: string, name: string, seen: Set<string>): Found | undefined {
    const key = `${file}\0${name}`
    if (seen.has(key)) return undefined
    seen.add(key)
    const parsed = this.#parse(file)
    const target = parsed.exported.get(name)
    if (target)
      return "local" in target
        ? this.#local(file, target.local, seen)
        : this.#from(file, target.from, target.name, seen)
    if (name === "default") return undefined
    for (const spec of parsed.stars) {
      const next = this.#resolve(spec, file)
      const found = next && this.#find(next, name, seen)
      if (found) return found
    }
    return undefined
  }

  #local(file: string, local: string, seen: Set<string>): Found | undefined {
    const parsed = this.#parse(file)
    const declaration = parsed.declarations.get(local)
    if (declaration) return { declaration }
    const imported = parsed.imports.get(local)
    return imported && this.#from(file, imported.from, imported.name, seen)
  }

  #from(file: string, spec: string, name: string, seen: Set<string>): Found {
    const target = name === "*" ? undefined : this.#resolve(spec, file)
    return (target && this.#find(target, name, seen)) || { file, spec, name }
  }

  /** `spec`, written in `file`, as the report of the package in `dir` reaches it. */
  #specifier(spec: string, file: string, dir: string): string {
    let target: string
    if (spec.startsWith(".")) target = posix.join(posix.dirname(file), spec)
    else if (spec.startsWith(`${this.#root}/`)) target = relativePath(this.#root, spec)
    else return spec
    const path = posix.relative(dir, target)
    return path.startsWith(".") ? path : `./${path}`
  }

  #text(declaration: Declaration, dir: string, rename?: string): string {
    const parsed = this.#parse(declaration.file)
    const edits: { at: number; length: number; text: string }[] = []
    const tokens = declaration.tokens
    tokens.forEach((token, i) => {
      if (token.type !== "string") return
      const before = tokens[i - 1]?.value
      const path = before === "from" || before === "module" || (before === "(" && tokens[i - 2]?.value === "import")
      if (path)
        edits.push({
          at: token.start,
          length: token.value.length + 2,
          text: JSON.stringify(this.#specifier(token.value, declaration.file, dir)),
        })
    })
    if (rename) {
      const name = declaration.keyword
        ? tokens[0]
        : tokens.find((token, i) => token.value === declaration.local && i > 0 && tokens[i - 1]!.type === "name")
      if (name) edits.push({ at: name.start, length: name.value.length, text: rename })
    }
    let text = parsed.code.slice(declaration.from, declaration.to)
    for (const edit of edits.sort((x, y) => y.at - x.at)) {
      const at = edit.at - declaration.from
      text = text.slice(0, at) + edit.text + text.slice(at + edit.length)
    }
    const lines = text
      .trim()
      .replace(/^(?:(?:export|default|declare)\s+)+/, "")
      .split("\n")
      .map((line) => line.trimEnd())
      .filter((line) => line.trim())
    return lines.join("\n")
  }

  /** The declarations of this package that `declaration` names. */
  #references({ file, tokens }: Declaration): Declaration[] {
    const { imports } = this.#parse(file)
    return tokens.flatMap((token, i) => {
      let found: Found | undefined
      if (token.type === "string") {
        if (tokens[i - 2]?.value === "import" && tokens[i - 1]?.value === "(" && tokens[i + 2]?.value === ".")
          found = this.#from(file, token.value, tokens[i + 3]!.value, new Set())
      } else if (token.type === "name" && tokens[i - 1]?.value !== "." && !isKey(tokens, i)) {
        const imported = imports.get(token.value)
        if (imported?.name !== "*") found = this.#local(file, token.value, new Set())
        else if (tokens[i + 1]?.value === ".") found = this.#from(file, imported.from, tokens[i + 2]!.value, new Set())
      }
      return found && "declaration" in found ? found.declaration : []
    })
  }

  #render(found: Found, name: string, dir: string): string[] {
    if (!("declaration" in found)) {
      const spec = JSON.stringify(this.#specifier(found.spec, found.file, dir))
      if (found.name === "*") return [`export * as ${name} from ${spec}`]
      return [`export { ${found.name === name ? name : `${found.name} as ${name}`} } from ${spec}`]
    }
    return found.declaration.map((declaration) => {
      const tag = tagOf(declaration)
      const prefix = declaration.keyword ? `${declaration.keyword} ` : ""
      if (name !== "default") {
        const rename = name === declaration.local ? undefined : name
        return `${tag}export ${prefix}${this.#text(declaration, dir, rename)}`
      }
      if (declaration.kind === "expression" || DEFAULT_FORMS.has(declaration.kind))
        return `${tag}export default ${this.#text(declaration, dir)}`
      return `${tag}${prefix}${this.#text(declaration, dir)}\nexport { ${declaration.local} as default }`
    })
  }

  #reachable(file: string): string[] {
    const seen = new Set<string>([file])
    const queue = [file]
    while (queue.length) {
      const current = queue.shift()!
      for (const spec of this.#parse(current).deps) {
        const next = this.#resolve(spec, current)
        if (next && !seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
      }
    }
    return [...seen]
  }

  /** The report of one package, before formatting. */
  report(pkg: ReportPackage): string {
    const printed = new Set<string>()
    const generated = new Set<string>()
    const sections: string[] = []
    const internal = internalEntries(pkg)
    for (const [key, value] of Object.entries(pkg.exports)) {
      const specifier = key === "." ? pkg.name : `${pkg.name}${key.slice(1)}`
      if (key === "./package.json" || internal.includes(specifier)) continue
      const target = typeof value === "string" ? value : undefined
      const lines: string[] = []
      const augmentations: string[] = []
      if (target && /\.[cm]?[jt]sx?$/.test(target) && !target.endsWith(".d.ts")) {
        const file = posix.join(pkg.dir, target).replace(/\.[cm]?[jt]sx?$/, "")
        if (!this.#files.has(file)) throw new Error(`tsc emitted no declarations for ${posix.join(pkg.dir, target)}`)
        for (const star of this.#unresolvedStars(file))
          lines.push(`export * from ${JSON.stringify(this.#specifier(star.spec, star.file, pkg.dir))}`)
        const found = new Map<string, Found>()
        for (const name of this.#names(file).sort(compare)) {
          const at = this.#find(file, name, new Set())
          if (at) found.set(name, at)
        }
        const items: { name: string; hidden?: Declaration; lines: string[] }[] = []
        const used: Declaration[] = []
        for (const [name, at] of found) {
          if ("declaration" in at) used.push(...at.declaration)
          const local = "declaration" in at ? at.declaration[0]!.local : "default"
          const own = found.get(local)
          const alias =
            name === "default" &&
            local !== "default" &&
            own &&
            "declaration" in own &&
            "declaration" in at &&
            own.declaration === at.declaration
          items.push({ name, lines: alias ? [`export { ${local} as default }`] : this.#render(at, name, pkg.dir) })
        }
        for (const reached of this.#reachable(file))
          for (const augmentation of this.#parse(reached).augmentations) {
            const text = this.#text(augmentation, pkg.dir)
            if (printed.has(text)) continue
            printed.add(text)
            augmentations.push(`declare ${text}`)
            used.push(augmentation)
          }
        const seen = new Set(used)
        // A change to a type that no name of the entry exports still changes what the entry accepts and returns.
        for (const declaration of used)
          for (const next of this.#references(declaration)) {
            if (seen.has(next)) continue
            seen.add(next)
            // A generated contract is reviewed in its own file. Keep its dependants in full.
            const source = this.#files.get(next.file)!
            if (source.startsWith("/** @generatedContract ")) {
              const path = "./" + posix.relative(pkg.dir, next.file) + ".ts"
              const hash = new Bun.CryptoHasher("sha256").update(source).digest("hex")
              generated.add(`type ${next.local} = import(${JSON.stringify(path)}).${next.local} // ${hash}`)
              continue
            }
            used.push(next)
            const prefix = next.keyword ? `${next.keyword} ` : ""
            items.push({
              name: next.local,
              hidden: next,
              lines: [`${tagOf(next)}${prefix}${this.#text(next, pkg.dir)}`],
            })
          }
        items.sort(
          (a, b) =>
            compare(a.name, b.name) ||
            compare(a.hidden?.file ?? "", b.hidden?.file ?? "") ||
            (a.hidden?.from ?? 0) - (b.hidden?.from ?? 0),
        )
        lines.push(...items.flatMap((item) => item.lines))
      } else if (target && /\.(?:vue|svelte)$/.test(target)) {
        lines.push(`export { default } from ${JSON.stringify(`./${posix.normalize(target)}`)}`)
      }
      const block = lines.length
        ? `declare module ${JSON.stringify(specifier)} {\n${lines.join("\n")}\n}`
        : `declare module ${JSON.stringify(specifier)} {}`
      sections.push([`// ${specifier}`, block, ...augmentations.sort(compare)].join("\n"))
    }
    return `${HEADER}\n${[...generated, ...sections].join("\n\n")}\n`
  }
}

/** The packages that have an `exports` map; `create-hamur` and `@hamur/starters` publish no entry point. */
export function reportPackages(root: string): ReportPackage[] {
  const out: ReportPackage[] = []
  for (const dir of packageDirs(root)) {
    const pkg = readPackageJson(dir) as StabilityManifest | undefined
    if (!pkg?.name || !pkg.exports) continue
    const stability = pkg.hamur?.stability
    out.push({
      name: pkg.name,
      dir: relativePath(root, dir),
      exports: pkg.exports,
      ...(stability ? { hamur: { stability } } : {}),
    })
  }
  return out
}

/** The declarations a release publishes for every package in `dirs`, with each package's own `.d.ts` files, keyed as `Reporter` reads them. */
export async function emitDeclarations(root: string, dirs: string[]): Promise<Map<string, string>> {
  const scratch = mkdtempSync(join(tmpdir(), "hamur-api-report-"))
  const files = new Map<string, string>()
  const read = (from: string, prefix: string) => {
    for (const path of sourceFiles(from, /\.d\.[cm]?ts$/)) {
      const key = posix.join(prefix, relativePath(from, path).replace(/\.d\.[cm]?ts$/, ""))
      if (!files.has(key)) files.set(key, readFileSync(path, "utf8"))
    }
  }
  try {
    let next = 0
    const worker = async () => {
      while (next < dirs.length) {
        const dir = dirs[next++]!
        const outdir = join(scratch, basename(dir))
        // One package at a time, as a release builds it: with several, an inferred type can be named through another entry.
        await declarations(root, [{ dir, outdir }])
        const at = relativePath(root, dir)
        read(join(outdir, "types"), at)
        read(join(dir, "src"), `${at}/src`)
      }
    }
    const workers = Array.from({ length: Math.min(4, availableParallelism()) }, worker)
    // Every worker removes its temporary tsconfig before a failure is thrown.
    for (const result of await Promise.allSettled(workers)) if (result.status === "rejected") throw result.reason
    return files
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

/** `text` as `bun fmt` writes it at `path`, with the repository's formatter settings. */
export async function formatAs(root: string, path: string, text: string): Promise<string> {
  const proc = Bun.spawn([process.execPath, "fmt", `--stdin-filepath=${path}`], {
    cwd: root,
    stdin: new TextEncoder().encode(text),
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (code !== 0) throw new Error(`bun fmt could not format ${path}\n${err}`)
  return out
}

/** Every package's report path, relative to `root`, with its formatted text. */
export async function apiReports(root: string): Promise<Map<string, string>> {
  const packages = reportPackages(root)
  const reporter = new Reporter(
    await emitDeclarations(
      root,
      packages.map((pkg) => join(root, pkg.dir)),
    ),
    root,
  )
  const reports = new Map<string, string>()
  for (const pkg of packages) {
    const path = `${pkg.dir}/${REPORT_FILE}`
    reports.set(path, await formatAs(root, path, reporter.report(pkg)))
  }
  return reports
}

/** One message per report whose committed text is missing or differs. */
export function staleReports(root: string, reports: ReadonlyMap<string, string>): string[] {
  const stale: string[] = []
  for (const [path, text] of reports) {
    const file = join(root, path)
    if (!existsSync(file) || readFileSync(file, "utf8") !== text)
      stale.push(`${path} is out of date: run bun run api-report and commit it`)
  }
  return stale
}

if (import.meta.main) {
  const root = join(import.meta.dir, "..")
  const reports = await apiReports(root)
  if (process.argv.includes("--check")) {
    const stale = staleReports(root, reports)
    for (const message of stale) console.error(message)
    if (stale.length) process.exit(1)
    console.log(`check:api-report: ${reports.size} reports up to date`)
  } else {
    for (const [path, text] of reports) writeFileSync(join(root, path), text)
    console.log(`api-report: wrote ${reports.size} reports`)
  }
}
