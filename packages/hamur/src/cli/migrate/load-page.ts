import { applyEdits, closing, findCalls, identifiers, mask, members, type Edit } from "../../build/source-scan.ts"
import { exportsOf, importEdits, importStyle, insertion, sourceFile, type Need } from "./engine.ts"
import { importsIn, LeftError, trimmed } from "./load-file.ts"

/** Stands for a quote in text written for the page, which has its own style. */
export const QUOTE = "\u0001"

export interface PageRead {
  name: string
  fn: string
  /** With `QUOTE` for each quote. */
  input?: string
  lazy?: true
}

/** How the data of the reads is put back into what the load returned: it is the same, it is the value of one read, or that of one read with lazy ones beside it. */
export type Shape = { kind: "same" } | { kind: "one"; key: string } | { kind: "split"; key: string; lazy: string[] }

export interface PageEdit {
  reads: PageRead[]
  shape: Shape
  /** A literal list, or the handler that gives it. */
  entries?: { list: string } | { fn: string }
  /** Keys for `meta`, each as it is written. */
  meta: Array<{ key: string; text: string }>
  /** For a page that imports no adapter yet. */
  library?: string
}

export interface HookCall {
  library: string
  hook: string
  range: number
  /** Offsets in the code range. */
  start: number
  open: number
  close: number
}

const ADAPTER = /^@hamur\/adapter-([a-z]+)$/
const VALUES = ["react", "preact", "html"]
const SFC = /\.(?:vue|svelte)$/
const GET: Record<string, (name: string) => string> = {
  vue: (name) => `${name}.value`,
  svelte: (name) => `${name}.value`,
  qwik: (name) => `${name}.value`,
  solid: (name) => `${name}()`,
  angular: (name) => `${name}()`,
}

const codeOf = (path: string, source: string) =>
  sourceFile(path, source).code.map((range) => {
    const text = source.slice(range.start, range.end)
    return { ...range, text, masked: mask(text, { jsx: range.lang !== "ts" }) }
  })

/** The calls of the adapter's data hook that take no `reads`. */
export function hookCallsOf(path: string, source: string): HookCall[] {
  if (!/\b(?:useData|injectData)\b/.test(source)) return []
  return codeOf(path, source).flatMap(({ text, masked }, range) =>
    importsIn(text, masked).flatMap(({ specifier, bindings }) => {
      const library = ADAPTER.exec(specifier)?.[1]
      if (!library) return []
      return bindings
        .filter(({ imported }) => imported === "useData" || imported === "injectData")
        .flatMap(({ local }) =>
          findCalls(masked, [local.replaceAll("$", "\\$")])
            .filter(({ open, close }) => masked.slice(open + 1, close).trim() === "")
            .map(({ start, open, close }) => ({ library, hook: local, range, start, open, close })),
        )
    }),
  )
}

