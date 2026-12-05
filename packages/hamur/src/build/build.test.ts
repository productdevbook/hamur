import { afterEach, expect, spyOn, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { addRouteRules, defineModule } from "../kit/index.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { diagnostic } from "../shared/diagnostics.ts"

let app: FakeApp | undefined
afterEach(() => app?.cleanup())

const publicFiles = {
  "public/robots.txt": "User-agent: *\n",
  "public/.env": "SECRET=1",
  "public/.DS_Store": "x",
  "public/.well-known/security.txt": "Contact: mailto:a@example.com\n",
  "public/.well-known/.hidden": "inside well-known",
  "public/a/ok.txt": "ok",
  "public/a/.hidden": "x",
  "public/.git/config": "[core]",
}

async function walk(dir: string, prefix = ""): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(join(dir, prefix), { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name
    found.push(...(entry.isDirectory() ? await walk(dir, path) : [path]))
  }
  return found
}

const OWN = [".well-known/.hidden", ".well-known/security.txt", "a/ok.txt", "robots.txt"]
const PUBLISHED = [
  ".well-known/.hidden",
  ".well-known/security.txt",
  "_payloads.json",
  "_version.json",
  "a/ok.txt",
  "robots.txt",
]

test("the build publishes no dotfile of public/ except below .well-known/, and warns once per skipped entry", async () => {
  app = await createApp(
    { "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ...publicFiles },
    `export default { framework: "fake", preset: "bun" };`,
  )
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const hamur = await createContext({ rootDir: app.root })
    await build(hamur)
    const skipped = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("is not published"))
    expect(skipped.toSorted()).toEqual(
      [".DS_Store", ".env", ".git", "a/.hidden"].map(
        (name) =>
          "[hamur] " +
          diagnostic(
            "HAMUR_W1185",
            `public/${name} is not published (dotfiles are skipped; only public/.well-known/ is)`,
          ),
      ),
    )

    const published = (await walk(join(app.root, ".output/public"))).filter((path) => !path.startsWith("_hamur/"))
    expect(published.toSorted()).toEqual(PUBLISHED)

    const table = (await Bun.file(join(app.root, ".output/server/public-assets.json")).json()) as {
      files: Record<string, unknown>
    }
    expect(Object.keys(table.files).filter((path) => !path.startsWith("_hamur/"))).toEqual(PUBLISHED)

    const source = await hamur.vfs.source("#hamur/client-paths", "client")
    const listed = (JSON.parse(source.replace(/^export default /, "").replace(/;\s*$/, "")) as { public: string[] })
      .public
    expect(listed).toEqual(OWN.map((path) => `/${path}`))
  } finally {
    warn.mockRestore()
  }
})

test("a rule a module adds in server:extend is on the built route's answer and in getRouteRules", async () => {
  app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "/m": `import { getRouteRules } from "hamur/server";\nexport default (event) => Response.json(getRouteRules(event));`,
    },
    `export default { framework: "fake", preset: "bun" };`,
  )
  await linkPackages(app.root)
  const module = defineModule({
    meta: { name: "rules" },
    setup(_options, hamur) {
      hamur.hooks.hook("server:extend", (routes) => {
        if (routes.some((route) => route.path === "/m")) addRouteRules({ "/m": { headers: { "x-m": "1" } } })
      })
    },
  })
  const hamur = await createContext({ rootDir: app.root, overrides: { modules: [module] } })
  await build(hamur)
  const server = await import(join(app.root, ".output/server/index.mjs"))
  const answer: Response = await server.default.fetch(new Request("http://localhost/m"))
  expect(answer.headers.get("x-m")).toBe("1")
  expect(await answer.json()).toEqual({ headers: { "x-m": "1" } })
}, 60_000)

test("a route rule naming a layout no file has fails the build", async () => {
  app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `export default { framework: "fake", routeRules: { "/admin/**": { appLayout: "wide" } } };`,
  )
  const hamur = await createContext({ rootDir: app.root })
  await expect(build(hamur)).rejects.toThrow(
    'routeRules["/admin/**"].appLayout names "wide", which is not in app/layouts',
  )
}, 60_000)

test("a route rule with appMiddleware fails at load and names the folder config", async () => {
  app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `export default { framework: "fake", routeRules: { "/admin/**": { appMiddleware: ["auth"] } } };`,
  )
  await expect(createContext({ rootDir: app.root })).rejects.toThrow(
    'routeRules["/admin/**"].appMiddleware was removed; put the middleware in app/pages/admin/_meta.ts',
  )
}, 60_000)
