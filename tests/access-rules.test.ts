import { afterAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join, relative } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, serveOutput, type FakeApp } from "./utils/app.ts"
import { freePort } from "./utils/ports.ts"
import { track } from "./utils/processes.ts"

const WRANGLER = process.env.HAMUR_TEST_WRANGLER

const page = (text: string) => `export default () => "<h1>${text}</h1>";`
const files = {
  "app/pages/index.ts": page("home page"),
  "app/pages/about.ts": page("open page"),
  "app/pages/admin.ts": page("admin page"),
  "app/pages/office.ts": page("office page"),
  "app/pages/office/plan.ts": page("plan page"),
  "app/pages/network.ts": page("network page"),
  "public/admin.html": "admin sheet",
  "public/office/report.pdf": "office report",
  "public/@team/index.html": "team index",
  "public/@team/a b+c.txt": "team notes",
  "public/sheet.html": "sheet",
  "public/notes.txt": "notes",
  "public/notes.txt.gz": "notes, smaller",
  "public/network/report.pdf": "network report",
  "public/packed/z.gz": "packed file",
  "public/sheets/index.html": "sheet list",
  "public/sheets/k.html": "sheet k",
  [`public/${"l".repeat(87)}.html`]: "long name",
  "public/open.txt": "open file",
}
const basicAuth = { username: "admin", password: "a-literal-password" }
const ipRestriction = { deny: ["0.0.0.0/0", "::/0"] }
const routeRules = {
  "/": { basicAuth },
  "/admin": { basicAuth },
  "/office/**": { basicAuth },
  "/@team/**": { basicAuth },
  "/sheet.html": { basicAuth },
  "/notes.txt": { basicAuth },
  "/network/**": { ipRestriction },
  "/packed/**": { basicAuth: false },
  "/packed/:file(.*\\.gz)": { basicAuth },
  "/sheets/:file(.*\\.html)": { basicAuth },
  [`/${"l".repeat(87)}`]: { basicAuth },
}
const OPEN = new Set(["/open.txt", "/about/index.html", "/about/_payload.json", "/404.html", "/_version.json"])
const CREDENTIALS = { authorization: `Basic ${btoa("admin:a-literal-password")}` }

const encoded = (text: string, pick: (char: string) => boolean) =>
  text.replace(/[^]/g, (char) =>
    pick(char) ? `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}` : char,
  )

function addressesOf(file: string): string[] {
  const route = file.replace(/(?:\/index)?\.html$/, "").replace(/\/_payload\.json$/, "")
  const found = new Set<string>()
  for (const path of new Set([file, route, `${route}.html`, `${route}/index`, `${route}/index.html`])) {
    const last = path.lastIndexOf("/") + 1
    const name = (pick: (char: string) => boolean) => path.slice(0, last) + encoded(path.slice(last), pick)
    for (const one of [
      path,
      encodeURI(path),
      path.split("/").map(encodeURIComponent).join("/"),
      encoded(path, (char) => char !== "/"),
      encoded(path, (char) => char !== "/").toLowerCase(),
      path.slice(0, 1) + encoded(path.slice(1), () => true),
      path.slice(0, 1) + path.slice(1).replaceAll("/", "%2F"),
      path.slice(0, 1) + path.slice(1).replaceAll("/", "%2f"),
      path.slice(0, 1) + path.slice(1).replaceAll("/", "%5C"),
      name((char) => char === "_" || char === "."),
      name((char) => /[a-z]/.test(char)),
      encoded(path, (char) => char !== "/").replaceAll("%", "%25"),
      path.toUpperCase(),
      path.replaceAll("/", "//"),
      `/${path}`,
      path.slice(0, last) + `/${path.slice(last)}`,
      path.slice(0, last) + `./${path.slice(last)}`,
      path.slice(0, last) + `%2E/${path.slice(last)}`,
      `/open/..${path}`,
      `/open/..%2F${path.slice(1)}`,
      `/_hamur/..%2F${path.slice(1)}`,
      `/app${path}`,
      `/en${path}`,
      `${path};a=b`,
      `${path}%00`,
      `${path}.`,
      `${path}%20`,
      `${path}.gz`,
      `${path}.br`,
    ])
      for (const end of ["", "/", "%2F"]) found.add(one + end)
  }
  return [...found].filter((address) => address.startsWith("/"))
}

async function publicFiles(root: string): Promise<Map<string, string>> {
  const dir = join(root, ".output/public")
  const found = new Map<string, string>()
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    const path = `/${relative(dir, join(entry.parentPath, entry.name))}`
    if (entry.isFile() && !/^\/(?:_worker\.js\/|_hamur\/|_routes|_headers|_redirects)/.test(path))
      found.set(path, await Bun.file(dir + path).text())
  }
  return found
}