/** Whether the file names the data hook in a form `hookCallsOf` does not read: another export of it, a namespace, a value. */
export function hidesHook(path: string, source: string): boolean {
  if (!/\b(?:useData|injectData)\b/.test(source)) return false
  return codeOf(path, source).some(({ text, masked }) => {
    const names = new Set(["useData", "injectData"])
    const known = new Set<string>()
    let code = masked
    for (const { specifier, bindings, start, end } of importsIn(text, masked)) {
      if (!ADAPTER.test(specifier)) continue
      code = code.slice(0, start) + " ".repeat(end - start) + code.slice(end)
      for (const { imported, local } of bindings)
        if (names.has(imported)) {
          known.add(local)
          names.add(local)
        }
    }
    return [...names].some((name) =>
      [...code.matchAll(new RegExp(`(?<![\\w$])${name.replaceAll("$", "\\$")}(?![\\w$])`, "g"))].some(
        ({ index }) =>
          !known.has(name) || /[.]\s*$/.test(code.slice(0, index)) || !/^\s*[<(]/.test(code.slice(index + name.length)),
      ),
    )
  })
}

/** The adapter a page imports from. */
export function libraryOf(path: string, source: string): string | undefined {
  for (const { text, masked } of codeOf(path, source))
    for (const { specifier } of importsIn(text, masked)) {
      const found = ADAPTER.exec(specifier)?.[1]
      if (found) return found
    }
  return undefined
}

function statementEnd(masked: string, from: number): number {
  let depth = 0
  for (let at = from; at < masked.length; at++) {
    const char = masked[at]!
    if ("([{".includes(char)) depth++
    else if (")]}".includes(char) && depth-- === 0) return at
    else if (depth === 0 && (char === ";" || char === "\n")) return at
  }
  return masked.length
}

const ATOM = /(?:(?:typeof|keyof|readonly)\s+)*(?:"[^"]*"|'[^']*'|[\w$.]+)/.source
const CAST = new RegExp(`^(?:as\\s+${ATOM}(?:\\s*(?:[|&⇒]|extends\\s)\\s*${ATOM})*\\s*)+$`)

/** Whether `tail` is `as <type>` and nothing more: a second declarator after it would be lost with the line. */
function isCast(tail: string): boolean {
  let text = tail.replaceAll("=>", "⇒")
  for (let last = ""; last !== text;) {
    last = text
    text = text.replace(/\([^()[\]{}<>]*\)|\[[^()[\]{}<>]*\]|\{[^()[\]{}<>]*\}|<[^()[\]{}<>]*>/g, "B")
  }
  return CAST.test(text)
}

const DECLARATION = /(?<=^|[\n;{])([ \t]*)const\s+([\w$]+|\{[^=;]*\})\s*=\s*$/
const FIELD = /(?<=^|[\n;{])([ \t]*)((?:(?:private|protected|public|readonly)\s+)*)([\w$]+)\s*=\s*$/

/** The quote and the semicolon of the first text that shows one: a page without a script has none. */
export function styleOf(...texts: string[]): { quote: string; semicolon: string } {
  for (const text of texts) {
    const masked = mask(text, { jsx: true })
    const statements = importsIn(text, masked)
    if (statements.length) return importStyle(text, statements)
    if (/[\w$)}\]]/.test(masked))
      return {
        quote: /'/.test(masked) && !masked.includes('"') ? "'" : '"',
        semicolon: /;[ \t]*$/m.test(masked) ? ";" : "",
      }
  }
  return { quote: '"', semicolon: "" }
}

type Style = ReturnType<typeof styleOf>

/** Lines `importEdits` wrote for a file without an import, in the style of the page. */
const styled = (text: string, { quote, semicolon }: Style): string =>
  text.replaceAll('"', quote).replace(/;$/gm, semicolon)

const indentOf = (text: string): string => /^\s*?\n([ \t]+)\S/.exec(text)?.[1] ?? ""

interface Rewrite {
  edits: Edit[]
  needs: Map<string, Need>
  /** The names of the types the hook lines no longer write. */
  dropped: Set<string>
}

