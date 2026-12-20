import { afterAll, expect, test } from "bun:test"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, relative, resolve, sep } from "node:path"
import { trustedAttribute, trustedHTML, trustedScript, trustedScriptURL, trustedTypesWarning } from "./trusted.ts"

const HAMUR = resolve(import.meta.dir, "../..")
const PACKAGES = resolve(HAMUR, "..")
const REPO = resolve(PACKAGES, "..")
const TRUSTED = join(import.meta.dir, "trusted.ts")
const ADAPTERS = ["react", "preact", "vue", "svelte", "solid", "html"]

const isTest = (file: string) => /\.test\.[a-z]+$/.test(file) || relative(PACKAGES, file).split(sep).includes("test")
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|^\s*import\s+)["'](\.{1,2}\/[^"']+)["']/gm

function resolveRelative(from: string, specifier: string): string | undefined {
  const base = resolve(dirname(from), specifier)
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")])
    if (statSync(candidate, { throwIfNoEntry: false })?.isFile()) return candidate
  return undefined
}

/** `entries` and every file they import by a relative path, transitively, kept inside `within`. */
function closure(entries: string[], within: string): string[] {
  const seen = new Set<string>()
  const queue = [...entries]
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file) || !file.startsWith(within + sep) || isTest(file)) continue
    seen.add(file)
    for (const [, specifier] of readFileSync(file, "utf8").matchAll(SPECIFIER)) {
      const target = resolveRelative(file, specifier!)
      if (target) queue.push(target)
    }
  }
  return [...seen]
}

const sourcesIn = (dir: string) =>
  readdirSync(dir)
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => join(dir, name))
    .filter((file) => !isTest(file))

/** The client sources the scan reads. */
function clientSources(): string[] {
  const src = join(HAMUR, "src")
  const files = [
    ...sourcesIn(join(src, "app")),
    ...sourcesIn(join(src, "adapter")),
    ...closure([join(src, "runtime/client.ts"), join(src, "runtime/overlay.ts")], join(src, "runtime")),
  ]
  for (const library of ADAPTERS) {
    const root = join(PACKAGES, `adapter-${library}`, "src")
    files.push(...closure([join(root, "runtime/client.ts"), join(root, "runtime/component-client.ts")], root))
  }
  return [...new Set(files)].sort()
}

const lineAt = (text: string, index: number) => text.slice(0, index).split("\n").length
const valueAfter = (text: string, index: number) => text.slice(index).trimStart()
const isStringLiteral = (text: string) => /^(?:"[^"]*"|'[^']*'|`[^`$]*`)$/.test(text)
const SCRIPT_URL_OR_HTML_ATTRIBUTE = (name: string) => {
  const lower = name.toLowerCase()
  return lower === "src" || lower === "srcdoc" || lower.startsWith("on")
}

