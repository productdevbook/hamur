import { staticEncoder } from "./encode.ts"
import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { pathToFileURL } from "node:url"
import type { Manifest } from "../build/context.ts"
import { contentETag, type PublicAsset } from "./public-assets.ts"
import { sharedClientFiles, staticRoutes, type StaticRoutesOption } from "./static-routes.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const fallback = () => new Response("handler")

async function publicDir(
  written: Record<string, string>,
  listed: number,
  extra: Record<string, Partial<PublicAsset>> = {},
): Promise<Pick<StaticRoutesOption, "dir" | "table">> {
  const root = await mkdtemp(join(tmpdir(), "hamur-static-routes-"))
  dirs.push(root)
  const files: Record<string, PublicAsset> = {}
  for (let i = 0; i < listed; i++)
    files[`_hamur/chunk-${i}.js`] = { size: 10, etag: `"a-${i.toString(16).padStart(16, "0")}"` }
  for (const [path, content] of Object.entries(written)) {
    await mkdir(dirname(join(root, "public", path)), { recursive: true })
    await writeFile(join(root, "public", path), content)
    const bytes = new TextEncoder().encode(content)
    files[path] = { size: bytes.length, etag: contentETag(bytes), ...extra[path] }
  }
  return { dir: pathToFileURL(join(root, "public/")), table: files }
}

const option = (
  paths: Pick<StaticRoutesOption, "dir" | "table">,
  files: string[],
  more: Partial<StaticRoutesOption> = {},
) =>
  ({
    ...paths,
    files,
    baseURL: "/",
    assetsPath: "_hamur/",
    max: 52428800,
    securityHeaders: { "x-content-type-options": "nosniff" },
    caseSensitive: true,
    ...more,
  }) satisfies StaticRoutesOption

test("a table of 10,000 hashed files and three shared files registers the three, in their order", async () => {
  const shared = { "_hamur/entry-1.js": "entry", "_hamur/app-2.js": "app", "_hamur/app-3.css": "body{}" }
  const paths = await publicDir(shared, 10_000)
  expect(staticRoutes(option({ ...paths, table: undefined }, Object.keys(shared)), fallback)).toEqual({})
  const routes = staticRoutes(option(paths, Object.keys(shared)), fallback)
  expect(Object.keys(routes)).toEqual(["/_hamur/entry-1.js", "/_hamur/app-2.js", "/_hamur/app-3.css"])
  const css = routes["/_hamur/app-3.css"]!
  expect(css.GET).toBe(css.HEAD!)
  expect(css.POST).toBe(fallback)
  const response = css.GET as Response
  expect(await response.clone().text()).toBe("body{}")
  expect(Object.fromEntries(response.headers)).toEqual({
    "content-type": "text/css; charset=utf-8",
    "cache-control": "public, max-age=31536000, immutable",
    etag: contentETag(new TextEncoder().encode("body{}")),
    "accept-ranges": "bytes",
    "content-length": "6",
    "x-content-type-options": "nosniff",
  })
})

test("a shared file with precompressed variants, a file a route rule matches, or one missing from the table stays on the handler", async () => {
  const shared = { "_hamur/entry-1.js": "entry", "_hamur/app-2.js": "app", "_hamur/ruled-3.js": "ruled" }
  const paths = await publicDir(shared, 3, { "_hamur/app-2.js": { encodings: ["br"] } })
  const routes = staticRoutes(
    option(paths, [...Object.keys(shared), "_hamur/missing-4.js", "_hamur/entry-1.js"], {
      rules: { "/_hamur/ruled-3.js": { headers: { "x-rule": "on" } } },
    }),
    fallback,
  )
  expect(Object.keys(routes)).toEqual(["/_hamur/entry-1.js"])
})