function hookEdits(text: string, masked: string, calls: HookCall[], shape: Shape): Rewrite {
  const result: Rewrite = { edits: [], needs: new Map(), dropped: new Set() }
  const names = identifiers(masked)
  const free = (): string => {
    let name = ["loaded", "loadedData", "pageData"].find((candidate) => !names.has(candidate))
    for (let count = 2; name === undefined; count++) if (!names.has(`loaded${count}`)) name = `loaded${count}`
    names.add(name)
    return name
  }
  const need = (from: string, name: string) => {
    const found = result.needs.get(from) ?? { named: new Map<string, string>() }
    found.named.set(name, name)
    result.needs.set(from, found)
  }
  for (const { library, hook, start, open, close } of calls) {
    const called = `${hook}(reads)`
    for (const name of identifiers(masked.slice(start + hook.length, open))) result.dropped.add(name)
    const get = GET[library]
    if (!get && !VALUES.includes(library))
      throw new LeftError(`the page's data comes from @hamur/adapter-${library}, whose hook this fix does not know`)
    const end = statementEnd(masked, close + 1)
    const tail = masked.slice(close + 1, end).trim()
    const before = masked.slice(0, start)
    const declared = DECLARATION.exec(before)
    const field = declared || library !== "angular" ? undefined : FIELD.exec(before)
    if ((declared || field) && (tail === "" || isCast(tail))) {
      for (const name of identifiers(tail)) result.dropped.add(name)
      const written = declared ?? field!
      const from = written.index + written[1]!.length
      const pattern = declared
        ? text
            .slice(from, start)
            .replace(/^const\s+/, "")
            .replace(/\s*=\s*$/, "")
        : field![3]!
      const put = (line: string) =>
        result.edits.push({ start: from, end: close + 1 + masked.slice(close + 1, end).trimEnd().length, text: line })
      const plain = declared ? "const " : field![2]!
      if (shape.kind === "same") {
        put(`${plain}${pattern} = ${called}`)
        continue
      }
      const { key } = shape
      const lazy = shape.kind === "split" ? shape.lazy : []
      if (!get) {
        if (shape.kind === "one") {
          put(`const { ${pattern === key ? key : `${key}: ${pattern}`} } = ${called}`)
          continue
        }
        if (pattern.startsWith("{")) {
          const parts = members(pattern, 0, pattern.length - 1).map((part) =>
            pattern.slice(part.start, part.end).trim(),
          )
          if (parts.some((part) => !/^[\w$]+(?:\s*:\s*[\w$]+)?$/.test(part)))
            throw new LeftError("the page takes a load with a promise apart with a rest, a default or a nested name")
          const isLazy = (part: string) => lazy.includes(/^[\w$]+/.exec(part)![0])
          const held = parts.filter((part) => !isLazy(part))
          put(
            `const { ${[...(held.length ? [`${key}: { ${held.join(", ")} }`] : []), ...parts.filter(isLazy)].join(", ")} } = ${called}`,
          )
          continue
        }
      } else if (pattern.startsWith("{"))
        throw new LeftError("the page takes the hook's signal apart where it is called")
      if (shape.kind === "split" && library === "qwik")
        throw new LeftError(
          "its promise and its other data are one value in the page, which a Qwik signal cannot put together",
        )
      const name = free()
      const at = get ? get(field ? `this.${name}` : name) : name
      const value =
        shape.kind === "one"
          ? `${at}.${key}`
          : `{ ...${at}.${key}, ${lazy.map((prop) => `${prop}: ${at}.${prop}`).join(", ")} }`
      const arrow = `() => ${value.startsWith("{") ? `(${value})` : value}`
      let own = value
      if (library === "vue" || library === "angular") {
        need(library === "vue" ? "vue" : "@angular/core", "computed")
        own = `computed(${arrow})`
      } else if (library !== "html" && !get && isHandedOn(masked, pattern, from, end)) {
        const hooks = importsIn(text, masked).find(({ bindings }) =>
          bindings.some(({ imported }) => imported === "useMemo"),
        )
        need(hooks?.specifier ?? (library === "preact" ? "preact/hooks" : library), "useMemo")
        own = `useMemo(${arrow}, [${[key, ...lazy].map((prop) => `${at}.${prop}`).join(", ")}])`
      } else if (library === "solid") own = arrow
      else if (library === "svelte") own = `{ get value() { return ${value} } }`
      else if (library === "qwik") {
        const core = importsIn(text, masked).find(({ bindings }) =>
          bindings.some(({ imported }) => imported === "component$"),
        )
        need(core?.specifier ?? "@qwik.dev/core", "useComputed$")
        own = `useComputed$(${arrow})`
      }
      put(`${field ? "private readonly " : "const "}${name} = ${called}\n${written[1]}${plain}${pattern} = ${own}`)
      continue
    }
    if (shape.kind === "same") {
      result.edits.push({ start, end: close + 1, text: called })
      continue
    }
    if (shape.kind === "split")
      throw new LeftError("the page uses a load with a promise as one value; name its data in a const first")
    if (!get) {
      result.edits.push({ start, end: close + 1, text: `${called}.${shape.key}` })
      continue
    }
    const accessor = get("")
    if (!masked.startsWith(accessor, close + 1))
      throw new LeftError("the page hands the hook's signal on; name it in a const first")
    result.edits.push({ start, end: close + 1 + accessor.length, text: `${called}${accessor}.${shape.key}` })
  }
  return result
}