/** Every write of a string to a Trusted Types sink in `text` that does not go through the `hamur` policy, as `file:line: what`. */
function scanSource(file: string, text: string): string[] {
  const problems: string[] = []
  const report = (index: number, what: string) => problems.push(`${file}:${lineAt(text, index)}: ${what}`)

  for (const match of text.matchAll(/\.(innerHTML|outerHTML|srcdoc)\s*\+?=(?!=)/g)) {
    if (!valueAfter(text, match.index! + match[0].length).startsWith("trustedHTML("))
      report(match.index!, `.${match[1]} is written without trustedHTML()`)
  }
  for (const match of text.matchAll(/\b(insertAdjacentHTML|document\.write(?:ln)?)\(/g)) {
    const call = text.slice(match.index! + match[0].length, text.indexOf(")", match.index! + match[0].length) + 1)
    if (!/\btrustedHTML\(/.test(call)) report(match.index!, `${match[1]}() is called without trustedHTML()`)
  }
  for (const match of text.matchAll(/\.src\s*\+?=(?!=)/g)) {
    if (!valueAfter(text, match.index! + match[0].length).startsWith("trustedScriptURL("))
      report(match.index!, ".src is written without trustedScriptURL()")
  }
  for (const match of text.matchAll(/\.setAttribute\(\s*([^,()]+?)\s*,/g)) {
    const name = match[1]!
    const literal = isStringLiteral(name)
    const guarded = literal ? SCRIPT_URL_OR_HTML_ATTRIBUTE(name.slice(1, -1)) : !/^[A-Z][A-Z0-9_]*$/.test(name)
    if (guarded && !valueAfter(text, match.index! + match[0].length).startsWith("trustedAttribute("))
      report(match.index!, `setAttribute(${name}) is written without trustedAttribute()`)
  }
  const scripts = new Set<string>()
  for (const match of text.matchAll(/\b(\w+)\s*=\s*document\.createElement\(\s*([^)]*?)\s*\)/g)) {
    const tag = match[2]!
    if (!isStringLiteral(tag) || tag.slice(1, -1).toLowerCase() === "script") scripts.add(match[1]!)
  }
  for (const match of text.matchAll(/\b(\w+)\.(text|textContent|innerText)\s*=(?!=)([^;\n]*)/g)) {
    if (scripts.has(match[1]!) && !/\btrustedScript\(/.test(match[3]!))
      report(match.index!, `script .${match[2]} is written without trustedScript()`)
  }
  return problems
}

/** A key and its target, or for a `*` key each file its target matches and no other key names; none for a key set to `null`. */
function expandPattern(exports: Record<string, string | null>, key: string, value: string | null): [string, string][] {
  if (value === null) return []
  if (!key.includes("*")) return [[key, value]]
  const at = value.lastIndexOf("/")
  const [head, tail] = value.slice(at + 1).split("*") as [string, string]
  return readdirSync(resolve(HAMUR, value.slice(0, at)))
    .filter((file) => file.startsWith(head) && file.endsWith(tail) && !/\.test\.[jt]sx?$/.test(file))
    .map((file): [string, string] => {
      const stem = file.slice(head.length, file.length - tail.length)
      return [key.replace("*", stem), value.replace("*", stem)]
    })
    .filter(([name]) => !(name in exports))
}

/** The public entries of `hamur` that re-export an export of `trusted.ts`, directly or through `export … from` chains. */
function publicTrustedExports(): string[] {
  const exports = JSON.parse(readFileSync(join(HAMUR, "package.json"), "utf8")).exports as Record<string, string | null>
  const problems: string[] = []
  for (const [entry, path] of Object.entries(exports).flatMap(([key, value]) => expandPattern(exports, key, value))) {
    const seen = new Set<string>()
    const queue = [resolve(HAMUR, path)]
    while (queue.length) {
      const file = queue.pop()!
      if (seen.has(file)) continue
      seen.add(file)
      const text = readFileSync(file, "utf8")
      for (const match of text.matchAll(
        /\bexport\s+(?:type\s+)?(?:\*|\{[^}]*\})\s*from\s*["'](\.{1,2}\/[^"']+)["']/g,
      )) {
        const target = resolveRelative(file, match[1]!)
        if (target === TRUSTED)
          problems.push(
            `hamur/${entry.replace(/^\.\/?/, "")} (${relative(REPO, file)}:${lineAt(text, match.index!)}) re-exports src/app/trusted.ts`,
          )
        else if (target) queue.push(target)
      }
      if (
        file !== TRUSTED &&
        /from\s*["'][^"']*\/trusted(?:\.ts)?["']/.test(text) &&
        /\bexport\s*\{[^}]*\btrusted(?:HTML|Script|ScriptURL|Attribute)\b[^}]*\}/.test(text)
      ) {
        problems.push(`hamur/${entry.replace(/^\.\/?/, "")} (${relative(REPO, file)}) re-exports a trusted.ts function`)
      }
    }
  }
  return problems
}

const dirs: string[] = []
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true })
})

async function bundleTrusted(on: boolean, minify = false): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-trusted-"))
  dirs.push(dir)
  const result = await Bun.build({
    entrypoints: [TRUSTED],
    outdir: dir,
    target: "browser",
    minify: minify ? { syntax: true } : false,
    define: { "import.meta.trustedTypes": String(on) },
  })
  expect(result.success).toBe(true)
  return join(dir, "trusted.js")
}

