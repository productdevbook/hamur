import { afterEach, expect, mock, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, relative, resolve } from "node:path"
import { DiagnosticError } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import { HAMUR_E5375 } from "../diagnostics/HAMUR_E5375.ts"
import { HAMUR_E5399 } from "../diagnostics/HAMUR_E5399.ts"
import { prepare, setProseFiles } from "./prose.ts"

test("HAMUR_E5375 is the error of a ContentRenderer without a value in dev", () => {
  const error = new DiagnosticError(HAMUR_E5375, {})
  expect(error.code).toBe("HAMUR_E5375")
  expect(error.text).toBe("ContentRenderer: value is required")
})

const PACKAGE = resolve(import.meta.dir, "../..")
const AST: MdRoot = ["root", {}, ["h2", {}, "T"], ["p", {}, ["a", { href: "/x" }, "x"]]]
const render = (defaults: Record<string, unknown>) =>
  prepare({ value: AST, components: undefined, defaults, excerpt: false, unwrap: undefined })!.components

afterEach(() => setProseFiles({}))

test("prepare throws HAMUR_E5399 until the content module's plugin hands over the prose files, rather than render the defaults", async () => {
  // @ts-expect-error a query string gives the module a fresh state, which TypeScript cannot resolve
  const fresh = (await import("./prose.ts?unset")) as typeof import("./prose.ts")
  const options = { value: AST, components: undefined, defaults: {}, excerpt: false, unwrap: undefined }
  expect(() => fresh.prepare(options)).toThrow(expect.objectContaining({ code: "HAMUR_E5399" }))
  expect(new DiagnosticError(HAMUR_E5399, {}).text).toBe(
    "ContentRenderer: the app's Prose files are not loaded; add content() to use, or see why the page's plugins did not run",
  )
  fresh.setProseFiles({})
  expect(fresh.prepare(options)?.root).toEqual(AST)
})

const SCRIPT = /<script\b[^>]*>([\s\S]*?)<\/script>/g
const transpilers = { ts: new Bun.Transpiler({ loader: "ts" }), tsx: new Bun.Transpiler({ loader: "tsx" }) }

async function importersOf(target: string, entries: string[]): Promise<string[]> {
  const seen = new Set<string>()
  const found: string[] = []
  const queue = [...entries]
  while (queue.length > 0) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    const source = await Bun.file(file).text()
    const code = file.endsWith(".svelte") ? [...source.matchAll(SCRIPT)].map((match) => match[1]).join("\n") : source
    for (const { path } of transpilers[file.endsWith(".tsx") ? "tsx" : "ts"].scanImports(code))
      if (path === target) found.push(relative(PACKAGE, file))
      else if (path.startsWith(".")) queue.push(resolve(dirname(file), path))
  }
  return found.sort()
}

test("no module an entry of @hamur/content evaluates imports the app's prose files; the content module's plugin does", async () => {
  const { exports } = (await Bun.file(join(PACKAGE, "package.json")).json()) as { exports: Record<string, string> }
  const entries = Object.values(exports).map((path) => join(PACKAGE, path))
  expect(await importersOf("#hamur/markdown-components", entries)).toEqual([])
  expect(await importersOf("#hamur/markdown-components", [join(PACKAGE, "src/runtime/prose-plugin.ts")])).toEqual([
    "src/runtime/prose-plugin.ts",
  ])
})

test("a Prose<Tag> file that extends its entry's default evaluates after the entry, and prepare reads it once the plugin hands it over", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-prose-"))
  try {
    await writeFile(
      join(dir, "entry.ts"),
      `import { prepare } from ${JSON.stringify(join(import.meta.dir, "prose.ts"))}\nexport class ProseA {}\nexport { prepare }\n`,
    )
    await writeFile(
      join(dir, "ProseA.ts"),
      'import { ProseA as Base } from "./entry.ts"\nexport default class ProseA extends Base {}\n',
    )
    await writeFile(
      join(dir, "components.ts"),
      'import Prose0 from "./ProseA.ts";\nexport const prose = {\n  "ProseA": Prose0,\n};\nexport default {};\n',
    )
    const entry = (await import(join(dir, "entry.ts"))) as { ProseA: new () => object }
    const { prose } = (await import(join(dir, "components.ts"))) as { prose: { ProseA: new () => object } }
    expect(Object.getPrototypeOf(prose.ProseA)).toBe(entry.ProseA)
    expect(Object.values(render({ a: entry.ProseA }))).toEqual([entry.ProseA])
    setProseFiles(prose)
    expect(Object.values(render({ a: entry.ProseA }))).toEqual([prose.ProseA])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("the content module's plugin hands the generated module's prose files to prepare", async () => {
  const ProseH2 = () => null
  mock.module("#hamur/markdown-components", () => ({ prose: { ProseH2 }, default: {} }))
  const plugin = (await import("../runtime/prose-plugin.ts")).default as (app: unknown) => void
  expect(Object.values(render({}))).toEqual([])
  plugin({})
  expect(Object.values(render({}))).toEqual([ProseH2])
})