/** Whether a page that renders again shows `name` as one value, which then has to stay the same object: it does more than read its keys. */
function isHandedOn(masked: string, name: string, start: number, end: number): boolean {
  const code = masked.slice(0, start) + masked.slice(end)
  return [...code.matchAll(new RegExp(`(?<![\\w$.])${name.replaceAll("$", "\\$")}(?![\\w$])`, "g"))].some(
    ({ index }) => {
      const after = code.slice(index + name.length)
      return (
        !/^\s*\??\.\s*[\w$]/.test(after) &&
        !(/\}\s*=\s*$/.test(code.slice(0, index)) && /^[ \t]*(?:[;\n]|$)/.test(after))
      )
    },
  )
}

const hasName = (masked: string, name: string): boolean =>
  new RegExp(`(?<![\\w$.])${name.replaceAll("$", "\\$")}(?![\\w$])`).test(masked)

const WIDTH = 110

function readsText(reads: PageRead[], quote: string): string {
  const parts = reads.map(({ name, fn, input, lazy }) => {
    const rest = lazy ? [input ?? "undefined", "{ lazy: true }"] : input === undefined ? [] : [input]
    return `${name}: read(${[fn, ...rest].join(", ").replaceAll(QUOTE, quote)})`
  })
  const line = `export const reads = { ${parts.join(", ")} }`
  return line.length <= WIDTH ? line : `export const reads = {\n${parts.map((part) => `  ${part},\n`).join("")}}`
}

const outsideImports = (text: string, masked: string): string => {
  const blanked = masked.split("")
  for (const { start, end } of importsIn(text, masked)) blanked.fill(" ", start, end)
  return blanked.join("")
}

/** The code with `names` out of its imports where nothing uses them any more, and `needs` in them. */
function withImports(
  text: string,
  jsx: boolean,
  names: ReadonlySet<string>,
  needs: Map<string, Need>,
  around: string,
  style: Style,
): string {
  const masked = mask(text, { jsx })
  const used = identifiers(outsideImports(text, masked) + around)
  const statements = importsIn(text, masked)
  const leaving = new Map<number, Set<string>>()
  for (const { start, bindings } of statements) {
    const gone = bindings.filter(({ local }) => names.has(local) && !used.has(local)).map(({ local }) => local)
    if (gone.length) leaving.set(start, new Set(gone))
  }
  if (!leaving.size && !needs.size) return text
  const indent = indentOf(text)
  const edits = importEdits(text, 0, statements, leaving, needs).map((edit) => {
    const lines = statements.length ? edit.text : styled(edit.text, style)
    return {
      ...edit,
      text: lines.replace(/(^|\n)(?=import )/g, (line, _, at) =>
        at === 0 && line === "" && statements.length ? "" : line + indent,
      ),
    }
  })
  return applyEdits(text, edits)
}

/** `source` with its reads, its entries and the keys of its `meta`, and with each hook line in the shape it had; `like` shows the style of a page that has no script. */
export function editPage(path: string, source: string, edit: PageEdit, like: string): string {
  const { helpers, handlers } = namesOf(edit)
  const calls = hookCallsOf(path, source)
  const ranges = codeOf(path, source)
  checkNames(ranges, helpers, handlers)
  const style = styleOf(...ranges.map(({ text }) => text), like)
  let out = source
  for (const [index, range] of [...ranges.entries()].reverse()) {
    const own = calls.filter((call) => call.range === index)
    if (!own.length) continue
    const { edits, needs, dropped } = hookEdits(range.text, range.masked, own, edit.shape)
    const around = source.slice(0, range.start) + source.slice(range.end)
    const code = withImports(
      applyEdits(range.text, edits),
      range.lang !== "ts",
      dropped,
      needs,
      SFC.test(path) ? around : "",
      style,
    )
    out = out.slice(0, range.start) + code + out.slice(range.end)
  }
  const placed = withMeta(path, out, edit.meta)
  const rest = placed === undefined ? edit : { ...edit, meta: [] }
  return withExports(path, placed ?? out, rest, libraryOf(path, source) ?? edit.library, style)
}

