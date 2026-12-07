import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative, resolve } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createSourceMapper, shiftMappings, type RawSourceMap } from "../shared/sourcemap.ts"
import { createVfs, virtualMetafile } from "./vfs.ts"
import {
  applyEdits,
  chunkKey,
  dynamicImportURLs,
  dynamicImports,
  editShifts,
  importEdits,
  minifyFile,
  MODULE_PRELOAD_ERROR,
  stableChunks,
  withoutTrailer,
  type ImportTarget,
} from "./chunks.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { CLIENT_ENTRY_INPUT } from "./manifest.ts"
import { createContentMemo } from "./memo.ts"

const apps: FakeApp[] = []
const dirs: string[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const SPECIFIER = /^#hamur-chunk\/(entry|[0-9a-f]{8})$/

const PAGES = {
  "app/utils/shared.ts": `export function shout(text: string): string { return text.toUpperCase() + "!".repeat(text.length % 3 + 1); }\nexport const greeting = (name: string) => shout("hello " + name);\n`,
  "app/pages/index.ts": `import { greeting } from "../utils/shared.ts"; export default () => greeting("home");`,
  "app/pages/about.ts": `import { shout } from "../utils/shared.ts"; export default () => shout("about");`,
  "app/pages/plain.ts": `export default () => "plain";`,
}

async function build(files: Record<string, string> = PAGES, config?: string) {
  const app = await createApp(files, config)
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const client = await buildClient(hamur)
  const dir = join(app.root, ".output/public/_hamur")
  const read = (url: string) => readFile(join(app.root, ".output/public", url), "utf8")
  return { app, hamur, dir, read, ...client }
}

describe("importEdits", () => {
  const targets = new Map<string, ImportTarget>([
    ["/_hamur/chunk-aaaa1111.js", { specifier: "#hamur-chunk/0000000a" }],
    ["/_hamur/chunk-bbbb2222.js", { specifier: "#hamur-chunk/0000000b" }],
    ["/_hamur/client-entry-cccc3333.js", { specifier: "#hamur-chunk/entry" }],
  ])
  const rewrite = (code: string) => applyEdits(code, importEdits(code, targets))

  test("rewrites static imports, re-exports, side-effect imports and import(), and leaves a plain string", () => {
    const code = [
      `import{a}from"/_hamur/chunk-aaaa1111.js";`,
      `export{b}from '/_hamur/client-entry-cccc3333.js';`,
      `import"/_hamur/chunk-aaaa1111.js";`,
      `const lazy=()=>import( "/_hamur/chunk-aaaa1111.js" );`,
      `const url="/_hamur/chunk-aaaa1111.js";`,
      `import{c}from"/_hamur/chunk-unknown0.js";`,
    ].join("\n")
    expect(rewrite(code).split("\n")).toEqual([
      `import{a}from"#hamur-chunk/0000000a";`,
      `export{b}from "#hamur-chunk/entry";`,
      `import"#hamur-chunk/0000000a";`,
      `const lazy=()=>__hamur_import(import("#hamur-chunk/0000000a"),"#hamur-chunk/0000000a");`,
      `const url="/_hamur/chunk-aaaa1111.js";`,
      `import{c}from"/_hamur/chunk-unknown0.js";`,
    ])
  })

  test("wraps every import() in __hamur_import with its specifier, and leaves a static import alone", () => {
    expect(rewrite(`a=()=>import("/_hamur/chunk-bbbb2222.js"),b=()=>import("/_hamur/chunk-aaaa1111.js")`)).toBe(
      `a=()=>__hamur_import(import("#hamur-chunk/0000000b"),"#hamur-chunk/0000000b"),b=()=>__hamur_import(import("#hamur-chunk/0000000a"),"#hamur-chunk/0000000a")`,
    )
    expect(rewrite(`import{x}from"/_hamur/chunk-bbbb2222.js"`)).toBe(`import{x}from"#hamur-chunk/0000000b"`)
  })

  test("reads the imports the way a scan of every position does, a quote a literal closes included", () => {
    const literal = /(\bfrom\s*|\bimport\s*|\bimport\s*\(\s*)(["'`])([^"'`\\\n]*)\2(\s*\))?/g
    const expected = (code: string) => {
      const edits: Array<{ start: number; end: number }> = []
      for (const found of code.matchAll(literal)) {
        if (!targets.has(found[3]!)) continue
        const start = found[1]!.includes("(") && found[4] !== undefined ? found.index : found.index + found[1]!.length
        edits.push({
          start,
          end:
            found[1]!.includes("(") && found[4] !== undefined
              ? found.index + found[0].length
              : start + found[3]!.length + 2,
        })
      }
      return edits
    }
    const a = `"/_hamur/chunk-aaaa1111.js"`
    for (const code of [
      `from"x from "/_hamur/chunk-aaaa1111.js"`,
      `from "/_hamur/chunk-aaaa1111.js" from "/_hamur/chunk-bbbb2222.js"`,
      `from"from"from"from"${a}`,
      `import"x"import${a}`,
      `xfrom${a};yimport${a};_import(${a})`,
      `import\u00a0(\n${a}\u2028)`,
      `import(${a} + 1)`,
      `import (${a}`,
      `from\n${a}\n)`,
      `'import "' + ${a}`,
      `import \`/_hamur/chunk-aaaa1111.js\` from '/_hamur/chunk-aaaa1111.js"`,
      `(import "/_hamur/chunk-aaaa1111.js"), x = from"/_hamur/client-entry-cccc3333.js"`,
      Array.from({ length: 3000 }, (_, i) => `import"/_hamur/chunk-${i % 2 ? "aaaa1111" : "bbbb2222"}.js";`).join(""),
      `import" from" from" from" from${a}import" from"; from${a} import${a}`,
    ]) {
      const edits = importEdits(code, targets)
      expect(edits.map(({ start, end }) => ({ start, end }))).toEqual(expected(code))
    }
  })

  test("a URL with a quote in its base is left alone, as a scan of every position leaves it", () => {
    const quoted = new Map([["https://cdn.example.com/it's/chunk-aaaa1111.js", { specifier: "#hamur-chunk/0000000a" }]])
    expect(importEdits(`import"https://cdn.example.com/it's/chunk-aaaa1111.js"`, quoted)).toEqual([])
  })

  test("a mapped position after a rewrite on the same line points at the same source line and column", async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-chunks-"))
    dirs.push(dir)
    await writeFile(
      join(dir, "entry.ts"),
      `import { shared } from "./shared.ts";\nexport const run = () => import("./lazy.ts");\nconsole.log(shared(1));\n`,
    )
    await writeFile(
      join(dir, "lazy.ts"),
      `import { shared } from "./shared.ts";\nexport const lazy = shared(2);\nconsole.log("lazy marker", lazy);\n`,
    )
    await writeFile(
      join(dir, "shared.ts"),
      `export function shared(value: number): number {\n  return value * 2 + Math.random();\n}\n`,
    )
    const result = await Bun.build({
      entrypoints: [join(dir, "entry.ts")],
      outdir: join(dir, "out"),
      splitting: true,
      minify: { whitespace: true },
      sourcemap: "external",
      publicPath: "/_hamur/",
      target: "browser",
      modulePreload: false,
    })
    const urls = new Map<string, ImportTarget>()
    for (const output of result.outputs)
      if (output.kind !== "sourcemap")
        urls.set(`/_hamur/${output.path.split("/").at(-1)}`, { specifier: "#hamur-chunk/12345678" })
    const files = await Promise.all(
      result.outputs
        .filter((output) => output.path.endsWith(".js"))
        .map(async (output) => ({
          code: await readFile(output.path, "utf8"),
          map: JSON.parse(await readFile(`${output.path}.map`, "utf8")) as RawSourceMap,
        })),
    )
    const file = files.find(({ code }) => code.includes("lazy marker"))!
    const edits = importEdits(file.code, urls)
    expect(edits.length).toBeGreaterThan(0)
    const rewritten = applyEdits(file.code, edits)
    const shifted = { ...file.map, mappings: shiftMappings(file.map.mappings, editShifts(file.code, edits)) }
    const position = (code: string, token: string) => {
      const before = code.slice(0, code.indexOf(token))
      return { line: before.split("\n").length, column: before.length - before.lastIndexOf("\n") }
    }
    expect(position(file.code, "console.log").line).toBe(
      position(file.code, file.code.slice(edits[0]!.start, edits[0]!.end)).line,
    )
    const old = position(file.code, "console.log")
    const now = position(rewritten, "console.log")
    expect(now.column).not.toBe(old.column)
    const original = createSourceMapper(file.map)(old.line, old.column)
    expect(original).toMatchObject({ line: 3, column: 1 })
    expect(createSourceMapper(shifted)(now.line, now.column)).toEqual(original!)
  }, 60_000)
})

describe("withoutTrailer", () => {
  test.each([
    ["debugId and sourceMappingURL lines", "a();\n//# debugId=AB\n//# sourceMappingURL=/_hamur/a.js.map\n", "a();"],
    ["the newlines after the trailer", "a();\n//# debugId=AB\n\n\n", "a();"],
    [
      "only the block at the end",
      "a();\n//# sourceMappingURL=old.map\n\n//# debugId=AB\n",
      "a();\n//# sourceMappingURL=old.map\n",
    ],
    ["a file that is only a trailer", "\n//# debugId=AB", ""],
    ["CRLF lines, whose \\r stays with the line before", "a();\r\n//# debugId=AB\r\n", "a();\r"],
  ])("removes %s", (_name, code, stripped) => {
    expect(withoutTrailer(code)).toBe(stripped)
  })

  test.each([
    ["no trailer", "a();\n"],
    ["a marker in a string before the last line", "const s = `\n//# debugId=x`;\nf();\n"],
    ["a marker with no newline before it", "//# debugId=AB\n"],
    ["another comment after the trailer", "a();\n//# debugId=AB\n//# other=1\n"],
    ["a CRLF blank line after the trailer", "a();\n//# sourceMappingURL=a.map\r\n\r\n"],
  ])("keeps %s", (_name, code) => {
    expect(withoutTrailer(code)).toBe(code)
  })
})

describe("dynamicImports", () => {
  const meta = (extra: { inputs?: string[]; entryPoint?: string } = {}) =>
    ({
      bytes: 1,
      inputs: Object.fromEntries((extra.inputs ?? []).map((input) => [input, { bytesInOutput: 1 }])),
      exports: [],
      imports: [],
      ...(extra.entryPoint ? { entryPoint: extra.entryPoint } : {}),
    }) as unknown as Bun.BuildMetafile["outputs"][string]
  const outputs: Bun.BuildMetafile["outputs"] = {
    "./entry.js": meta({
      entryPoint: "hamur-virtual:#hamur/client-entry",
      inputs: ["hamur-virtual:#hamur/client-entry", "hamur-virtual:#hamur/routes"],
    }),
    "./page.js": meta({
      entryPoint: "app/pages/page.ts",
      inputs: ["app/pages/page.ts", "hamur-virtual:#hamur/shared-runtime"],
    }),
    "./lazy.js": meta({ entryPoint: "app/utils/lazy.ts", inputs: ["app/utils/lazy.ts"] }),
    "./shared.js": meta({ inputs: ["app/utils/shared.ts"] }),
    "./deep.js": meta({ entryPoint: "app/utils/deep.ts", inputs: ["app/utils/deep.ts"] }),
    "./other.js": meta({ entryPoint: "app/pages/other.ts", inputs: ["app/pages/other.ts"] }),
    "./layout.js": meta({ entryPoint: "app/layouts/default.ts", inputs: ["app/layouts/default.ts"] }),
    "./tables.js": meta({ inputs: ["hamur-virtual:#hamur/layouts"] }),
    "./locale.js": meta({ entryPoint: "hamur-virtual:#hamur/i18n/en", inputs: ["hamur-virtual:#hamur/i18n/en"] }),
    "./root.js": meta({ entryPoint: "app/app.ts", inputs: ["app/app.ts"] }),
  }
  const written = new Map([
    ["./entry.js", ["./page.js", "./other.js", "./root.js", "./tables.js"]],
    [
      "./page.js",
      [
        "./lazy.js",
        "./lazy.js",
        "./entry.js",
        "./page.js",
        "./other.js",
        "./layout.js",
        "./tables.js",
        "./locale.js",
        "./missing.js",
      ],
    ],
    ["./lazy.js", ["./deep.js"]],
    ["./tables.js", ["./layout.js"]],
    ["./root.js", ["./deep.js", "./locale.js"]],
  ])
  const specifiers = new Map([
    ["./entry.js", "#hamur-chunk/entry"],
    ["./page.js", "#hamur-chunk/0000000a"],
    ["./lazy.js", "#hamur-chunk/0000000b"],
    ["./shared.js", "#hamur-chunk/0000000c"],
    ["./deep.js", "#hamur-chunk/0000000d"],
    ["./other.js", "#hamur-chunk/0000000e"],
    ["./tables.js", "#hamur-chunk/0000000f"],
    ["./root.js", "#hamur-chunk/00000010"],
    ["./layout.js", "#hamur-chunk/00000011"],
    ["./locale.js", "#hamur-chunk/00000012"],
  ])
  const root = resolve(process.cwd(), "app/app.ts")

  test("lists the lazily imported chunks of a page, which stays a root though one of its inputs is virtual and the lazy chunk is an entry point of its own, without the entry, itself, duplicates, route and layout chunks, virtual-module chunks and unknown paths", () => {
    expect(dynamicImports(outputs, written, specifiers, "./entry.js", root)).toEqual({
      "#hamur-chunk/0000000a": ["#hamur-chunk/0000000b"],
      "#hamur-chunk/0000000b": ["#hamur-chunk/0000000d"],
    })
  })

  test("a dynamic import in the entry, the app root or a #hamur/* module is not recorded", () => {
    const recorded = dynamicImports(outputs, written, specifiers, "./entry.js", root)
    for (const hidden of ["#hamur-chunk/entry", "#hamur-chunk/0000000f", "#hamur-chunk/00000010"])
      expect(recorded).not.toHaveProperty(hidden)
    expect(dynamicImports(outputs, written, specifiers, "./entry.js")["#hamur-chunk/00000010"]).toEqual([
      "#hamur-chunk/0000000d",
    ])
  })

  test("dynamicImportURLs reads the string literals of import() only", () => {
    const code = `import a from "/_hamur/a.js";import "/_hamur/b.js";export { c } from "/_hamur/c.js";const d = import("/_hamur/d.js"), e = import ( '/_hamur/e.js' ), f = import(\`/_hamur/f.js\`), g = import("/_hamur/" + name);`
    expect(dynamicImportURLs(code)).toEqual(["/_hamur/d.js", "/_hamur/e.js", "/_hamur/f.js"])
  })
})

describe("stableChunks", () => {
  test("one tree built from two directories gives the same specifiers and names", async () => {
    const first = await build()
    const second = await build()
    expect(first.app.root).not.toBe(second.app.root)
    expect(second.manifest.importMap).toEqual(first.manifest.importMap!)
    expect(second.manifest).toEqual(first.manifest)
    for (const specifier of Object.keys(first.manifest.importMap!)) expect(specifier).toMatch(SPECIFIER)
    expect(Object.keys(first.manifest.importMap!)[0]).toBe("#hamur-chunk/entry")
    expect(first.manifest.importMap!["#hamur-chunk/entry"]).toBe(first.manifest.entry)
    const files = (await readdir(first.dir)).filter((file) => file.endsWith(".js"))
    expect(files.map((file) => `/_hamur/${file}`).sort()).toEqual(Object.values(first.manifest.importMap!).sort())
    for (const file of files) expect(file).toMatch(/^[0-9a-f]{16}\.js$/)
  }, 60_000)

  test("two pages of one text get a chunk each, so each keeps its own module state", async () => {
    const page = `let runs = 0;\nexport default () => String(++runs);\n`
    const { manifest } = await build({
      "app/pages/a.ts": page,
      "app/pages/b.ts": page,
      "app/pages/index.ts": `export default () => "home";`,
    })
    const urls = Object.values(manifest.importMap!)
    expect(new Set(urls).size).toBe(urls.length)
  }, 60_000)

  test("two modules the entry imports and import() loads too each get a chunk that re-exports them, under keys of their own", async () => {
    const { manifest } = await build(
      PAGES,
      `export default { framework: "fake", app: { pageTransition: { name: "page" }, viewTransition: true } };`,
    )
    const urls = Object.values(manifest.importMap!)
    expect(new Set(urls).size).toBe(urls.length)
    expect(new Set(Object.keys(manifest.importMap!)).size).toBe(urls.length)
  }, 60_000)

  test("the chunk graph holds specifiers only, and import() of a page with dependencies preloads", async () => {
    const { manifest, read } = await build()
    const entry = await read(manifest.entry)
    expect(entry).not.toContain("__HAMUR_CHUNK_GRAPH__")
    const graph = JSON.parse(entry.match(/\{"#hamur-chunk\/[^}]*\}/)![0]) as Record<string, string[]>
    expect(Object.keys(graph).length).toBeGreaterThan(0)
    for (const [specifier, closure] of Object.entries(graph)) {
      expect(specifier).toMatch(SPECIFIER)
      expect(closure.length).toBeGreaterThan(0)
      for (const dependency of closure) expect(dependency).toMatch(SPECIFIER)
      expect(closure).not.toContain("#hamur-chunk/entry")
    }
    const about = Object.entries(manifest.importMap!).find(([, url]) => url === manifest.routes.about!.js.at(-1))![0]
    const plain = Object.entries(manifest.importMap!).find(([, url]) => url === manifest.routes.plain!.js.at(-1))![0]
    expect(entry).toContain(`__hamur_import(import("${about}"),"${about}")`)
    expect(entry).toContain(`__hamur_import(import("${plain}"),"${plain}")`)
    for (const url of Object.values(manifest.importMap!))
      expect(await read(url)).not.toMatch(/(from|import)\s*\(?\s*"\/_hamur\//)
  }, 60_000)

  test("the chunk holding a page's import() is recorded in the dynamic imports the entry carries after the chunk graph", async () => {
    const { manifest, read } = await build({
      ...PAGES,
      "app/utils/lazy.ts": `import { shout } from "./shared.ts";\nexport const lazy = () => shout("lazy");\n`,
      "app/pages/lazy.ts": `export default async () => (await import("../utils/lazy.ts")).lazy();`,
    })
    const entry = await read(manifest.entry)
    expect(entry).not.toContain("__HAMUR_DYNAMIC_IMPORTS__")
    const page = Object.entries(manifest.importMap!).find(([, url]) => url === manifest.routes.lazy!.js.at(-1))![0]
    const objects = [...entry.matchAll(/\{"#hamur-chunk\/[^}]*\}/g)].map(
      (found) => JSON.parse(found[0]) as Record<string, string[]>,
    )
    const dynamic = objects[1]!
    expect(dynamic[page]).toHaveLength(1)
    expect(dynamic[page]![0]).toMatch(SPECIFIER)
    expect(dynamic[page]![0]).not.toBe(page)
  }, 60_000)

  test("a linked source map follows the new name and maps through the rewrite to the source", async () => {
    const { manifest, read, dir } = await build(
      {
        ...PAGES,
        "app/pages/about.ts": `import { shout } from "../utils/shared.ts";\nexport default () => shout("about") + String(globalThis.aboutMarker);\n`,
      },
      `export default { framework: "fake", build: { sourcemap: "linked" } };`,
    )
    const url = manifest.routes.about!.js.at(-1)!
    const name = url.split("/").at(-1)!
    const code = await read(url)
    expect(code).toEndWith(`//# sourceMappingURL=${url}.map\n`)
    expect((await readdir(dir)).filter((file) => file.endsWith(".js.map")).sort()).toEqual(
      (await readdir(dir))
        .filter((file) => file.endsWith(".js"))
        .map((file) => `${file}.map`)
        .sort(),
    )
    const map = JSON.parse(await readFile(join(dir, `${name}.map`), "utf8")) as RawSourceMap & { debugId?: string }
    expect(code).toContain(`//# debugId=${map.debugId}`)
    const before = code.slice(0, code.indexOf("aboutMarker"))
    const position = createSourceMapper(map)(before.split("\n").length, before.length - before.lastIndexOf("\n"))
    expect(position?.source).toEndWith("app/pages/about.ts")
    expect(position).toMatchObject({ line: 2, column: 57 })
  }, 60_000)

  const LISTED = {
    ...PAGES,
    "node_modules/react-dom/index.js": `export function render(text) { return "<p>" + text + "</p>" + globalThis.domMarker; }\n`,
    "app/pages/about.ts": `import { render } from "../../node_modules/react-dom/index.js";\nexport default () => render("about");\n`,
  }

  async function aboutMap(config: string) {
    const { manifest, dir } = await build(LISTED, config)
    const name = manifest.routes.about!.js.at(-1)!.split("/").at(-1)!
    const maps = await Promise.all(
      (await readdir(dir))
        .filter((file) => file.endsWith(".js.map"))
        .map(
          async (file) =>
            JSON.parse(await readFile(join(dir, file), "utf8")) as RawSourceMap & { x_google_ignoreList?: number[] },
        ),
    )
    return { map: maps.find((candidate) => candidate.sources.some((source) => source.includes("react-dom")))!, name }
  }

  test("a composed map lists the node_modules source and not the app source in x_google_ignoreList", async () => {
    const { map } = await aboutMap(
      `export default { framework: "fake", build: { sourcemap: "linked", minify: true } };`,
    )
    const dom = map.sources.findIndex((source) => source.includes("node_modules/react-dom/"))
    const app = map.sources.findIndex((source) => source.endsWith("app/pages/about.ts"))
    expect(dom).toBeGreaterThanOrEqual(0)
    expect(app).toBeGreaterThanOrEqual(0)
    expect(map.x_google_ignoreList).toContain(dom)
    expect(map.x_google_ignoreList).not.toContain(app)
  }, 60_000)

  test("build.sourcemapIgnoreList: false writes no list", async () => {
    const { map } = await aboutMap(
      `export default { framework: "fake", build: { sourcemap: "linked", sourcemapIgnoreList: false } };`,
    )
    expect(map).not.toHaveProperty("x_google_ignoreList")
  }, 60_000)

  const HINT = "//# allFunctionsCalledOnLoad"
  const WITH_LAZY = {
    ...PAGES,
    "app/utils/only-lazy.ts": `export const onlyLazy = () => "only-lazy-marker" + String(globalThis.lazyMarker);\n`,
    "app/pages/lazy.ts": `export default async () => (await import("../utils/only-lazy.ts")).onlyLazy();`,
  }

  test("build.compileHints starts the entry, pages and their static imports with the comment, and not a chunk loaded only by import()", async () => {
    const { manifest, read, dir } = await build(
      WITH_LAZY,
      `export default { framework: "fake", build: { compileHints: true } };`,
    )
    const texts = new Map<string, string>()
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js")))
      texts.set(file, await readFile(join(dir, file), "utf8"))
    const lazy = [...texts].filter(([, text]) => text.includes("only-lazy-marker"))
    expect(lazy).toHaveLength(1)
    expect(lazy[0]![1].startsWith(HINT)).toBe(false)
    for (const url of [manifest.entry, ...Object.values(manifest.routes).flatMap((route) => route.js)]) {
      const text = await read(url)
      if (url.endsWith(lazy[0]![0])) continue
      expect({ url, hinted: text.startsWith(`${HINT}\n`) }).toEqual({ url, hinted: true })
    }
    expect([...texts.values()].some((text) => !text.startsWith(HINT))).toBe(true)
  }, 60_000)

  test("without build.compileHints no chunk holds the comment", async () => {
    const { dir } = await build(WITH_LAZY)
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js")))
      expect(await readFile(join(dir, file), "utf8")).not.toContain("allFunctionsCalledOnLoad")
  }, 60_000)

  test("a hinted chunk's source map still maps to the source", async () => {
    const { manifest, read, dir } = await build(
      {
        ...PAGES,
        "app/pages/about.ts": `import { shout } from "../utils/shared.ts";\nexport default () => shout("about") + String(globalThis.aboutMarker);\n`,
      },
      `export default { framework: "fake", build: { sourcemap: "linked", compileHints: true } };`,
    )
    const url = manifest.routes.about!.js.at(-1)!
    const code = await read(url)
    expect(code.startsWith(`${HINT}\n`)).toBe(true)
    const map = JSON.parse(await readFile(join(dir, `${url.split("/").at(-1)!}.map`), "utf8")) as RawSourceMap
    const before = code.slice(0, code.indexOf("aboutMarker"))
    const position = createSourceMapper(map)(before.split("\n").length, before.length - before.lastIndexOf("\n"))
    expect(position?.source).toEndWith("app/pages/about.ts")
    expect(position).toMatchObject({ line: 2, column: 57 })
  }, 60_000)

  test("a build:client:config hook that turns modulePreload on fails the build", async () => {
    const app = await createApp(PAGES)
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    hamur.hooks.hook("build:client:config", (config) => {
      config.modulePreload = true
    })
    expect(buildClient(hamur)).rejects.toThrow(MODULE_PRELOAD_ERROR)
  }, 60_000)
})

test("a virtual module's chunk key is computed from hamur-virtual:<id>, from any directory it loads at", () => {
  const keys = ["/a/app", "/b/second/app"].map((root) => {
    const vfs = createVfs({ buildDir: join(root, ".hamur"), rootDir: root })
    vfs.set("#hamur/routes", "export default [];")
    const path = vfs.path("#hamur/routes", "client")
    const metafile = virtualMetafile({
      inputs: { [relative(process.cwd(), path)]: { bytes: 1, imports: [] } },
      outputs: {},
    } as Bun.BuildMetafile)
    return chunkKey(Object.keys(metafile.inputs), root)
  })
  expect(keys[0]).toBe(chunkKey(["hamur-virtual:#hamur/routes"], "/a/app"))
  expect(keys[1]).toBe(keys[0])
})

test("a chunk's key is the same for a file that is not on disk, whether its path goes through the root's symlink or not", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-chunk-key-"))
  const link = `${root}-link`
  dirs.push(root, link)
  await symlink(root, link)
  expect(chunkKey([join(link, "app/a.js_segment.js")], root)).toBe(chunkKey([join(root, "app/a.js_segment.js")], root))
  expect(chunkKey([join(link, "app/a.js_segment.js")], link)).toBe(chunkKey([join(root, "app/a.js_segment.js")], root))
})

describe("stableChunks with a content memo", () => {
  const CHUNKS: Record<string, string> = {
    "entry.js": `import{s as shout}from"/_hamur/chunk-a.js";const graph="__HAMUR_CHUNK_GRAPH__",lazy="__HAMUR_DYNAMIC_IMPORTS__";export const open=()=>import("/_hamur/chunk-b.js");console.log(shout("entry"),graph,lazy);\n`,
    "chunk-a.js": `function shout(text){const loud=text.toUpperCase();return loud+"!"}export{shout as s};\n`,
    "chunk-b.js": `import{s as shout}from"/_hamur/chunk-a.js";function about(){const said=shout("about");return said}export{about as default};\n`,
  }

  const output = () =>
    ({
      outputs: [],
      success: true,
      logs: [],
      metafile: {
        inputs: {},
        outputs: {
          "./entry.js": {
            bytes: 0,
            inputs: { [CLIENT_ENTRY_INPUT]: { bytesInOutput: 1 } },
            imports: [
              { path: "./chunk-a.js", kind: "import-statement" },
              { path: "./chunk-b.js", kind: "dynamic-import" },
            ],
            exports: ["open"],
            entryPoint: CLIENT_ENTRY_INPUT,
          },
          "./chunk-a.js": {
            bytes: 0,
            inputs: { "app/utils/shared.ts": { bytesInOutput: 1 } },
            imports: [],
            exports: ["s"],
          },
          "./chunk-b.js": {
            bytes: 0,
            inputs: { "app/pages/about.ts": { bytesInOutput: 1 } },
            imports: [{ path: "./chunk-a.js", kind: "import-statement" }],
            exports: ["default"],
            entryPoint: "app/pages/about.ts",
          },
        },
      },
    }) as unknown as Bun.BuildOutput

  async function scratch(): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-chunks-memo-"))
    dirs.push(dir)
    return dir
  }

  async function run(root: string, memoRoot: string, maps: boolean, chunks = CHUNKS) {
    const outdir = await scratch()
    for (const [name, code] of Object.entries(chunks)) {
      await writeFile(join(outdir, name), code)
      if (maps)
        await writeFile(
          join(outdir, `${name}.map`),
          JSON.stringify({ version: 3, sources: [`app/${name}`], sourcesContent: [code], names: [], mappings: "AAAA" }),
        )
    }
    const hamur = await createContext({ rootDir: root })
    const memo = createContentMemo({ dir: join(memoRoot, "build/memo"), from: memoRoot })
    let calls = 0
    const result = await stableChunks(hamur, output(), {
      outdir,
      sourcemap: maps ? "external" : "none",
      minify: true,
      memo,
      minifyFile: (...args) => {
        calls++
        return minifyFile(...args)
      },
    })
    const files: Record<string, string> = {}
    for (const name of (await readdir(outdir)).toSorted()) files[name] = await readFile(join(outdir, name), "utf8")
    const step = hamur.trace.events().find((event) => event.name === "client/stable-chunks/minify")!.args
    return { result, files, calls, step }
  }

  for (const maps of [false, true])
    test(`a warm memo gives the files, names, metafile and import map of an empty one${maps ? ", with maps" : ""}, and minifies only the misses`, async () => {
      const app = await createApp(PAGES)
      apps.push(app)
      const memoRoot = await scratch()
      const empty = await run(app.root, memoRoot, maps)
      expect(empty.calls).toBe(3)
      expect(empty.step).toMatchObject({ files: 3, hits: 0, misses: 3 })
      expect(Object.keys(empty.files).some((name) => name.endsWith(".js.map"))).toBe(maps)

      const warm = await run(app.root, memoRoot, maps)
      expect(warm.calls).toBe(0)
      expect(warm.step).toMatchObject({ files: 3, hits: 3, misses: 0 })
      expect(warm.files).toEqual(empty.files)
      expect(warm.result).toEqual(empty.result)

      const edited = { ...CHUNKS, "chunk-b.js": CHUNKS["chunk-b.js"]!.replace(`"about"`, `"about us"`) }
      const fresh = await run(app.root, await scratch(), maps, edited)
      const partly = await run(app.root, memoRoot, maps, edited)
      expect(partly.calls).toBe(1)
      expect(partly.step).toMatchObject({ files: 3, hits: 2, misses: 1 })
      expect(partly.files).toEqual(fresh.files)
      expect(partly.result).toEqual(fresh.result)
    }, 60_000)

  test("one body minified at two paths gives one result", async () => {
    const body = CHUNKS["chunk-b.js"]!.replace(`"/_hamur/chunk-a.js"`, `"#hamur-chunk/0000000a"`)
    const [a, b] = [await scratch(), await scratch()]
    const first = await minifyFile(join(a, "one.js"), body, true, true)
    const second = await minifyFile(join(b, "nested-two.js"), body, true, true)
    expect(withoutTrailer(second.code)).toBe(withoutTrailer(first.code))
    expect(second.map!.mappings).toBe(first.map!.mappings)
    expect(second.map!.names).toEqual(first.map!.names!)
  }, 30_000)
})
