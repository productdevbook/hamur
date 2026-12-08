import { extname, posix } from "node:path"
import { applyEdits, closing, findCalls, members, parseImports, type Edit } from "../../build/source-scan.ts"
import { exportsOf, sourceFile, specifierQuotes } from "./engine.ts"
import { capital, code, exported, importedFrom, imports, namesOf, used, withoutImports } from "./next.ts"
import { qwikLinkHref, visible } from "./renames.ts"
import { ENDPOINT_METHODS, lift, routeOf } from "./sveltekit.ts"
import type { FixResult, MigrationRow, MigrationSource, SourceFile } from "./types.ts"

const QWIK = "@hamur/adapter-qwik"
const APP = "hamur/app"
const SERVER = "hamur/server"
const ROUTER = "@qwik.dev/router"
const SPECIFIERS = /^(?:@qwik\.dev\/router(?:\/.*)?|@qwik-router-config|~\/.*)$/
const OWNED = /^(?:@qwik\.dev\/(?:router|core)|@qwik-router-config)(?:\/|$)|^@qwik-router-config$/
const MIGRATE_V2 = "bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2"

const regExp = (name: string): string => name.replace(/\$/g, "\\$")

const PAGE_FILE = /^src\/routes\/(?:(.+)\/)?index\.[jt]sx$/
const LAYOUT_FILE = /^src\/routes\/(?:.+\/)?layout\.[jt]sx$/
const ENDPOINT_FILE = /^src\/routes\/(?:(.+)\/)?index\.[jt]s$/
const MARKDOWN_INDEX = /^src\/routes\/(?:.+\/)?index\.md$/
const PROVIDER = /providerImportSource\s*:\s*(["'])(.+?)\1/
const VITE_CONFIG = /^vite\.config\.[cm]?[jt]s$/
const SCRIPT_EXTENSIONS = [".tsx", ".ts", ".jsx", ".js", ".mts", ".mjs"]

const leaving =
  (at: number) =>
  (reason: string): FixResult => ({ edits: [], left: [{ at, reason }] })

/** A file row of `src/routes/` at its root and below it, `same` when it moves and `manual` when `--write` leaves it. */
function routes(
  name: string,
  hamur: { root: string; below: string },
  options: { note?: string; to?: { root: string; below: string }; transform?: string } = {},
): MigrationRow[] {
  const { note, to, transform } = options
  return (["root", "below"] as const).map((place): MigrationRow => {
    const row: MigrationRow = {
      match: { kind: "file", glob: place === "root" ? `src/routes/${name}` : `src/routes/**/${name}` },
      hamur: code(hamur[place]),
      status: note === undefined ? "same" : "manual",
    }
    if (note !== undefined) row.note = note
    if (to) row.rewrite = { kind: "move", to: to[place] }
    else if (transform) row.rewrite = { kind: "transform", name: transform }
    return row
  })
}

const moveTo = (to: { root: string; below: string }): [{ root: string; below: string }, { to: typeof to }] => [
  to,
  { to },
]

/** The `import` of `name` from `from` that a file holds, with its local name. */
function binding(file: SourceFile, from: string, name: string) {
  for (const statement of parseImports(file.source, file.masked)) {
    if (statement.specifier !== from) continue
    const found = statement.bindings.find((candidate) => candidate.imported === name && candidate.kind === "named")
    if (found) return { statement, local: found.local }
  }
  return undefined
}

/** `<Slot />` of a moved layout becomes `<Outlet />`; a `<Slot name="…">` stays. */
function layoutSlot(file: SourceFile): FixResult {
  const { source, masked } = file
  const found = binding(file, "@qwik.dev/core", "Slot")
  if (!found) return { edits: [], left: [] }
  const { statement, local } = found
  const leave = leaving(statement.start)
  if (!LAYOUT_FILE.test(file.path))
    return leave("`Slot` projects the children of a component; a component of Hamur keeps it")
  const edits: Edit[] = []
  for (const tag of source.matchAll(new RegExp(`<${regExp(local)}\\s*/>`, "g")))
    if (visible(file, tag.index)) edits.push({ start: tag.index, end: tag.index + tag[0].length, text: "<Outlet />" })
  if (!edits.length) return leave("`Slot` with a name or children; render `Outlet` by hand")
  const rest = withoutImports(masked, parseImports(source, masked))
  const remaining = [...rest.matchAll(new RegExp(`(?<![\\w$.])${regExp(local)}(?![\\w$])`, "g"))].length - edits.length
  return {
    edits,
    left: [],
    imports: [{ from: QWIK, name: "Outlet" }],
    unused: remaining > 0 ? [] : [{ at: statement.start, name: local }],
  }
}

/** `~/…` of an import, an `export … from` or an `import()` becomes `#app/…`. */
function tilde(file: SourceFile): FixResult {
  const result: FixResult = { edits: [], left: [] }
  for (const quote of specifierQuotes(file))
    if (file.source.startsWith("~/", quote + 1)) result.edits.push({ start: quote + 1, end: quote + 3, text: "#app/" })
  return result
}

const lines = (text: string): string => text.replace(/[^\n]/g, " ")

/** The whole lines of `start`–`end`, and one blank line after them. */
function statementLines(source: string, start: number, end: number): { start: number; end: number } {
  const from = source.lastIndexOf("\n", start - 1) + 1
  const eol = source.indexOf("\n", end)
  const to = eol === -1 ? source.length : eol + 1
  const blank = /^[ \t]*\r?\n/.exec(source.slice(to))
  const stop = to + (blank?.[0].length ?? 0)
  const first = /^[ \t]*$/.test(source.slice(from, start)) ? from : start
  return {
    start: stop >= source.length && first === from && source.slice(0, from).endsWith("\n\n") ? from - 1 : first,
    end: stop,
  }
}

/** The `routeLoader$` of a page becomes a `GET` handler of `server/pages/`, the page gets `<page>.load.ts` that calls it, and `useX()` reads `useData()`. */
function routeLoader(file: SourceFile): FixResult {
  const { source, masked, path } = file
  const found = binding(file, ROUTER, "routeLoader$")
  const at = found?.statement.start ?? 0
  const leave = leaving(at)
  if (!found) return leave("`routeLoader$` is not imported by name; write the handler by hand")
  const { statement, local } = found
  const folder = PAGE_FILE.exec(path)?.[1]
  if (!PAGE_FILE.test(path))
    return leave("a loader of a layout or of another file; a layout has no `load`, so each page reads its own data")
  const calls = findCalls(masked, [regExp(local)])
  if (calls.length !== 1) return leave("more than one `routeLoader$` in the file; move each to a handler by hand")
  const call = calls[0]!
  const declaration = /(?<![\w$.])export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*$/.exec(
    masked.slice(0, call.start),
  )
  if (!declaration) return leave("`routeLoader$` is not the value of an exported `const`; move it to a handler by hand")
  const name = declaration[1]!
  const page = folder === undefined ? "index" : `${folder}/index`
  const handler = `load${(folder ?? "index")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map(capital)
    .join("")}`
  const serverPath = `server/pages/${page}.ts`
  const derived = `${source.slice(0, call.start)}${lines(source.slice(call.start, call.open + 1))}${source.slice(call.open + 1, call.close)} ${source.slice(call.close + 1)}`
  const lifted = lift(sourceFile(path, derived), name, ["params"], serverPath, OWNED)
  if (typeof lifted === "string") return leave(lifted)
  const edits: Edit[] = []
  const uses = findCalls(masked, [regExp(name)])
  for (const use of uses) {
    if (use.start > declaration.index && use.start < call.close) continue
    if (masked.slice(use.open + 1, use.close).trim() !== "")
      return leave(`\`${name}\` is called with arguments; read the data with \`useData()\` by hand`)
    edits.push({ start: use.start, end: use.close + 1, text: "useData()" })
  }
  const named = [
    ...withoutImports(masked, parseImports(source, masked)).matchAll(
      new RegExp(`(?<![\\w$.])${regExp(name)}(?![\\w$])`, "g"),
    ),
  ]
  const asked = [...masked.matchAll(new RegExp(`resolveValue\\s*\\(\\s*${regExp(name)}\\s*\\)`, "g"))].length
  if (named.length - asked !== uses.length + 1)
    return leave(`\`${name}\` is used other than as \`${name}()\`; read the data with \`useData()\` by hand`)
  let end = call.close + 1
  if (source[end] === ";") end++
  edits.push({ ...statementLines(source, declaration.index, end), text: "" })
  const without = masked.slice(0, declaration.index) + lines(masked.slice(declaration.index, end)) + masked.slice(end)
  const rest = withoutImports(without, parseImports(source, masked))
  const unused: Array<{ at: number; name?: string }> = [{ at: statement.start, name: local }]
  for (const other of parseImports(source, masked)) {
    if (other === statement) continue
    for (const imported of namesOf(source, other))
      if (used(masked.slice(declaration.index, end), imported) && !used(rest, imported))
        unused.push({ at: other.start, name: imported })
  }
  const copied = [...new Set(lifted.copied.map((line) => line.replace(/(from\s*["'])~\//, "$1#app/")))]
  const body = lifted.text.replace(/^(const [\w$]+\s*(?::[^=]+)?=)\s+/, "$1 ").replace(/[\s;]+$/, ";")
  const serverText = `${[`import { defineHandler } from "${SERVER}";`, ...copied].join("\n")}\n\n${body}\n\nexport const ${handler} = defineHandler({ method: "GET", handler: ${name} });\n`
  const loadText = `import type { Load } from "${APP}";\nimport { ${handler} } from "#server";\n\nexport const load = (({ params, query }) => ${handler}({ params, query })) satisfies Load;\n`
  return {
    edits,
    left: [],
    imports: [{ from: QWIK, name: "useData" }],
    unused,
    files: [
      { path: `app/pages/${page}.load.ts`, text: loadText },
      { path: serverPath, text: serverText, door: [handler] },
    ],
  }
}

const HEAD_KEYS: Record<string, string> = { links: "link", scripts: "script", styles: "style" }

/** `export const head = ({ resolveValue }) => …` becomes `useHead(() => …)` at the start of the default component, `resolveValue(useX)` read as `useData().value`. */
function headFunction(file: SourceFile, found: RegExpExecArray, open: number): FixResult {
  const { source, masked } = file
  const leave = leaving(found.index)
  const paramsClose = masked[open] === "(" ? closing(masked, open) : -1
  const arrow = paramsClose === -1 ? undefined : /^\s*=>\s*/.exec(masked.slice(paramsClose + 1))
  if (!arrow) return leave("`head` is not an arrow function written in place; write `useHead(() => …)` by hand")
  const bodyAt = paramsClose + 1 + arrow[0].length
  if (masked[bodyAt] !== "(" && masked[bodyAt] !== "{")
    return leave("the body of `head` is an expression without parentheses; write `useHead(() => …)` by hand")
  const bodyClose = closing(masked, bodyAt)
  if (bodyClose === -1) return leave("`head` is not written in place; write `useHead(() => …)` by hand")
  let end = bodyClose + 1
  if (source[end] === ";") end++
  const params = masked.slice(open + 1, paramsClose).trim()
  let names: string[] = []
  if (params) {
    const destructured = /^\{([^{}]*)\}$/.exec(params)
    if (!destructured) return leave("`head` takes its argument whole; write `useHead(() => …)` by hand")
    names = destructured[1]!
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean)
  }
  const other = names.find((name) => name !== "resolveValue")
  if (other !== undefined)
    return leave(`\`head\` reads \`${other}\` of its argument; write \`useHead(() => …)\` with \`useRoute()\` by hand`)
  const insert = /(?<![\w$.])export\s+default\s+component\$\s*\(\s*(?:async\s*)?\(\s*\)\s*=>\s*\{/.exec(masked)
  if (!insert) return leave("the default export is not `component$(() => { … })`; write `useHead(() => …)` by hand")
  const edits: Edit[] = []
  const reads = findCalls(masked.slice(bodyAt, bodyClose + 1), ["resolveValue"])
  if (reads.length) {
    const loaders = binding(file, ROUTER, "routeLoader$")
    if (!loaders || findCalls(masked, [regExp(loaders.local)]).length !== 1)
      return leave("`resolveValue` reads a loader, and the file has not exactly one `routeLoader$`; write it by hand")
    for (const read of reads) {
      if (!/^\s*[A-Za-z_$][\w$]*\s*$/.test(masked.slice(bodyAt + read.open + 1, bodyAt + read.close)))
        return leave("`resolveValue` is called with more than a loader; write `useHead(() => …)` by hand")
      edits.push({ start: bodyAt + read.start, end: bodyAt + read.close + 1, text: "headData.value" })
    }
  }
  const body = applyEdits(
    source.slice(bodyAt, bodyClose + 1),
    edits.map((edit) => ({ ...edit, start: edit.start - bodyAt, end: edit.end - bodyAt })),
  )
  const at = insert.index + insert[0].length
  const text = `${reads.length ? "\n  const headData = useData();" : ""}\n  useHead(() => ${body});`
  const unused: Array<{ at: number; name?: string }> = []
  const annotation = /^\s*:\s*([A-Za-z_$][\w$]*)/.exec(masked.slice(found.index + found[0].indexOf("head") + 4))?.[1]
  if (annotation) {
    const rest = withoutImports(
      masked.slice(0, found.index) + lines(masked.slice(found.index, end)) + masked.slice(end),
      parseImports(source, masked),
    )
    for (const statement of parseImports(source, masked))
      if (namesOf(source, statement).includes(annotation) && !used(rest, annotation))
        unused.push({ at: statement.start, name: annotation })
  }
  return {
    edits: [
      { ...statementLines(source, found.index, end), text: "" },
      { start: at, end: at, text },
    ],
    left: [],
    imports: [{ from: QWIK, name: "useHead" }, ...(reads.length ? [{ from: QWIK, name: "useData" }] : [])],
    unused,
  }
}

/** The object `export const head` becomes `export const meta = { head: { … } }`, `links`, `scripts` and `styles` renamed. */
function head(file: SourceFile): FixResult {
  const { source, masked, path } = file
  const found = /(?<![\w$.])export\s+const\s+head\s*(?::[^=]+)?=\s*/.exec(masked)
  const leave = leaving(found?.index ?? 0)
  if (!found) return leave("`head` is not a `const` written in place; write `meta.head` by hand")
  if (!PAGE_FILE.test(path)) return leave("a layout has no `meta`; write `useHead` in the layout by hand")
  const open = found.index + found[0].length
  if (masked[open] !== "{") return headFunction(file, found, open)
  if (exportsOf(masked).some((entry) => entry.name === "meta"))
    return leave("the file already exports `meta`; add `head` to it by hand")
  const close = closing(masked, open)
  if (close === -1) return leave("`head` is not an object written in place; write `meta.head` by hand")
  const edits: Edit[] = [
    { start: found.index, end: open, text: "export const meta = { head: " },
    { start: close + 1, end: close + 1, text: " }" },
  ]
  for (const member of members(masked, open, close)) {
    const key = /^\s*([A-Za-z_$][\w$]*)\s*:/.exec(masked.slice(member.start, member.end))
    if (!key) return leave("`head` has a spread or a computed key; write `meta.head` by hand")
    if (key[1] === "frontmatter") return leave("`frontmatter` of `head` has no counterpart; remove it by hand")
    const to = HEAD_KEYS[key[1]!]
    if (to) {
      const start = member.start + key[0].indexOf(key[1]!)
      edits.push({ start, end: start + key[1]!.length, text: to })
    }
  }
  const unused: Array<{ at: number; name?: string }> = []
  const annotation = /^\s*:\s*([A-Za-z_$][\w$]*)/.exec(masked.slice(found.index + found[0].indexOf("head") + 4))?.[1]
  if (annotation) {
    const rest = withoutImports(
      masked.slice(0, found.index) + lines(masked.slice(found.index, open)) + masked.slice(open),
      parseImports(source, masked),
    )
    for (const statement of parseImports(source, masked))
      if (namesOf(source, statement).includes(annotation) && !used(rest, annotation))
        unused.push({ at: statement.start, name: annotation })
  }
  return { edits, left: [], unused }
}

const BOOLEAN = /^(?:true|false)$/

/** The members of the object literal at `open`, each with its key and the offset and text of its value. */
function entriesAt(masked: string, source: string, open: number) {
  const close = closing(masked, open)
  return members(masked, open, close).flatMap((member) => {
    const key = /^\s*([A-Za-z_$][\w$]*)\s*:\s*/.exec(masked.slice(member.start, member.end))
    if (!key) return []
    const at = member.start + key[0].length
    return [{ key: key[1]!, at, text: source.slice(at, member.end).trim() }]
  })
}

/** `mdx` and `mdxPlugins` of `qwikRouter({ … })` in `vite.config.*` become `markdown.remarkPlugins`, `markdown.rehypePlugins` and `markdown.headingLinks` of a new `hamur.config.ts`. */
function mdxOptions(file: SourceFile): FixResult {
  const { source, masked } = file
  const found = binding(file, "@qwik.dev/router/vite", "qwikRouter")
  if (!found) return { edits: [], left: [] }
  const leave = leaving(found.statement.start)
  const call = findCalls(masked, [regExp(found.local)])[0]
  const options = call ? call.open + 1 + masked.slice(call.open + 1, call.close).search(/\S|$/) : -1
  if (!call || masked[options] !== "{") return { edits: [], left: [] }
  const mdx = entriesAt(masked, source, options).find((entry) => entry.key === "mdx")
  if (!mdx) return { edits: [], left: [] }
  if (!mdx.text.startsWith("{")) return leave("`mdx` is not an object written in place; write `markdown` by hand")
  const lists: Record<string, string> = {}
  const flags: Record<string, boolean> = {}
  for (const entry of entriesAt(masked, source, mdx.at)) {
    if (entry.key === "remarkPlugins" || entry.key === "rehypePlugins") {
      if (!entry.text.startsWith("["))
        return leave(`\`${entry.key}\` is not an array written in place; write \`markdown.${entry.key}\` by hand`)
      lists[entry.key] = source.slice(entry.at + 1, closing(masked, entry.at)).trim()
    } else if (entry.key === "mdxPlugins") {
      if (!entry.text.startsWith("{"))
        return leave("`mdxPlugins` is not an object written in place; write `markdown` by hand")
      for (const flag of entriesAt(masked, source, entry.at)) {
        if (!BOOLEAN.test(flag.text))
          return leave(`\`${flag.key}\` is not \`true\` or \`false\`; write \`markdown\` by hand`)
        flags[flag.key] = flag.text === "true"
      }
    } else if (entry.key !== "providerImportSource")
      return leave(`\`mdx.${entry.key}\` has no counterpart; write \`markdown\` by hand`)
  }
  if (flags.rehypeSyntaxHighlight)
    return leave(
      "`rehypeSyntaxHighlight` has no counterpart; add `@shikijs/rehype` to `markdown.rehypePlugins` by hand",
    )
  const copied: string[] = []
  for (const text of Object.values(lists))
    for (const statement of parseImports(source, masked)) {
      if (!namesOf(source, statement).some((name) => used(text, name))) continue
      if (statement.specifier.startsWith("."))
        return leave(`a plugin is imported from \`${statement.specifier}\`; write \`markdown\` by hand`)
      const written = source.slice(statement.start, statement.end)
      if (!copied.includes(written)) copied.push(written)
    }
  const remark = [...(flags.remarkGfm ? ["remarkGfm"] : []), ...(lists.remarkPlugins ? [lists.remarkPlugins] : [])]
  const body = [
    ...(remark.length ? [`    remarkPlugins: [${remark.join(", ")}],`] : []),
    ...(lists.rehypePlugins ? [`    rehypePlugins: [${lists.rehypePlugins}],`] : []),
    ...(flags.rehypeAutolinkHeadings ? ['    headingLinks: "prepend",'] : []),
  ]
  if (!body.length) return { edits: [], left: [] }
  const imports = [
    'import { defineConfig } from "hamur";',
    ...(flags.remarkGfm ? ['import remarkGfm from "remark-gfm";'] : []),
    ...copied,
  ]
  const text = `${imports.join("\n")}\n\nexport default defineConfig({\n  framework: "qwik",\n  markdown: {\n${body.join("\n")}\n  },\n});\n`
  return { edits: [], left: [], files: [{ path: "hamur.config.ts", text }] }
}

/** Each exported `onGet`, `onPost`, … of an `index.ts` of `src/routes/` becomes a raw handler of `server/routes/`; `json(status, data)` is the response. */
function endpoint(file: SourceFile): FixResult {
  const found = ENDPOINT_FILE.exec(file.path)
  const leave = leaving(0)
  if (!found)
    return leave("not the endpoint of a folder of `src/routes/`; write `defineHandler({ route, raw: true })` by hand")
  const folder = found[1] ?? ""
  const read = routeOf(folder)
  if (typeof read === "string") return leave(read)
  const { route, words } = read
  const names = exportsOf(file.masked).map((entry) => entry.name)
  if (names.includes("onRequest")) return leave('exports `onRequest`; write a handler with `method: "*"` by hand')
  const methods = ENDPOINT_METHODS.filter((method) => names.includes(`on${capital(method.toLowerCase())}`))
  if (!methods.length)
    return leave("exports none of `onGet`, `onPost`, `onPut`, `onPatch`, `onDelete`, `onHead` and `onOptions`")
  const serverPath = `server/routes/${folder || "index"}.ts`
  const copied = new Set<string>()
  const parts: string[] = []
  const door: string[] = []
  for (const method of methods) {
    const exportName = `on${capital(method.toLowerCase())}`
    const lifted = lift(file, exportName, ["params", "query", "url", "json"], serverPath, OWNED)
    if (typeof lifted === "string") return leave(`\`${exportName}\` ${lifted}`)
    for (const line of lifted.copied) copied.add(line.replace(/(from\s*["'])~\//, "$1#app/"))
    const name = `${method.toLowerCase()}${words.map(capital).join("") || "Index"}`
    door.push(name)
    parts.push(
      `${lifted.text}\n\nexport const ${name} = defineHandler({\n  route: ${JSON.stringify(`/${route.join("/")}`)},\n  method: "${method}",\n  raw: true,\n  handler: async (_, { event }) => {\n    let response: Response | undefined;\n    await ${exportName}({\n      params: event.params,\n      url: event.url,\n      query: event.url.searchParams,\n      json: (status, data) => {\n        response = Response.json(data, { status });\n      },\n    });\n    return response ?? new Response(null, { status: 204 });\n  },\n});\n`,
    )
  }
  const text = `${[`import { defineHandler } from "${SERVER}";`, ...copied].join("\n")}\n\n${parts.join("\n")}`
  return { edits: [], left: [], files: [{ path: serverPath, text, door }] }
}

/** The file that `mdx.providerImportSource` of `vite.config.*` names, as a path of the app. */
function providerFile(paths: ReadonlySet<string>, texts: ReadonlyMap<string, string>): string | undefined {
  for (const [path, text] of texts) {
    if (!VITE_CONFIG.test(path)) continue
    const specifier = PROVIDER.exec(text)?.[2]
    if (specifier === undefined) continue
    const base = specifier.startsWith("~/") ? posix.join("src", specifier.slice(2)) : posix.normalize(specifier)
    for (const candidate of [base, ...SCRIPT_EXTENSIONS.flatMap((ext) => [`${base}${ext}`, `${base}/index${ext}`])])
      if (paths.has(candidate)) return candidate
  }
  return undefined
}

const FENCE = /^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1[^\n]*$/gm
const hasMdx = (text: string): boolean => {
  const prose = text.replace(FENCE, "").replace(/`[^`\n]*`/g, "")
  return /^(?:import|export)\s/m.test(prose) || /<\/?[A-Za-z][^>]*>/.test(prose)
}

const place: NonNullable<MigrationSource["place"]> = (path, to, paths, texts) => {
  if (to?.endsWith("/index.md") && MARKDOWN_INDEX.test(path) && hasMdx(texts.get(path) ?? ""))
    return { to: to.replace(/\.md$/, ".mdx") }
  if (to !== undefined && path === providerFile(paths, texts)) return { to: `app/mdx-components${extname(path)}` }
  return undefined
}

const ROOT_TEXT = "the root component of Qwik Router; `app/app.tsx` keeps its body around `<Outlet />`"

const removed = (name: string): MigrationRow[] =>
  imports(ROUTER, [{ name, status: "same", hamur: "–", note: "removed: Hamur renders the document" }])

/** What a Qwik Router 2 app uses, and its Hamur equivalent. `apps/web/content/15.10-migrating-from-qwik-city.md` agrees row by row (`qwik-city.test.ts`). */
export const qwikCity: MigrationSource = {
  id: "qwik-city",
  name: "Qwik City",
  config: [],
  packages: [ROUTER],
  dirs: ["src", "public", "adapters", "vite.config.ts", "vite.config.mts", "vite.config.js", "vite.config.mjs"],
  skip: ["node_modules", "/dist", "/server", "/tmp"],
  extensions: [".md", ".mdx", ".css"],
  assets: {
    extensions: [".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".svg", ".ico", ".woff", ".woff2", ".ttf", ".mp4"],
    to: (path) => (path.startsWith("src/") ? `app/${path.slice("src/".length)}` : undefined),
  },
  older: {
    packages: ["@builder.io/qwik-city"],
    message: (dir) =>
      `${dir} is a Qwik 1 app (@builder.io/qwik-city); move it to Qwik 2 first with ${MIGRATE_V2}, then run hamur migrate qwik-city again`,
  },
  missing: (dir) => `${dir} has no "@qwik.dev/router" in package.json; is it a Qwik Router app?`,
  specifiers: SPECIFIERS,
  place,
  rows: [
    ...routes("index.{tsx,jsx}", ...moveTo({ root: "app/pages/index.{ext}", below: "app/pages/{path}/index.{ext}" })),
    ...routes("index.mdx", ...moveTo({ root: "app/pages/index.mdx", below: "app/pages/{path}/index.mdx" })),
    ...routes("index.md", ...moveTo({ root: "app/pages/index.md", below: "app/pages/{path}/index.md" })),
    ...routes(
      "layout-*.{tsx,jsx}",
      { root: "app/layouts/<name>.tsx", below: "app/layouts/<name>.tsx" },
      {
        note: "a named layout is `app/layouts/<name>.tsx` and `meta.layout` of the pages that use it; move it by hand",
      },
    ),
    ...routes(
      "index@*.{tsx,jsx}",
      { root: "app/layouts/<name>.tsx", below: "app/layouts/<name>.tsx" },
      { note: "a page that names its layout with `@` is `meta.layout` of the page; move it by hand" },
    ),
    ...routes(
      "layout.{tsx,jsx}",
      ...moveTo({ root: "app/layouts/default.{ext}", below: "app/pages/{path}/_template.{ext}" }),
    ),
    ...routes("menu.md", ...moveTo({ root: "app/content/menus/index.md", below: "app/content/menus/{path}.md" })),
    ...routes(
      "plugin*.{ts,tsx,js}",
      { root: "defineRouteMiddleware", below: "defineRouteMiddleware" },
      {
        note: "`onRequest`, `onGet` and `onPost` of a plugin are a route middleware, or `defineHandler({ route, raw: true })` for an endpoint",
      },
    ),
    ...routes(
      "index.{ts,js}",
      { root: "defineHandler({ route, raw: true })", below: "defineHandler({ route, raw: true })" },
      { transform: "endpoint" },
    ),
    {
      match: { kind: "file", glob: "src/routes/**" },
      hamur: code("app/pages/{path}"),
      status: "same",
      rewrite: { kind: "move", to: "app/pages/{path}" },
    },
    ...["tsx", "jsx"].map((ext): MigrationRow => ({
      match: { kind: "file", glob: `src/root.${ext}` },
      hamur: code(`app/app.${ext}`),
      status: "manual",
      note: `${ROOT_TEXT}; then delete src/root.${ext}`,
    })),
    {
      match: { kind: "file", glob: "src/entry.*" },
      hamur: code("delete src/{unnumbered}"),
      status: "same",
      note: "removed: the core renders",
      rewrite: { kind: "delete" },
    },
    {
      match: { kind: "file", glob: "src/**" },
      hamur: code("app/{path}"),
      status: "same",
      rewrite: { kind: "move", to: "app/{path}" },
    },
    {
      match: { kind: "file", glob: "adapters/static/vite.config.*" },
      hamur: `${code('preset: "static"')}, ${code("site.url")}, ${code("prerender")}`,
      status: "manual",
      note: "`staticAdapter({ origin })` is the `static` preset, `site.url` and a `prerender` list",
    },
    {
      match: { kind: "import", from: "@qwik.dev/core", name: "Slot" },
      hamur: importedFrom("Outlet", QWIK),
      status: "same",
      rewrite: { kind: "transform", name: "layoutSlot" },
    },
    ...imports(ROUTER, [
      {
        name: "routeLoader$",
        hamur: `${code('defineHandler({ method: "GET" })')}, ${code("useData")}`,
        status: "same",
        rewrite: { kind: "transform", name: "routeLoader" },
      },
      ...["routeAction$", "globalAction$", "zod$", "valibot$", "validator$"].map((name) => ({
        name,
        hamur: `${code("defineHandler")}, ${code("Form")}`,
        status: "manual" as const,
        note: "a handler exported from `server/index.ts`, posted to with `Form action={fn}` or called with `useAction(fn)`",
      })),
      {
        name: "server$",
        hamur: code("defineHandler"),
        status: "manual",
        note: "a handler exported through `server/index.ts` and called through `#server`",
      },
      {
        name: "useLocation",
        hamur: importedFrom("useRoute", QWIK),
        status: "manual",
        note: '`url.pathname` is `path`, `params` is the same and `isNavigating` is `useNavigation().state !== "idle"`',
      },
      {
        name: "useNavigate",
        hamur: importedFrom("useRouter", QWIK),
        status: "manual",
        note: "`useRouter().navigate`",
      },
      {
        name: "Link",
        hamur: importedFrom("Link", QWIK),
        status: "same",
        rewrite: { kind: "import", from: QWIK },
      },
      {
        name: "Form",
        hamur: importedFrom("Form", QWIK),
        status: "manual",
        note: "its `action` is a handler, not a `routeAction$`",
        rewrite: { kind: "import", from: QWIK },
      },
      {
        name: "useDocumentHead",
        hamur: "–",
        status: "same",
        note: "removed: the core writes the head",
      },
      {
        name: "RouterHead",
        hamur: "–",
        status: "same",
        note: "removed: the core writes the head",
      },
      {
        name: "useContent",
        hamur: `${code("useMarkdownPage()")} (${code(QWIK)})`,
        status: "manual",
        note: "`headings` is the same and `menu` is a `.md` import of the folder's `menu.md`",
      },
      {
        name: "ErrorBoundary",
        hamur: importedFrom("ErrorBoundary", QWIK),
        status: "manual",
        note: "check its props against the `ErrorBoundary` of the adapter",
      },
      {
        name: "usePreventNavigate$",
        hamur: importedFrom("usePreventNavigate", QWIK),
        status: "manual",
        note: "its callback is a QRL",
      },
    ]),
    ...["useQwikRouter", "QwikRouterProvider", "RouterOutlet", "ServiceWorkerRegister"].flatMap(removed),
    ...imports(ROUTER, [
      { name: "DocumentHead", status: "same", hamur: "–", note: "removed with the `head` it types" },
      { name: "RequestHandler", status: "same", hamur: "–", note: "removed with the handler it types" },
    ]),
    ...imports(ROUTER, [
      {
        name: "QwikRouterMockProvider",
        hamur: code("@hamur/test-utils"),
        status: "manual",
        note: "the mock provider of the router is replaced by the test utilities of Hamur",
      },
    ]),
    ...exported([
      {
        name: "head",
        hamur: code("meta.head"),
        status: "manual",
        note: "an object becomes `meta.head`; a function becomes `useHead(() => …)` in the component",
        transform: "head",
        files: /^src\/routes\//,
      },
    ]),
    {
      match: { kind: "import", from: "~", below: true },
      hamur: code("#app/…"),
      status: "same",
      rewrite: { kind: "transform", name: "rename:tilde" },
    },
    {
      match: { kind: "dependency", name: ROUTER },
      hamur: `${code(QWIK)}, ${code("hamur")}`,
      status: "same",
      note: `${code(`bun remove ${ROUTER} vite`)}, then ${code(`bun add hamur ${QWIK}`)}; with an \`.mdx\` file ${code("bun add -d @mdx-js/mdx")}`,
    },
    {
      match: { kind: "dependency", name: "vite" },
      hamur: "–",
      status: "same",
      note: "removed: the adapter compiles",
    },
    {
      match: { kind: "import", from: "@qwik.dev/router/vite", name: "qwikRouter" },
      hamur: "–",
      status: "same",
      note: "removed: the adapter compiles; its `mdx` plugins are written to a new `hamur.config.ts`",
      rewrite: { kind: "transform", name: "mdxOptions" },
    },
    {
      match: { kind: "import", from: "@qwik.dev/core/optimizer", name: "qwikVite" },
      hamur: "–",
      status: "same",
      note: "removed: the adapter compiles",
    },
    {
      match: { kind: "import", from: "vite-tsconfig-paths" },
      hamur: "–",
      status: "same",
      note: "removed: `imports` of package.json resolves",
    },
    {
      match: { kind: "import", from: "@tailwindcss/vite" },
      hamur: `${code("@hamur/tailwind")} in ${code("modules")}`,
      status: "manual",
      note: "add the module to `modules` and remove the plugin",
    },
    {
      match: { kind: "import", from: "vite-plugin-node-polyfills", name: "nodePolyfills" },
      hamur: "–",
      status: "none",
      note: "a client import of a Node built-in is an error of the build; remove the plugin",
    },
    ...["mdx.remarkPlugins", "mdx.rehypePlugins", "mdxPlugins"].map((key): MigrationRow => ({
      match: { kind: "config", key },
      hamur: `${code("markdown.remarkPlugins")}, ${code("markdown.rehypePlugins")}`,
      status: "manual",
      note: "MDX runs the plugins of `markdown`; `remarkGfm` is `remark-gfm` listed there and `rehypeAutolinkHeadings` is `markdown.headingLinks`",
    })),
  ],
  transforms: { layoutSlot, routeLoader, head, endpoint, mdxOptions },
  renames: { tilde, linkHref: qwikLinkHref },
}