const metaExport = /(?<![\w$.])export\s+const\s+meta\s*(?::[^=]+)?=\s*(?=\{)/

/** The page with `keys` in its `meta`; `undefined` when it exports none. */
function withMeta(path: string, source: string, keys: PageEdit["meta"]): string | undefined {
  if (!keys.length) return undefined
  for (const { start, text, masked } of codeOf(path, source)) {
    const found = metaExport.exec(masked)
    if (!found) {
      if (exportsOf(masked).some(({ name }) => name === "meta"))
        throw new LeftError(`the meta of the page is no literal; write ${keys[0]!.text} into it by hand`)
      continue
    }
    const open = found.index + found[0].length
    const close = closing(masked, open)
    const present = members(masked, open, close).map(
      (part) => /^\s*["']?([\w$]+)/.exec(text.slice(part.start, part.end))?.[1],
    )
    const twice = keys.find(({ key }) => present.includes(key))
    if (twice) throw new LeftError(`meta.${twice.key} is in the page and in the load file; keep one`)
    const { quote } = importStyle(text, importsIn(text, masked))
    const added = insertion(
      text,
      masked,
      open,
      close,
      keys.map((entry) => entry.text.replaceAll(QUOTE, quote)),
    )
    const code = applyEdits(text, [added])
    return source.slice(0, start) + code + source.slice(start + text.length)
  }
  return undefined
}

/** What the page has to import for the reads and the entries. */
function namesOf(edit: PageEdit): { helpers: string[]; handlers: string[] } {
  const inputs = edit.reads.map(({ input }) => input ?? "").join()
  const helpers = [
    ...(edit.reads.length ? ["read"] : []),
    ...["param", "searchParam"].filter((name) => new RegExp(`(?<![\\w$])${name}[(<]`).test(inputs)),
  ]
  const handlers = [
    ...edit.reads.map(({ fn }) => fn),
    ...(edit.entries && "fn" in edit.entries ? [edit.entries.fn] : []),
  ]
  return { helpers, handlers }
}

function checkNames(ranges: ReturnType<typeof codeOf>, helpers: string[], handlers: string[]): void {
  for (const { masked, text } of ranges) {
    const imported = new Map(
      importsIn(text, masked).flatMap(({ specifier, bindings }) =>
        bindings.map(({ local, imported }) => [local, { specifier, imported }] as const),
      ),
    )
    const body = outsideImports(text, masked)
    for (const name of [...helpers, ...handlers]) {
      const found = imported.get(name)
      const from = found?.specifier
      const right = handlers.includes(name) ? /^#server$/ : /^(?:hamur\/app|@hamur\/adapter-[a-z]+)$/
      if (from !== undefined && !right.test(from))
        throw new LeftError(
          `the page imports ${name} from ${from}; rename it, or import it from ${handlers.includes(name) ? "#server" : "hamur/app"}`,
        )
      if (found && found.imported !== name)
        throw new LeftError(`the page imports ${found.imported} of ${from} as ${name}; rename it`)
      if (from === undefined && hasName(body, name)) throw new LeftError(`the page has a ${name} of its own; rename it`)
    }
    if (exportsOf(masked).some(({ name }) => name === "reads"))
      throw new LeftError("the page has reads already; add the data of the load file to them by hand")
    if (helpers.length && hasName(body, "reads")) throw new LeftError("the page has a reads of its own; rename it")
  }
}

const tagOf = (source: string, start: number): string => source.slice(source.lastIndexOf("<script", start), start)
const isModule = (tag: string): boolean => /\s(?:module(?=[\s=>])|context\s*=\s*["']?module)/.test(tag)

/** The Svelte component without `names` in the imports of its instance script, which sees those of the module script and may not import them again. */
function onlyInModule(path: string, source: string, names: string[]): string {
  let out = source
  for (const { start, end, text, masked } of codeOf(path, source).reverse()) {
    if (isModule(tagOf(source, start))) continue
    const statements = importsIn(text, masked)
    const leaving = new Map(
      statements.flatMap((statement) => {
        const gone = statement.bindings.filter(({ local }) => names.includes(local)).map(({ local }) => local)
        return gone.length ? [[statement.start, new Set(gone)] as const] : []
      }),
    )
    const edits = importEdits(text, 0, statements, leaving, new Map()).map((edit) =>
      edit.text === "" ? { ...edit, start: edit.start - /[ \t]*$/.exec(text.slice(0, edit.start))![0].length } : edit,
    )
    out = out.slice(0, start) + applyEdits(text, edits) + out.slice(end)
  }
  return out
}

function withExports(path: string, page: string, edit: PageEdit, library: string | undefined, style: Style): string {
  const svelte = path.endsWith(".svelte")
  const { helpers, handlers } = namesOf(edit)
  const source = svelte ? onlyInModule(path, page, [...helpers, ...handlers]) : page
  const ranges = codeOf(path, source)
  const sfc = SFC.test(path)
  const target = ranges.find(({ start }) => {
    if (!sfc) return true
    const tag = tagOf(source, start)
    return svelte ? isModule(tag) : !/\ssetup(?=[\s=>])/.test(tag)
  })
  const { quote, semicolon } = style
  const needs = new Map<string, Need>()
  const need = (from: string, names: string[]) => {
    const found = needs.get(from) ?? { named: new Map<string, string>() }
    for (const name of names) found.named.set(name, name)
    needs.set(from, found)
  }
  if (helpers.length) need(library ? `@hamur/adapter-${library}` : "hamur/app", helpers)
  if (handlers.length) need("#server", handlers)
  const own = [
    ...(edit.meta.length
      ? [
          `export const meta = { ${edit.meta
            .map(({ text }) => text)
            .join(", ")
            .replaceAll(QUOTE, quote)} }`,
        ]
      : []),
    ...(edit.entries ? [`export const entries = ${"fn" in edit.entries ? edit.entries.fn : edit.entries.list}`] : []),
    ...(edit.reads.length ? [readsText(edit.reads, quote)] : []),
  ].map((text) => text + semicolon)
  if (!own.length) return source
  if (target) {
    const code = withDeclarations(target.text, target.lang !== "ts", own, needs, style)
    return source.slice(0, target.start) + code + source.slice(target.end)
  }
  const typed =
    ranges.some(({ lang }) => lang.startsWith("ts")) || !ranges.length
      ? ` lang="${ranges[0]?.lang === "tsx" ? "tsx" : "ts"}"`
      : ""
  const lines = applyEdits("", importEdits("", 0, [], new Map(), needs))
    .trimEnd()
    .split("\n")
    .filter(Boolean)
    .map((line) => styled(line, style))
  const indent = svelte && !ranges.length ? "  " : indentOf(ranges[0]?.text ?? "")
  const code = [...(lines.length ? [lines.join("\n")] : []), ...own].join("\n\n").replace(/^(?=.)/gm, indent)
  return `<script${svelte ? " module" : ""}${typed}>\n${code}\n</script>\n\n${source}`
}

/** The declarations after the imports of the code, where every page writes them. */
function withDeclarations(text: string, jsx: boolean, own: string[], needs: Map<string, Need>, style: Style): string {
  const code = needs.size ? withImports(text, jsx, new Set(), needs, "", style) : text
  const masked = mask(code, { jsx })
  const last = importsIn(code, masked).at(-1)
  const at = last ? last.end : /^\s*/.exec(code)![0].length
  const block = own.join("\n\n").replace(/^(?=.)/gm, indentOf(text))
  const rest = trimmed(code, { start: at, end: code.length })
  if (!last) return `${code.slice(0, at)}${block.trimStart()}\n\n${indentOf(text)}${code.slice(at)}`
  return `${code.slice(0, at)}\n\n${block}${rest.start === rest.end || /^[ \t]*\r?\n[ \t]*\r?\n/.test(code.slice(at)) ? "" : "\n"}${code.slice(at)}`
}
