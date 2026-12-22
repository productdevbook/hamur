import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { parse } from "../packages/hamur/src/shared/serialize.ts"
import { createApp, type FakeApp } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))
const reading = (handler: string, reads: string, more = "") =>
  `import { param, read } from "hamur/app";
import { ${handler} } from "#server";
${more}
export const reads = { ${reads} };
export default ({ children = "" }) => "page" + children;`

const files = {
  "app/layouts/default.ts": reading("getMe", "me: read(getMe)"),
  "app/layouts/team.ts": reading("getMe", "me: read(getMe)"),
  "app/pages/chosen.ts": `import { setPageLayout } from "hamur/app";
export const meta = { ssr: false, layout: false, middleware: (to, from, ctx) => { setPageLayout("team", ctx); } };
export default () => "chosen";`,
  "app/pages/index.ts": `export default () => '<a href="/posts/one">one</a><a href="/browser">browser</a><a href="/slow">slow</a><a href="/plain">plain</a><a href="/chosen">chosen</a><a href="/stock">stock</a>';`,
  "app/pages/stock.ts": `import { read } from "hamur/app";
const unitsLeft = (_input, { signal, runtimeConfig }) => ({ text: "units left", aborted: signal.aborted, base: runtimeConfig.app.baseURL });
export const meta = { layout: false };
export const reads = { stock: read(unitsLeft) };
export default () => "stock";`,
  "app/pages/posts/[id].ts": reading("getPost", 'post: read(getPost, { id: param("id") })'),
  "app/pages/browser.ts": reading("getMe", "me: read(getMe)", "export const meta = { ssr: false };"),
  "app/pages/plain.ts": `export const meta = { ssr: false, layout: false };
export const search = { "~standard": { version: 1, vendor: "test", validate(value) { if (typeof document === "undefined") throw new Error("read on the server"); return { value }; } } };
export default () => "plain";`,
  "app/pages/slow.ts": reading("getSlow", "slow: read(getSlow, {}, { lazy: true })"),
  "server/index.ts": `export { getMe, getPost, getSlow } from "./posts.ts";`,
  "server/posts.ts": `import { defineHandler, std } from "hamur/server";
export const getMe = defineHandler({ method: "GET", handler: () => ({ name: "build" }) });
export const getPost = defineHandler({ method: "GET", input: std.object({ id: std.string() }), handler: ({ id }) => ({ title: "Post " + id }) });
export const getSlow = defineHandler({ method: "GET", input: std.object({}), handler: async () => { await new Promise((done) => setTimeout(done, 5)); return "late"; } });`,
}

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

async function built(preset: string) {
  const app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG};
export default defineConfig(() => ({ framework: "fake", preset: "${preset}", logLevel: "silent", prerender: { routes: ["/", "/posts/one"] } }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const file = (name: string) => Bun.file(join(app.root, ".output/public", name))
  const payload = async (name: string) =>
    parse(await file(name).text()) as { data: unknown; reads?: Record<string, Record<string, unknown>> }
  return { file, payload, publicDir: join(app.root, ".output/public") }
}

let site: Awaited<ReturnType<typeof built>>
beforeAll(async () => {
  site = await built("static")
}, 120_000)

const ME = { "layout:default": { me: { name: "build" } } }

test("the payload file of a page holds the values of its reads and those of its layout", async () => {
  expect(await site.payload("posts/one/_payload.json")).toMatchObject({
    data: {},
    reads: { ...ME, "posts-id": { post: { title: "Post one" } } },
  })
  expect((await site.payload("_payload.json")).reads).toEqual(ME)
})

test("the payload file of a page with ssr: false holds them although its document does not", async () => {
  const html = await site.file("browser/index.html").text()
  expect(parse(/id="__hamur_payload">([\s\S]*?)<\/script>/.exec(html)![1]!)).not.toHaveProperty("reads")
  expect((await site.payload("browser/_payload.json")).reads).toEqual({ ...ME, browser: { me: { name: "build" } } })
})

test("a page with ssr: false and no reads is not run at the build for the reads of a layout it does not use", async () => {
  expect(await site.file("plain/index.html").exists()).toBe(true)
  expect(await site.payload("plain/_payload.json")).not.toHaveProperty("reads")
})

test("a page with ssr: false and no reads whose middleware sets a layout with reads has them in its file", async () => {
  expect((await site.payload("chosen/_payload.json")).reads).toEqual({ "layout:team": { me: { name: "build" } } })
})

test("a function of app/ a page reads runs at the build, and its code is in a client chunk too", async () => {
  const { reads } = await site.payload("stock/_payload.json")
  expect(reads).toEqual({ stock: { stock: { text: "units left", aborted: false, base: "/" } } })
  const chunks = await Array.fromAsync(new Bun.Glob("**/*.js").scan({ cwd: site.publicDir }), (name) =>
    Bun.file(join(site.publicDir, name)).text(),
  )
  expect(chunks.filter((text) => text.includes("units left"))).toHaveLength(1)
})

test("a lazy read is in the file, settled", async () => {
  const { reads } = await site.payload("slow/_payload.json")
  expect(await reads!.slow!.slow).toBe("late")
})

test("on a server preset a prerendered page with reads alone has a file that holds them and is not listed as empty", async () => {
  const server = await built("bun")
  expect((await server.payload("posts/one/_payload.json")).reads).toHaveProperty("posts-id")
  const list = JSON.parse(await server.file("_payloads.json").text()) as { empty?: string[] }
  expect(list.empty ?? []).toEqual([])
}, 120_000)
