import { join } from "node:path"
import { afterEach, expect, test } from "bun:test"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const LOAD_TIMEOUT = 60_000
const apps: FakeApp[] = []
const servers: ServedOutput[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((served) => served.stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const count = (key: string) =>
  `globalThis.__spy = { ...globalThis.__spy, ${key}: (globalThis.__spy?.${key} ?? 0) + 1 };`

const files = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/blog/[slug].ts": `import { read } from "hamur/app";
import spy from "../../middleware/spy.ts";
const loadPost = () => { ${count("read")} return {}; };
export const entries = [{ slug: "a" }, { slug: "b" }];
export const meta = { middleware: [spy], dynamicParams: false };
export const reads = { post: read(loadPost) };
export default (params) => "<h1>post " + params.slug + "</h1>";`,
  "app/middleware/spy.ts": `export default () => { ${count("middleware")} };`,
  "/spy": `export default () => JSON.stringify(globalThis.__spy ?? {});`,
}

for (const runtime of ["bun", "node"] as const) {
  test(
    `on ${runtime} an unlisted value answers 404 without route middleware or read, and a listed one renders`,
    async () => {
      const app = await createApp(
        files,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}", prerender: { ignore: ["/blog/b"] } }));`,
      )
      apps.push(app)
      await build(await createContext({ rootDir: app.root }))
      const served = await serveOutput(app.root, runtime)
      servers.push(served)
      const spy = async () => (await (await fetch(`${served.origin}/spy`)).json()) as Record<string, number>

      const lost = await fetch(`${served.origin}/blog/c`, { headers: { accept: "text/html" } })
      expect(lost.status).toBe(404)
      expect(await lost.text()).toContain("Page Not Found: /blog/c")
      expect((await fetch(`${served.origin}/blog/c`, { headers: { accept: "application/json" } })).status).toBe(404)
      expect(await spy()).toEqual({})

      // /blog/a is prerendered and served as a file; /blog/b is listed but left out of the prerender, so the server renders it
      for (const slug of ["a", "b"]) {
        const found = await fetch(`${served.origin}/blog/${slug}`, { headers: { accept: "text/html" } })
        expect(found.status).toBe(200)
        expect(await found.text()).toContain(`post ${slug}`)
      }
      expect(await spy()).toEqual({ middleware: 1, read: 1 })
    },
    LOAD_TIMEOUT,
  )
}

test(
  "a not-found component covering the route shows the 404 of an unlisted value",
  async () => {
    const app = await createApp(
      { ...files, "app/pages/blog/[slug].not-found.ts": `export default () => "<h1>no such post</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
    )
    apps.push(app)
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "bun")
    servers.push(served)
    const lost = await fetch(`${served.origin}/blog/c`, { headers: { accept: "text/html" } })
    expect(lost.status).toBe(404)
    expect(await lost.text()).toContain("no such post")
    expect((await (await fetch(`${served.origin}/spy`)).json()) as Record<string, number>).toEqual({})
  },
  LOAD_TIMEOUT,
)
