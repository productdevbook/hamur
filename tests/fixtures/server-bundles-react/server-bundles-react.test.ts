import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { findWorkerd } from "../../utils/workerd.ts"
import { posix } from "../../utils/paths.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("server-bundles-react")
})

afterAll(() => fixture.close())

async function holding(marker: string): Promise<string[]> {
  const server = join(fixture.root, ".output/server")
  const files = ((await readdir(server, { recursive: true })) as string[])
    .filter((file) => file.endsWith(".mjs"))
    .sort()
  const found: string[] = []
  for (const file of files) if ((await readFile(join(server, file), "utf8")).includes(marker)) found.push(posix(file))
  return found
}

test("bundles.json maps each branch page to its branch", async () => {
  expect(JSON.parse(await readFile(join(fixture.root, ".output/server/bundles.json"), "utf8"))).toEqual({
    "/admin": "admin",
    "/blog/:slug": "blog",
  })
})

test("the function a page reads is only in its branch's bundle", async () => {
  expect(await holding("admin-read-marker-530")).toEqual(["admin/index.mjs"])
  expect(await holding("blog-read-marker-530")).toEqual(["blog/index.mjs"])
  expect(await holding("main-page-530")).not.toContain("admin/index.mjs")
})

test("the built app answers a branch page and a main-bundle page", async () => {
  const admin = await fixture.fetch("/admin", { headers: { accept: "text/html" } })
  expect(admin.status).toBe(200)
  const html = await admin.text()
  expect(html).toContain("<h1>Admin 3 users</h1>")
  expect(html).toContain("admin-read-marker-530")
  expect(await fixture.html("/blog/first")).toContain("<h1>Post first</h1>")
  expect(await fixture.html("/")).toContain("main-page-530")
})

const loaded = async (app: Fixture) => (await app.json<{ loaded: string[] }>("/api/loaded")).loaded

async function loadsLazily(app: Fixture): Promise<void> {
  expect(await loaded(app)).toEqual([])
  expect((await app.fetch("/")).status).toBe(200)
  expect(await loaded(app)).toEqual([])
  expect(await app.html("/admin")).toContain("<h1>Admin 3 users</h1>")
  expect(await loaded(app)).toEqual(["admin"])
  expect(await app.html("/admin")).toContain("<h1>Admin 3 users</h1>")
  expect(await loaded(app)).toEqual(["admin"])
  expect(await app.html("/blog/first")).toContain("<h1>Post first</h1>")
  expect(await loaded(app)).toEqual(["admin", "blog"])
}

test("in process, a branch is evaluated on the first request that needs it and kept", async () => {
  const app = await buildFixture("server-bundles-react")
  try {
    ;(globalThis as { __branchesLoaded?: string[] }).__branchesLoaded = undefined
    await loadsLazily(app)
  } finally {
    await app.close()
  }
}, 120_000)

for (const runtime of ["bun", "node"] as const) {
  test(`${runtime} serves /admin from server/admin/index.mjs on the first request only`, async () => {
    const app = await buildFixture("server-bundles-react", { preset: runtime, serve: runtime })
    try {
      await loadsLazily(app)
    } finally {
      await app.close()
    }
  }, 120_000)
}

describe("cloudflare", () => {
  if (!findWorkerd()) {
    test.skip("workerd not found; skipping (CI installs it)", () => {})
    return
  }
  test("the Worker uploads the branch modules beside it and loads one on its first request", async () => {
    const app = await buildFixture("server-bundles-react", { preset: "cloudflare", serve: "workerd" })
    try {
      const wrangler = JSON.parse(await readFile(join(app.root, ".output/wrangler.json"), "utf8"))
      expect(wrangler.no_bundle).toBe(true)
      expect(wrangler.find_additional_modules).toBe(true)
      expect(wrangler.rules).toEqual([{ type: "ESModule", globs: ["**/*.mjs"] }])
      expect(await Bun.file(join(app.root, ".output/server/admin/index.mjs")).exists()).toBe(true)
      await loadsLazily(app)
    } finally {
      await app.close()
    }
  }, 120_000)
})

describe("vercel", () => {
  let app: Fixture
  beforeAll(async () => {
    app = await buildFixture("server-bundles-react", { preset: "vercel" })
  }, 120_000)
  afterAll(() => app.close())

  test("each branch is a function beside the main one, with only its own bundle", async () => {
    const functions = join(app.root, ".vercel/output/functions")
    for (const id of ["admin", "blog"]) {
      const other = id === "admin" ? "blog" : "admin"
      const func = join(functions, `_hamur/branch/${id}.func`)
      expect(await Bun.file(join(func, `${id}/index.mjs`)).exists()).toBe(true)
      expect(await Bun.file(join(func, `${other}/index.mjs`)).exists()).toBe(false)
      expect(await Bun.file(join(func, "index.mjs")).exists()).toBe(true)
      expect(await Bun.file(join(func, ".vc-config.json")).json()).toEqual(
        await Bun.file(join(functions, "__hamur.func/.vc-config.json")).json(),
      )
    }
    expect(await Bun.file(join(functions, "__hamur.func/admin/index.mjs")).exists()).toBe(true)
  })

  test("config.json routes each branch's pages to its function before the main one", async () => {
    const { routes } = (await Bun.file(join(app.root, ".vercel/output/config.json")).json()) as {
      routes: Array<Record<string, string>>
    }
    const dests = routes.filter((route) => route.dest).map((route) => [route.src, route.dest])
    expect(dests).toEqual([
      ["^/admin/?$", "/_hamur/branch/admin"],
      ["^/blog/[^/]+/?$", "/_hamur/branch/blog"],
      ["^/.*$", "/__hamur"],
    ])
    expect(routes.findIndex((route) => route.handle === "filesystem")).toBeLessThan(
      routes.findIndex((route) => route.dest === "/_hamur/branch/admin"),
    )
  })
})

describe("netlify", () => {
  let app: Fixture
  beforeAll(async () => {
    app = await buildFixture("server-bundles-react", { preset: "netlify" })
  }, 120_000)
  afterAll(() => app.close())

  test("each branch is a function with its pages as its path", async () => {
    const functions = join(app.root, ".netlify/v1/functions")
    const admin = await readFile(join(functions, "hamur-branch-admin.mjs"), "utf8")
    expect(admin).toContain('export { default } from "./server/app/index.mjs"')
    expect(admin).toContain('"path":["/admin"]')
    expect(admin).toContain('"preferStatic":true')
    expect(await readFile(join(functions, "hamur-branch-blog.mjs"), "utf8")).toContain('"path":["/blog/:slug"]')
    expect(await readFile(join(functions, "server/server.mjs"), "utf8")).toContain('"path":"/*"')
    expect(await Bun.file(join(functions, "server/app/admin/index.mjs")).exists()).toBe(true)
  })
})

test("static ignores the branches", async () => {
  const app = await buildFixture("server-bundles-react", { preset: "static" })
  try {
    expect(await Bun.file(join(app.root, ".output/server/bundles.json")).exists()).toBe(false)
    expect(await Bun.file(join(app.root, ".output/server/admin/index.mjs")).exists()).toBe(false)
    const files = (await readdir(join(app.root, ".output/public"), { recursive: true })) as string[]
    expect(files.filter((file) => file.includes("bundles.json"))).toEqual([])
  } finally {
    await app.close()
  }
}, 120_000)
