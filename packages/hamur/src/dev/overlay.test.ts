import { afterAll, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { createError } from "../app/error.ts"
import { formatLog } from "../config/errors.ts"
import { ImportGuardError } from "../build/import-guard.ts"
import { withChain, type ChainStep } from "../build/transform-chain.ts"
import { overlayMarkup } from "../runtime/overlay.ts"
import { DiagnosticError } from "../shared/diagnostics/index.ts"
import { mergeMappings } from "../shared/sourcemap.ts"
import {
  OVERLAY_HEADER,
  clientOverlayInfo,
  codeFrame,
  overlayWorthy,
  serverOverlayInfo,
  stackFrames,
  withOverlay,
} from "./overlay.ts"

const dir = await mkdtemp(join(tmpdir(), "hamur-overlay-"))
afterAll(() => rm(dir, { recursive: true, force: true }))

const SOURCE = [
  "export function render() {",
  "  const a = 1;",
  "  const b = 2;",
  '  throw new Error("broken <b>");',
  "  return a + b;",
  "}",
  "",
].join("\n")

test("stackFrames reads V8, JavaScriptCore and Firefox locations", () => {
  const stack = [
    "Error: x",
    "    at render (/app/pages/index.tsx:4:9)",
    "    at http://localhost:3000/_bun/client/index-1.js:120:15",
    "render@http://localhost:3000/_bun/client/index-1.js:121:3",
    "    at file:///app/x.ts:2:1",
  ].join("\n")
  expect(stackFrames(stack)).toEqual([
    { location: "/app/pages/index.tsx", line: 4, column: 9 },
    { location: "http://localhost:3000/_bun/client/index-1.js", line: 120, column: 15 },
    { location: "http://localhost:3000/_bun/client/index-1.js", line: 121, column: 3 },
    { location: "file:///app/x.ts", line: 2, column: 1 },
  ])
})

test("codeFrame shows five lines with the failing one marked and a caret", () => {
  expect(codeFrame(SOURCE, 4, 9)).toBe(
    [
      "  2 |   const a = 1;",
      "  3 |   const b = 2;",
      '> 4 |   throw new Error("broken <b>");',
      "    |         ^",
      "  5 |   return a + b;",
      "  6 | }",
    ].join("\n"),
  )
  expect(codeFrame("one\ntwo", 1).split("\n")).toEqual(["> 1 | one", "  2 | two"])
})

test("an SSR error points at the first app frame of Bun's mapped stack", async () => {
  const file = join(dir, "page.ts")
  await writeFile(file, SOURCE)
  let error: unknown
  try {
    ;(await import(file)).render()
  } catch (caught) {
    error = caught
  }
  const info = await serverOverlayInfo(createError({ status: 500, cause: error }))
  expect(info.message).toBe("Error: broken <b>")
  expect([info.file, info.line, info.column]).toEqual([file, 4, 13])
  expect(info.frame).toContain('> 4 |   throw new Error("broken <b>");')
})

test("a client error is mapped through the bundle's source map to the app file", async () => {
  const file = join(dir, "client.ts")
  await writeFile(file, SOURCE)
  const result = await Bun.build({
    entrypoints: [file],
    sourcemap: "linked",
    target: "browser",
    outdir: join(dir, "out"),
    naming: "bundle.js",
  })
  const js = await result.outputs.find((output) => output.kind === "entry-point")!.text()
  const map = JSON.stringify({
    ...JSON.parse(await result.outputs.find((output) => output.kind === "sourcemap")!.text()),
    sources: [pathToFileURL(file).href],
  })
  const line = js.split("\n").findIndex((text) => text.includes("throw")) + 1
  const column = js.split("\n")[line - 1]!.indexOf("throw") + 1
  const served: Record<string, string> = {
    "http://localhost:3000/_bun/client/bundle.js": js,
    "http://localhost:3000/_bun/client/bundle.js.map": map,
  }
  const info = await clientOverlayInfo(
    {
      message: "Error: broken",
      stack: `Error: broken\n    at render (http://localhost:3000/_bun/client/bundle.js:${line}:${column})`,
    },
    async (url) => served[url],
  )
  expect([info.file, info.line, info.column]).toEqual([file, 4, 3])
  expect(info.frame).toContain("> 4 |")
  expect(info.stack).toBe(`Error: broken\n    at render (${file}:4:3)`)
})

test("a frame of a hot-updated module (a blob: URL) is mapped with the map the page sent", async () => {
  const file = join(dir, "hot.ts")
  await writeFile(file, SOURCE)
  const result = await Bun.build({
    entrypoints: [file],
    sourcemap: "linked",
    target: "browser",
    outdir: join(dir, "hot-out"),
    naming: "bundle.js",
  })
  const js = await result.outputs.find((output) => output.kind === "entry-point")!.text()
  const map = JSON.stringify({
    ...JSON.parse(await result.outputs.find((output) => output.kind === "sourcemap")!.text()),
    sources: [pathToFileURL(file).href],
  })
  const line = js.split("\n").findIndex((text) => text.includes("throw")) + 1
  const column = js.split("\n")[line - 1]!.indexOf("throw") + 1
  const blob = "blob:http://localhost:3000/4ef9317a-13c1-4918-bf49-fa521d2041d7"
  const stack = `Error: broken\n    at ${blob}:${line}:${column}\n    at render (http://localhost:3000/_bun/client/index-1.js:5:5)`
  expect(stackFrames(stack)[0]).toEqual({ location: blob, line, column })

  const info = await clientOverlayInfo(
    { message: "Error: broken", stack, maps: { [blob]: map } },
    async () => undefined,
  )
  expect([info.file, info.line, info.column]).toEqual([file, 4, 3])
  expect(info.frame).toContain("> 4 |")
  expect(info.stack).toStartWith(`Error: broken\n    at ${file}:4:3`)

  const without = await clientOverlayInfo({ message: "Error: broken", stack }, async () => undefined)
  expect(without).toEqual({ message: "Error: broken", stack })
})

test("without a mappable frame the overlay keeps message and stack only", async () => {
  expect(
    await clientOverlayInfo({ message: "m", stack: "at x (http://h/_bun/client/a.js:1:1)" }, async () => undefined),
  ).toEqual({ message: "m", stack: "at x (http://h/_bun/client/a.js:1:1)" })
})

test("withOverlay injects the overlay into an HTML error page; a 404 or a JSON answer stays as is", async () => {
  expect(overlayWorthy(new Error("x"))).toBe(true)
  expect(overlayWorthy(createError({ status: 404 }))).toBe(false)
  const page = new Response("<html><body><h1>500</h1></body></html>", {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  })
  const response = await withOverlay(page, new Error("boom <x>"))
  expect(response.status).toBe(500)
  expect(response.headers.get(OVERLAY_HEADER)).toBe("1")
  const html = await response.text()
  expect(html).toStartWith('<html><body><h1>500</h1><div id="__hamur_overlay"')
  expect(html).toContain("Error: boom &lt;x&gt;")
  expect(html).toContain("data-hamur-overlay-close")
  expect(html).toEndWith("</script></body></html>")
  const json = new Response("{}", { status: 500, headers: { "content-type": "application/json" } })
  expect(await withOverlay(json, new Error("x"))).toBe(json)
  const missing = new Response("<html></html>", { status: 404, headers: { "content-type": "text/html" } })
  expect(await withOverlay(missing, createError({ status: 404 }))).toBe(missing)
})

const ORIGINAL = ["<script>", "  // the throw below", "", "", '  throw new Error("fake");', "</script>", ""].join("\n")

/** Builds a `.fake` page the way the vue and svelte plugins hand it to Bun: compiled code, an inline map to the page, line 3 of the output on line 5 of the page. */
async function buildFake(name: string, target: "browser" | "bun", chain: ChainStep[] = []) {
  const page = join(dir, `${name}.fake`)
  await writeFile(page, ORIGINAL)
  await writeFile(
    join(dir, `${name}-entry.ts`),
    `import { render } from "./${name}.fake";\nexport const run = () => render();\n`,
  )
  const mappings = mergeMappings([{ map: { mappings: "AAAA" }, line: 2, sourceLine: 4, sourceColumn: 2 }])
  const inline = Buffer.from(
    JSON.stringify({ version: 3, sources: [`${name}.fake`], sourcesContent: [ORIGINAL], names: [], mappings }),
  ).toString("base64")
  const contents = `export function render() {\n  const x = 1;\n  throw new Error("fake");\n}\n//# sourceMappingURL=data:application/json;base64,${inline}`
  const outdir = join(dir, `${name}-out`)
  const result = await Bun.build({
    entrypoints: [join(dir, `${name}-entry.ts`)],
    sourcemap: "linked",
    target,
    outdir,
    naming: "bundle.js",
    plugins: withChain(
      chain,
      [
        {
          name: "fake",
          setup(build) {
            build.onLoad({ filter: /\.fake$/ }, () => ({ contents, loader: "js" }))
          },
        },
      ],
      { target: target === "bun" ? "server" : "client", dev: true, rootDir: dir },
    ),
  })
  return { page, outdir, result }
}

test("a client error in a module a plugin compiled is mapped on through the plugin's inline map", async () => {
  const { page, result } = await buildFake("client-fake", "browser")
  const js = await result.outputs.find((output) => output.kind === "entry-point")!.text()
  const map = JSON.stringify({
    ...JSON.parse(await result.outputs.find((output) => output.kind === "sourcemap")!.text()),
    sources: [pathToFileURL(page).href],
  })
  const line = js.split("\n").findIndex((text) => text.includes("throw")) + 1
  const column = js.split("\n")[line - 1]!.indexOf("throw") + 1
  const served: Record<string, string> = {
    "http://localhost:3000/_bun/client/bundle.js": js,
    "http://localhost:3000/_bun/client/bundle.js.map": map,
  }
  const info = await clientOverlayInfo(
    {
      message: "Error: fake",
      stack: `Error: fake\n    at render (http://localhost:3000/_bun/client/bundle.js:${line}:${column})`,
    },
    async (url) => served[url],
  )
  expect([info.file, info.line, info.column]).toEqual([page, 5, 3])
  expect(info.frame).toContain('> 5 |   throw new Error("fake");')
  expect(info.stack).toBe(`Error: fake\n    at render (${page}:5:3)`)
})

test("an SSR error in a module a plugin compiled is mapped on through the plugin's inline map, in the frame and the stack", async () => {
  const { page, outdir } = await buildFake("server-fake", "bun")
  const error = new Error("fake")
  error.stack = `Error: fake\n    at render (${page}:3:3)\n    at run (${join(dir, "server-fake-entry.ts")}:2:30)`
  const info = await serverOverlayInfo(error, outdir)
  expect([info.file, info.line, info.column]).toEqual([page, 5, 3])
  expect(info.frame).toContain('> 5 |   throw new Error("fake");')
  expect(info.stack).toStartWith(`Error: fake\n    at render (${page}:5:3)`)

  const plain = await serverOverlayInfo(error)
  expect([plain.file, plain.line]).toEqual([page, 3])
  expect(plain.stack).toBe(error.stack)
})

test("the overlay page lists the request's log lines, escaped; a request that logged nothing has no Log section", async () => {
  const page = () =>
    new Response("<html><body><p>x</p></body></html>", { status: 500, headers: { "content-type": "text/html" } })
  const logged = await (
    await withOverlay(page(), new Error("boom"), undefined, [
      "10:00:00.000 info before <b>",
      "10:00:00.001 error [hamur] boom",
    ])
  ).text()
  expect(logged).toContain("<summary>Log</summary>")
  expect(logged).toContain("10:00:00.000 info before &lt;b&gt;\n10:00:00.001 error [hamur] boom")
  expect(logged).not.toContain("before <b>")
  expect(await (await withOverlay(page(), new Error("boom"))).text()).not.toContain("<summary>Log</summary>")
})

test("the overlay page lists the build warnings, escaped; none means no Build section", async () => {
  const page = () =>
    new Response("<html><body><p>x</p></body></html>", { status: 500, headers: { "content-type": "text/html" } })
  const warned = await (
    await withOverlay(
      page(),
      new Error("boom"),
      undefined,
      [],
      ["app/pages/a.tsx:3:9: process.env.API_KEY <b> reaches the client bundle; use useRuntimeConfig().public"],
    )
  ).text()
  expect(warned).toContain("<summary>Build</summary>")
  expect(warned).toContain("process.env.API_KEY &lt;b&gt; reaches the client bundle")
  expect(await (await withOverlay(page(), new Error("boom"))).text()).not.toContain("<summary>Build</summary>")
})

test("overlayMarkup escapes every field", () => {
  const html = overlayMarkup({ message: "<script>", file: "/a<b>.ts", line: 1, column: 2, frame: "</pre>", stack: "&" })
  expect(html).not.toContain("<script>")
  expect(html).toContain("/a&lt;b&gt;.ts:1:2")
  expect(html).toContain("&lt;/pre&gt;")
  expect(html).toContain("&amp;")
})

const addsALine: ChainStep = {
  name: "adds-a-line",
  files: /\.fake$/,
  sees: (path) => path.endsWith(".fake"),
  transform: (code) => ({
    code: `// added\n${code}`,
    map: { version: 3, sources: ["x"], names: [], mappings: ";AAAA;AACA;AACA;AACA;AACA" },
  }),
}

test("a transform that adds a line keeps the overlay location of a compiled module on the right line and column", async () => {
  const client = await buildFake("client-chain", "browser", [addsALine])
  const js = await client.result.outputs.find((output) => output.kind === "entry-point")!.text()
  const map = JSON.stringify({
    ...JSON.parse(await client.result.outputs.find((output) => output.kind === "sourcemap")!.text()),
    sources: [pathToFileURL(client.page).href],
  })
  const line = js.split("\n").findIndex((text) => text.includes("throw")) + 1
  const column = js.split("\n")[line - 1]!.indexOf("throw") + 1
  const served: Record<string, string> = {
    "http://localhost:3000/_bun/client/bundle.js": js,
    "http://localhost:3000/_bun/client/bundle.js.map": map,
  }
  const info = await clientOverlayInfo(
    {
      message: "Error: fake",
      stack: `Error: fake\n    at render (http://localhost:3000/_bun/client/bundle.js:${line}:${column})`,
    },
    async (url) => served[url],
  )
  expect([info.file, info.line, info.column]).toEqual([client.page, 5, 3])

  const server = await buildFake("server-chain", "bun", [addsALine])
  const error = new Error("fake")
  error.stack = `Error: fake\n    at render (${server.page}:4:3)`
  const found = await serverOverlayInfo(error, server.outdir)
  expect([found.file, found.line, found.column]).toEqual([server.page, 5, 3])
})

test("a frame of /_hamur/worker/<hash>.js is mapped through the worker's own map to app/workers/w.ts", async () => {
  const file = join(dir, "w.ts")
  await writeFile(file, SOURCE)
  const result = await Bun.build({ entrypoints: [file], sourcemap: "external", target: "browser", format: "esm" })
  const js =
    (await result.outputs.find((output) => output.kind === "entry-point")!.text()).replace(/\n*$/, "\n") +
    "//# sourceMappingURL=0123abcd.js.map\n"
  const map = JSON.stringify({
    ...JSON.parse(await result.outputs.find((output) => output.kind === "sourcemap")!.text()),
    sources: [pathToFileURL(file).href],
  })
  const line = js.split("\n").findIndex((text) => text.includes("throw")) + 1
  const column = js.split("\n")[line - 1]!.indexOf("throw") + 1
  const served: Record<string, string> = {
    "http://localhost:3000/_hamur/worker/0123abcd.js": js,
    "http://localhost:3000/_hamur/worker/0123abcd.js.map": map,
  }
  const info = await clientOverlayInfo(
    {
      message: "Error: broken",
      stack: `Error: broken\n    at render (http://localhost:3000/_hamur/worker/0123abcd.js:${line}:${column})`,
    },
    async (url) => served[url],
  )
  expect([info.file, info.line, info.column]).toEqual([file, 4, 3])
  expect(info.frame).toContain("> 4 |")
})

test("the SSR overlay's inline script posts a source link and logs a refused answer", async () => {
  const response = await withOverlay(
    new Response("<html><body></body></html>", { status: 500, headers: { "content-type": "text/html" } }),
    new Error("boom"),
    undefined,
    [],
    [],
    "/base/_hamur/open-in-editor",
  )
  const html = await response.text()
  expect(html).toContain(`data-hamur-editor="/base/_hamur/open-in-editor"`)
  const script = html.slice(html.lastIndexOf("<script>") + "<script>".length, html.lastIndexOf("</script>"))
  const attributes: Record<string, string> = {
    "data-hamur-file": "/app/a.ts",
    "data-hamur-line": "2",
    "data-hamur-column": "1",
  }
  const overlay = Object.assign(new EventTarget(), {
    querySelector: () => new EventTarget(),
    getAttribute: (name: string) => (name === "data-hamur-editor" ? "/base/_hamur/open-in-editor" : null),
    closest: () => ({ getAttribute: (name: string) => attributes[name] ?? null }),
  })
  const posted: Array<{ url: string; body: unknown }> = []
  const warned: unknown[] = []
  const fetch = async (url: string, init?: RequestInit) => {
    posted.push({ url, body: JSON.parse(String(init?.body)) })
    return new Response("app/x.ts is outside the app", { status: 403 })
  }
  new Function("document", "fetch", "setInterval", "location", "console", script)(
    { getElementById: () => overlay },
    fetch,
    () => 0,
    { href: "http://localhost/" },
    { warn: (text: unknown) => warned.push(text) },
  )
  overlay.dispatchEvent(new Event("click", { cancelable: true }))
  await Bun.sleep(10)
  expect(posted).toEqual([{ url: "/base/_hamur/open-in-editor", body: { file: "/app/a.ts", line: 2, column: 1 } }])
  expect(warned).toEqual(["[hamur] open-in-editor: app/x.ts is outside the app"])
})

test("the server overlay takes the code of the thrown value or of its cause", async () => {
  expect(
    (await serverOverlayInfo(createError({ status: 500, cause: new DiagnosticError("HAMUR_E0001", "two adapters") })))
      .code,
  ).toBe("HAMUR_E0001")
  expect((await serverOverlayInfo(createError({ status: 500, cause: new Error("plain") }))).code).toBeUndefined()
})

test("the overlay shows the code of an import guard refusal", async () => {
  const error = new ImportGuardError("HAMUR_E1371", "server/utils/db.ts is server-only (server/)", {
    at: "app/pages/index.ts:1:20",
  })
  const info = await serverOverlayInfo(createError({ status: 500, cause: error }))
  expect(info.code).toBe("HAMUR_E1371")
  expect(info.message).toContain("HAMUR_E1371 server/utils/db.ts is server-only")
})

test("JSX locator attributes do not shift diagnostics past the original expression", async () => {
  const page = join(dir, "page.tsx")
  const source = "export default () => <p>{missingName}</p>"
  const lineText = source.replace("<p", '<p data-hamur-src="page.tsx:1:22"')
  const column = lineText.indexOf("missingName") + 1
  const expected = source.indexOf("missingName") + 1
  await writeFile(page, source)
  const position = { file: page, line: 1, column, lineText }
  const message = "unknown name"
  expect(formatLog(dir, { message, position })).toStartWith(`page.tsx:1:${expected}: unknown name\n  1 | ${source}\n`)
  const chunks = join(dir, "jsx")
  await Bun.write(
    join(chunks, "index.js.map"),
    JSON.stringify({ sources: ["../page.tsx"], sourcesContent: [lineText] }),
  )
  const error = new Error(message)
  error.stack = `Error: unknown name\n    at Page (${page}:1:${column})`
  const info = await serverOverlayInfo(error, chunks)
  expect(info.column).toBe(expected)
  expect(info.frame).toContain(source)
  expect(info.stack).toContain(`${page}:1:${expected}`)
  await writeFile(page, lineText)
  expect(formatLog(dir, { message, position })).toContain(lineText)
  await writeFile(page, "an edit since the build")
  expect(formatLog(dir, { message, position })).toContain(lineText)
})
