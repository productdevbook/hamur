import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, rm, symlink, mkdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse } from "../../../packages/hamur/src/shared/serialize.ts"
import { refreshesTo } from "../../../packages/hamur/src/build/prerender.ts"
import { generate } from "../../../packages/hamur/src/cli/commands/build.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"
import { textOutput } from "../../utils/cli-output.ts"

const REPO = join(import.meta.dir, "../../..")
let root: string
let warnings: string[] = []
const out: string[] = []

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-fixture-static-react-"))
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await mkdir(join(root, "node_modules/@hamur"), { recursive: true })
  await symlink(join(REPO, "packages/hamur"), join(root, "node_modules/hamur"))
  await symlink(join(REPO, "packages/adapter-react"), join(root, "node_modules/@hamur/adapter-react"))
  for (const name of await readdir(join(REPO, "packages/adapter-react/node_modules"))) {
    if (name !== "@hamur" && name !== "hamur" && !name.startsWith("."))
      await symlink(join(REPO, "packages/adapter-react/node_modules", name), join(root, "node_modules", name))
  }
  const warn = console.warn
  console.warn = (...args: unknown[]) => void warnings.push(args.join(" "))
  try {
    await generate.run({
      root,
      values: {},
      positionals: [],
      debug: false,
      config: {},
      out: textOutput((line) => void out.push(line)),
    })
  } finally {
    console.warn = warn
  }
})

afterAll(() => rm(root, { recursive: true, force: true }))

const file = (path: string) => Bun.file(join(root, ".output", path))
const payload = (html: string) =>
  parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!) as Record<
    string,
    unknown
  >

test("generate writes only .output/public: every static route and every linked page, crawled", async () => {
  expect(await file("server/index.mjs").exists()).toBe(false)
  expect(await file("public/index.html").text()).toContain("<h1>Home from the loader</h1>")
  expect(await file("public/about/index.html").text()).toContain("<h1>About static</h1>")
  expect(await file("public/blog/hello/index.html").text()).toContain('<h1 data-slug="hello">Post hello</h1>')
  expect(await file("public/blog/second/index.html").text()).toContain("Post second")
  const info = await file("hamur.json").json()
  expect(info.preset).toBe("static")
  expect(info.prerendered).toEqual(["/", "/about", "/blog/hello", "/blog/second", "/old"])
})

test("every page gets a payload file in the serializer's format, taken from its own payload; nothing is written below _hamur/data", async () => {
  for (const [path, dir] of [
    ["/", ""],
    ["/about", "about/"],
    ["/blog/hello", "blog/hello/"],
  ] as const) {
    const page = payload(await file(`public/${dir}index.html`).text())
    expect(parse(await file(`public/${dir}_payload.json`).text())).toEqual({
      route: page.route,
      data: page.data,
      reads: page.reads,
      state: page.state,
      buildId: page.buildId,
      urlReads: page.urlReads,
    })
    expect(page.buildId, path).toMatch(/^[0-9a-f]{16}$/)
  }
  expect(parse(await file("public/_payload.json").text())).toMatchObject({
    route: "index",
    reads: { index: { index: { greeting: "Home from the loader" } } },
  })
  expect(parse(await file("public/blog/hello/_payload.json").text())).toMatchObject({
    route: "blog-slug",
    reads: { "blog-slug": { post: { title: "Post hello" } } },
  })
  expect(await readdir(join(root, ".output/public/_hamur")).then((names) => names.includes("data"))).toBe(false)
})

test("200.html is the SPA shell and 404.html the error page", async () => {
  const shell = await file("public/200.html").text()
  expect(shell).toContain('<div id="__hamur"></div>')
  expect(shell).toContain("<title>Static app</title>")
  expect(payload(shell)).toEqual({
    data: {},
    state: {},
    config: { public: { site: "static" } },
    serverRendered: false,
    buildId: payload(await file("public/index.html").text()).buildId,
  })
  const missing = await file("public/404.html").text()
  expect(payload(missing).error).toEqual({ status: 404, message: "Not Found", url: "/" })
})

test("errorPages [404, 500] writes both through the app error page with their status", async () => {
  for (const status of [404, 500]) {
    const html = await file(`public/${status}.html`).text()
    expect(payload(html).error).toMatchObject({ status })
    expect(html).toContain(`${status}`)
  }
  expect(await file("public/403.html").exists()).toBe(false)
})

test("app/redirect renders the file of a 301 rule, with a meta refresh to the target", async () => {
  const html = await file("public/old/index.html").text()
  expect(html).toContain("<h1>Moved (301)</h1>")
  expect(html).toContain('data-redirect="/old"')
  expect(refreshesTo(html, "/about")).toBe(true)
  expect(html).not.toContain("<title>Redirecting</title>")
})

test("a dynamic route no page links to is reported as unseen", () => {
  expect(warnings).toContain(
    "[hamur] " +
      diagnostic(
        "HAMUR_W1206",
        'Prerender wrote no path for routes marked for prerender: /docs/**:path (app/pages/docs/[...path].tsx); give them entries, link to them, or set prerender.onUnseenRoutes: "ignore"',
      ),
  )
})
