import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

const STARTER = join(import.meta.dir, "../../packages/starters/cms/html")
const OWN = [
  "app/plugins/account.client.ts",
  "app/pages/login.ts",
  "app/pages/signup.ts",
  "server/feed.ts",
  "shared/html.ts",
]
const FILES = {
  "hamur.config.ts": `import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "html", app: { baseURL: "/cms/" } }))
`,
  "app/pages/admin/index.ts": 'export default () => "<h1>Admin</h1>"\n',
  "app/pages/admin/posts.ts": 'export default () => "<h1>Posts</h1>"\n',
  "server/index.ts": 'export { feed } from "./feed.ts"\nexport { login } from "./login.ts"\n',
  "shared/posts.ts": `export const listPosts = async () => [
  { title: "Hello", description: "First", path: "/posts/hello", date: "2026-12-01" },
]
`,
  "server/login.ts": `import { defineHandler } from "hamur/server"

export const login = defineHandler({ route: "/auth/login", method: "POST", handler: () => ({ ok: true }) })
`,
}

browserDescribe("the cms starter below app.baseURL", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("base-html", "starter-cms", async (root) => {
      for (const [file, text] of Object.entries(FILES)) await Bun.write(join(root, file), text)
      for (const file of OWN) await Bun.write(join(root, file), Bun.file(join(STARTER, file)))
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  test("the links of the feed hold the base", async () => {
    const response = await fetch(server!.origin + "/cms/feed.xml")
    const text = await response.text()
    expect([response.status, [...text.matchAll(/<(link|guid)>([^<]*)</g)].map(([, tag, url]) => [tag, url])]).toEqual([
      200,
      [
        ["link", server!.origin + "/cms/"],
        ["link", server!.origin + "/cms/posts/hello"],
        ["guid", server!.origin + "/cms/posts/hello"],
      ],
    ])
  })

  browserTest(
    "goes to the app path it was asked for, else to the admin, and never to another site",
    { label: "starter-cms", origin: () => server!.origin, output: () => server?.output() ?? "" },
    async (page) => {
      for (const [query, heading, at] of [
        ["?redirect=%2Fadmin%2Fposts%3Fstatus%3Ddraft", "Posts", "/cms/admin/posts?status=draft"],
        ["", "Admin", "/cms/admin"],
        ["?redirect=https%3A%2F%2Fevil.example%2F", "Admin", "/cms/admin"],
        ["?redirect=%2F%2Fevil.example%2F", "Admin", "/cms/admin"],
      ] as const) {
        await page.goto("/cms/login" + query)
        await page.evaluate(`void document.querySelectorAll("input").forEach((input) => {
          input.value = input.type === "email" ? "ada@example.com" : "a long password"
        })`)
        await page.click("Log in")
        await page.waitForPage(heading, at.split("?")[0]!)
        expect(await page.evaluate<string>("location.pathname + location.search")).toBe(at)
      }
      expect(page.problems()).toEqual([])
    },
  )
})