test("with server.compress, a file of the threshold or more is answered from memory as the handler's compression would answer it", async () => {
  const shared = {
    "_hamur/big-1.js": "x".repeat(2000),
    "_hamur/small-2.js": "y".repeat(10),
    "_hamur/font-3.woff2": "z".repeat(2000),
  }
  const paths = await publicDir(shared, 0)
  const routes = staticRoutes(
    option(paths, Object.keys(shared)),
    fallback,
    staticEncoder({ threshold: 1024, encodings: ["gzip"] }),
  )
  const ask = (path: string, headers: Record<string, string> = {}, method = "GET") =>
    (routes[path]![method as "GET"] as (request: Request) => Promise<Response>)(
      new Request(`http://localhost${path}`, { method, headers }),
    )
  const plain = await ask("/_hamur/big-1.js")
  expect([plain.status, plain.headers.get("content-encoding"), (await plain.text()).length]).toEqual([200, null, 2000])
  const gzipped = await ask("/_hamur/big-1.js", { "accept-encoding": "gzip, br" })
  const etag = plain.headers.get("etag")!
  expect([gzipped.status, gzipped.headers.get("content-encoding"), gzipped.headers.get("vary")]).toEqual([
    200,
    "gzip",
    "Accept-Encoding",
  ])
  expect(gzipped.headers.get("etag")).toBe(`${etag.slice(0, -1)}-gzip"`)
  expect(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(await gzipped.arrayBuffer())))).toBe("x".repeat(2000))
  const head = await ask("/_hamur/big-1.js", { "accept-encoding": "gzip" }, "HEAD")
  expect([head.headers.get("etag"), head.headers.get("content-length")]).toEqual([gzipped.headers.get("etag"), null])
  const refused = await ask("/_hamur/big-1.js", { "accept-encoding": "br" })
  expect(refused.headers.get("content-encoding")).toBeNull()
  const revalidated = await ask("/_hamur/big-1.js", { "accept-encoding": "gzip", "if-none-match": etag })
  expect(revalidated.status).toBe(304)
  expect(routes["/_hamur/small-2.js"]!.GET).toBeInstanceOf(Response)
  expect(routes["/_hamur/font-3.woff2"]!.GET).toBeInstanceOf(Response)
})

test("server.staticRoutesMax counts the shared files in their order; 0 or no files registers none", async () => {
  const shared = { "_hamur/entry-1.js": "1234", "_hamur/app-2.js": "123456", "_hamur/app-3.js": "12" }
  const paths = await publicDir(shared, 0)
  expect(Object.keys(staticRoutes(option(paths, Object.keys(shared), { max: 7 }), fallback))).toEqual([
    "/_hamur/entry-1.js",
    "/_hamur/app-3.js",
  ])
  expect(staticRoutes(option(paths, Object.keys(shared), { max: 0 }), fallback)).toEqual({})
  expect(staticRoutes(option(paths, []), fallback)).toEqual({})
})

test("the shared client files are the entry, then the JS and CSS of the app modules, the plugins and app/app, then the global CSS, each once", () => {
  const manifest: Manifest = {
    publicPath: "https://cdn.example.com/_hamur/",
    entry: "https://cdn.example.com/_hamur/entry.js",
    css: ["https://cdn.example.com/_hamur/app.css", "https://fonts.example.com/font.css"],
    app: { js: ["https://cdn.example.com/_hamur/shared.js", "https://cdn.example.com/_hamur/modules.js"], css: [] },
    plugins: { js: ["https://cdn.example.com/_hamur/shared.js", "https://cdn.example.com/_hamur/plugin.js"], css: [] },
    root: { js: ["https://cdn.example.com/_hamur/root.js"], css: ["https://cdn.example.com/_hamur/root.css"] },
    routes: { index: { js: ["https://cdn.example.com/_hamur/page.js"], css: [] } },
  }
  expect(sharedClientFiles(manifest, "_hamur/")).toEqual([
    "_hamur/entry.js",
    "_hamur/shared.js",
    "_hamur/modules.js",
    "_hamur/plugin.js",
    "_hamur/root.js",
    "_hamur/root.css",
    "_hamur/app.css",
  ])
  expect(sharedClientFiles({ entry: "", css: [], routes: {} }, "_hamur/")).toEqual([])
})

test("the shared client files include the chunks the app modules, the plugins and app/app import statically", () => {
  const url = (name: string) => `/_hamur/${name}`
  const manifest: Manifest = {
    publicPath: "/_hamur/",
    entry: url("entry.js"),
    css: [url("app.css")],
    app: { js: [url("modules.js")], css: [] },
    root: { js: [url("root.js")], css: [] },
    routes: { index: { js: [url("page.js")], css: [] } },
    chunks: {
      urls: [url("modules.js"), url("page.js"), url("react.js"), url("root.js"), url("util.js")],
      keys: ["modules", "page", "react", "root", "util"],
      imports: [[4, 2], [2], [], [4], []],
    },
  }
  expect(sharedClientFiles(manifest, "_hamur/")).toEqual([
    "_hamur/entry.js",
    "_hamur/util.js",
    "_hamur/react.js",
    "_hamur/modules.js",
    "_hamur/root.js",
    "_hamur/app.css",
  ])
})