type Kind = "html" | "script" | "url"
type TrustedModule = typeof import("./trusted.ts")

/** A browser whose `trustedTypes.createPolicy` records each policy and tags what its rules return with their kind. */
function installPolicyFactory(): string[] {
  const policies: string[] = []
  const factory = {
    createPolicy(
      name: string,
      rules: {
        createHTML(value: string): string
        createScript(value: string): string
        createScriptURL(value: string): string
      },
    ) {
      policies.push(name)
      return {
        createHTML: (value: string) => ({ kind: "html" as Kind, value: rules.createHTML(value) }),
        createScript: (value: string) => ({ kind: "script" as Kind, value: rules.createScript(value) }),
        createScriptURL: (value: string) => ({ kind: "url" as Kind, value: rules.createScriptURL(value) }),
      }
    },
  }
  Object.assign(globalThis, { trustedTypes: factory })
  return policies
}

test("without import.meta.trustedTypes every function returns its string", () => {
  expect(trustedHTML("<p>a</p>")).toBe("<p>a</p>")
  expect(trustedScript("window.a = 1")).toBe("window.a = 1")
  expect(trustedScriptURL("/a.js")).toBe("/a.js")
  expect(trustedAttribute("script", "src", "/a.js")).toBe("/a.js")
  expect(trustedAttribute("body", "onload", "go()")).toBe("go()")
})

test("trustedAttribute picks the kind by the browser's attribute table, an on* name only for a real event handler, through one policy named hamur", async () => {
  const module = (await import(await bundleTrusted(true))) as TrustedModule
  const policies = installPolicyFactory()
  Object.assign(globalThis, {
    document: {
      createElement: (tag: string) => (tag === "body" ? { onload: null, onclick: null } : { onclick: null }),
    },
  })
  try {
    expect(module.trustedAttribute("body", "one", "1")).toBe("1")
    expect(module.trustedAttribute("html", "only", "x")).toBe("x")
    expect(module.trustedAttribute("body", "on", "x")).toBe("x")
    expect(module.trustedAttribute("body", "on-load", "x")).toBe("x")
    expect(module.trustedAttribute("div", "onfoo", "x")).toBe("x")
    expect(module.trustedAttribute("body", "onload", "go()")).toEqual({ kind: "script", value: "go()" } as never)
    expect(module.trustedAttribute("html", "ONCLICK", "go()")).toEqual({ kind: "script", value: "go()" } as never)
    expect(module.trustedAttribute("SCRIPT", "Src", "/a.js")).toEqual({ kind: "url", value: "/a.js" } as never)
    expect(module.trustedAttribute("iframe", "srcdoc", "<p>a</p>")).toEqual({
      kind: "html",
      value: "<p>a</p>",
    } as never)
    expect(module.trustedAttribute("img", "src", "/a.png")).toBe("/a.png")
    expect(module.trustedAttribute("div", "srcdoc", "<p>a</p>")).toBe("<p>a</p>")
    expect(module.trustedAttribute("script", "type", "module")).toBe("module")
    expect(module.trustedAttribute("link", "href", "/a.css")).toBe("/a.css")
    expect(module.trustedHTML("<b>")).toEqual({ kind: "html", value: "<b>" } as never)
    expect(module.trustedScript("a()")).toEqual({ kind: "script", value: "a()" } as never)
    expect(module.trustedScriptURL("/b.js")).toEqual({ kind: "url", value: "/b.js" } as never)
  } finally {
    delete (globalThis as { trustedTypes?: unknown }).trustedTypes
    delete (globalThis as { document?: unknown }).document
  }
  expect(policies).toEqual(["hamur"])
})

test("a browser without trustedTypes gets the string back with the define on", async () => {
  const module = (await import(await bundleTrusted(true))) as TrustedModule
  expect(module.trustedHTML("<p>a</p>")).toBe("<p>a</p>")
  expect(module.trustedAttribute("script", "src", "/a.js")).toBe("/a.js")
  expect(module.trustedAttribute("body", "onload", "go()")).toBe("go()")
})