const apps: FakeApp[] = []
const stops: Array<() => Promise<void>> = []
afterAll(async () => {
  await Promise.all(stops.map((stop) => stop()))
  await Promise.all(apps.map((app) => app.cleanup()))
})

async function serve(preset: string, root: string): Promise<string> {
  if (preset === "bun" || preset === "node") {
    const served = await serveOutput(root, preset)
    stops.push(served.stop)
    return served.origin
  }
  const bin = (await Bun.file(join(WRANGLER!, "package.json")).json()).bin
  const script = join(WRANGLER!, typeof bin === "string" ? bin : bin.wrangler)
  const port = freePort()
  const command =
    preset === "cloudflare" ? ["dev", "--config", ".output/wrangler.json"] : ["pages", "dev", ".output/public"]
  const child = track(
    Bun.spawn(["node", script, ...command, "--port", String(port), "--ip", "127.0.0.1"], {
      cwd: root,
      stdin: "ignore",
      stdout: "ignore",
      stderr: "ignore",
      env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" },
    }),
  )
  stops.push(async () => {
    child.kill()
    await child.exited
  })
  const origin = `http://127.0.0.1:${port}`
  for (const deadline = Date.now() + 90_000; Date.now() < deadline; await Bun.sleep(250))
    if (
      await fetch(origin).then(
        () => true,
        () => false,
      )
    )
      return origin
  throw new Error(`wrangler did not answer on ${origin}`)
}

const presets = ["bun", "node", ...(WRANGLER ? ["cloudflare", "cloudflare-pages"] : [])]
for (const [preset, baseURL] of presets.flatMap((preset) => ["/", "/app/"].map((base) => [preset, base] as const))) {
  describe(`access rules on the ${preset} preset at ${baseURL}`, () => {
    test("an access rule covers every address of its files", async () => {
      const app = await createApp(
        files,
        `export default { framework: "fake", preset: ${JSON.stringify(preset)}, app: { baseURL: ${JSON.stringify(baseURL)} }, prerender: { routes: ["/", "/about", "/admin", "/office", "/office/plan", "/network"] }, routeRules: ${JSON.stringify(routeRules)} };`,
      )
      apps.push(app)
      await build(await createContext({ rootDir: app.root }))
      const found = await publicFiles(app.root)
      const origin = await serve(preset, app.root)
      const base = baseURL.slice(0, -1)
      const guarded = new Map([...found].filter(([path]) => !OPEN.has(path)).map(([path, text]) => [text, path]))
      const passed: string[] = []
      const targets = [...guarded.values()].flatMap(addressesOf).flatMap((address) => [`${base}${address}`, address])
      const asked = [...new Set(targets)]
      while (asked.length)
        await Promise.all(
          asked.splice(0, 16).map(async (target) => {
            const answer = await fetch(origin + target)
            const file = guarded.get(await answer.text())
            if (file !== undefined) passed.push(`${target} answered ${file}`)
          }),
        )
      expect(passed).toEqual([])

      if (preset.startsWith("cloudflare") && base) return
      const inside = await fetch(`${origin}${base}/office/report.pdf`, { headers: CREDENTIALS })
      expect([inside.status, await inside.text()]).toEqual([200, "office report"])
      const open = await fetch(`${origin}${base}/open.txt`)
      expect([open.status, await open.text()]).toEqual([200, "open file"])
      expect(await (await fetch(`${origin}${base}/about`, { headers: { accept: "text/html" } })).text()).toContain(
        "open page",
      )
      expect((await fetch(`${origin}${base}/404`)).status).toBe(404)
    }, 300_000)
  })
}

test("a file under two access rules with different credentials opens with neither alone", async () => {
  const first = { username: "a", password: "one" }
  const second = { username: "b", password: "two" }
  const app = await createApp(
    { "app/pages/index.ts": page("home page"), "public/docs/index.html": "docs index" },
    `export default { framework: "fake", preset: "bun", routeRules: ${JSON.stringify({ "/docs.html": { basicAuth: first }, "/docs/**": { basicAuth: second } })} };`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const origin = await serve("bun", app.root)
  for (const { username, password } of [first, second])
    for (const path of ["/docs", "/docs/", "/docs/index.html"]) {
      const answer = await fetch(origin + path, {
        headers: { authorization: `Basic ${btoa(`${username}:${password}`)}` },
      })
      expect([username, path, answer.status]).toEqual([username, path, 401])
    }
}, 120_000)
