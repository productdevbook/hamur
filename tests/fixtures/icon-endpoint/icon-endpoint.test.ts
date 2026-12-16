import { afterAll, describe, expect, test } from "bun:test"
import { cp } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import icon from "../../../packages/icon/src/index.ts"

const prepare = async (root: string) => {
  for (const prefix of ["mdi", "lucide"])
    await cp(join(import.meta.dir, "iconify-json", prefix), join(root, "node_modules/@iconify-json", prefix), {
      recursive: true,
    })
}
const fixtures: Fixture[] = []

afterAll(async () => {
  for (const fixture of fixtures) await fixture.close()
})

describe.each(["bun", "node", "cloudflare"])("%s preset", (preset) => {
  let app: Fixture

  test("builds", async () => {
    app = await buildFixture("icon-endpoint", { preset, prepare })
    fixtures.push(app)
  }, 120_000)

  test("answers one icon body for ?icons=home", async () => {
    const response = await app.fetch("/_hamur/icons/mdi.json?icons=home")
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("public, max-age=604800")
    const body = (await response.json()) as {
      prefix: string
      icons: Record<string, { body: string; width: number; height: number }>
      not_found?: string[]
    }
    expect(body.prefix).toBe("mdi")
    expect(Object.keys(body.icons)).toEqual(["home"])
    expect(body.icons.home!.body).toContain("M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z")
    expect(body.not_found).toBeUndefined()
  })

  test("resolves an alias, lists a missing icon in not_found, 404 when none exists", async () => {
    const body = (await app.json("/_hamur/icons/mdi.json?icons=house,nope")) as {
      icons: Record<string, unknown>
      not_found: string[]
    }
    expect(Object.keys(body.icons)).toEqual(["house"])
    expect(body.not_found).toEqual(["nope"])
    const none = await app.fetch("/_hamur/icons/mdi.json?icons=nope")
    expect(none.status).toBe(404)
    expect(await none.json()).toEqual({ error: "icon mdi:nope not found" })
    expect((await app.fetch("/_hamur/icons/nope.json?icons=home")).status).toBe(404)
  })

  test('"local" bundles every @iconify-json package of the app', async () => {
    expect(Object.keys(((await app.json("/_hamur/icons/lucide.json?icons=sun")) as { icons: object }).icons)).toEqual([
      "sun",
    ])
  })
})

test("serverBundle { collections } leaves the other collections out", async () => {
  const app = await buildFixture("icon-endpoint", {
    preset: "bun",
    prepare,
    config: { use: [icon({ serverBundle: { collections: ["mdi"] } })] },
  })
  fixtures.push(app)
  expect((await app.fetch("/_hamur/icons/mdi.json?icons=home")).status).toBe(200)
  expect(await (await app.fetch("/_hamur/icons/lucide.json?icons=sun")).json()).toEqual({
    error: "collection lucide not found",
  })
}, 120_000)