test("with the define false the bundle holds no createPolicy", async () => {
  expect(readFileSync(await bundleTrusted(false, true), "utf8")).not.toContain("createPolicy")
  expect(readFileSync(await bundleTrusted(true, true), "utf8")).toContain("createPolicy")
})

test("no client source writes a string to a Trusted Types sink outside the hamur policy", () => {
  const files = clientSources()
  expect(files).toContain(join(PACKAGES, "adapter-html/src/runtime/client.ts"))
  expect(files).toContain(join(HAMUR, "src/runtime/overlay.ts"))
  expect(files).toContain(join(HAMUR, "src/app/head.ts"))
  const problems = files.flatMap((file) => scanSource(relative(REPO, file), readFileSync(file, "utf8")))
  expect(problems).toEqual([])
})

test("no public entry of hamur re-exports trusted.ts", () => {
  expect(publicTrustedExports()).toEqual([])
})

const BARE_WRITES = `const el = document.createElement("script");
const tag = document.createElement(name);
root.innerHTML = html;
root.outerHTML += html;
frame.srcdoc = html;
root.insertAdjacentHTML("beforeend", html);
document.write(html);
document.writeln(html);
el.src = url;
el.setAttribute("src", url);
el.setAttribute("onclick", code);
el.setAttribute(name, value);
frame.setAttribute('srcdoc', html);
el.text = code;
el.textContent = code;
tag.innerText = code;
root.innerHTML = trustedHTML(html);
el.src = trustedScriptURL(url);
el.setAttribute(name, trustedAttribute("div", name, value));
el.setAttribute(HEAD_MARK, "");
el.setAttribute("class", value);
el.textContent = trustedScript(code);
note.textContent = text;
if (root.innerHTML === html) root.innerHTML;
`

test("the scan reports each bare write of the fixture by file and line, and none of the wrapped ones", () => {
  expect(scanSource("fixture.ts", BARE_WRITES)).toEqual([
    "fixture.ts:3: .innerHTML is written without trustedHTML()",
    "fixture.ts:4: .outerHTML is written without trustedHTML()",
    "fixture.ts:5: .srcdoc is written without trustedHTML()",
    "fixture.ts:6: insertAdjacentHTML() is called without trustedHTML()",
    "fixture.ts:7: document.write() is called without trustedHTML()",
    "fixture.ts:8: document.writeln() is called without trustedHTML()",
    "fixture.ts:9: .src is written without trustedScriptURL()",
    `fixture.ts:10: setAttribute("src") is written without trustedAttribute()`,
    `fixture.ts:11: setAttribute("onclick") is written without trustedAttribute()`,
    "fixture.ts:12: setAttribute(name) is written without trustedAttribute()",
    "fixture.ts:13: setAttribute('srcdoc') is written without trustedAttribute()",
    "fixture.ts:14: script .text is written without trustedScript()",
    "fixture.ts:15: script .textContent is written without trustedScript()",
    "fixture.ts:16: script .innerText is written without trustedScript()",
  ])
})

test("hamur dev warns on a Trusted Types violation a build would throw on, naming the React and Preact <script> limit", () => {
  expect(
    trustedTypesWarning({
      violatedDirective: "require-trusted-types-for",
      sample: "Element innerHTML|<script></script>",
    }),
  ).toBe(
    "Trusted Types: a string reached a sink (Element innerHTML|<script></script>); a build with server.csp.trustedTypes throws here. React and Preact write a <script> element rendered on the client as strings, which Trusted Types blocks; add the script with useHead({ script }).",
  )
  expect(
    trustedTypesWarning({ violatedDirective: "require-trusted-types-for", sample: "Element innerHTML|<p>a</p>" }),
  ).toBe(
    "Trusted Types: a string reached a sink (Element innerHTML|<p>a</p>); a build with server.csp.trustedTypes throws here.",
  )
  expect(trustedTypesWarning({ violatedDirective: "trusted-types", sample: "dompurify" })).toBe(
    `Trusted Types: the policy "dompurify" is not in the trusted-types list, so a build refuses it; add it to server.csp.trustedTypes: { policies: [...] }`,
  )
  expect(trustedTypesWarning({ violatedDirective: "script-src-elem", sample: "" })).toBeUndefined()
})
