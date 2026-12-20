import { beforeAll, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import { adminTest, click, NOTICE, open, openEntry, serveCms, shows, type } from "./cms-page.ts"
import { browserDescribe, SERVER_TIMEOUT, type Page } from "./runner.ts"

const FILES = {
  "server/index.ts": 'export { login } from "./login.ts"\nexport { pageComments } from "./comments.ts"\n',
  "server/comments.ts": `import { useComments } from "@hamur/cms/server"
import { defineHandler } from "hamur/server"

export const pageComments = defineHandler({
  route: "/api/page-comments",
  method: "GET",
  cache: { maxAge: 3600 },
  handler: (_, { event }) => useComments(event, { collection: "posts", id: event.url.searchParams.get("id") ?? "" }),
})
`,
  "app/pages/[...slug].load.ts": `import type { Load } from "hamur/app"

export const load = (async ({ route, fetch }) => ({
  comments: await fetch("/api/page-comments", { query: { id: route.path.slice(1) } }),
})) satisfies Load
`,
  "app/pages/[...slug].ts": `import { useData } from "@hamur/adapter-html"
import { CmsComments, type CmsCommentsProps } from "@hamur/cms/html"
import { ContentRenderer, useContentPage } from "@hamur/content/html"

export default function Post(): string {
  const post = useContentPage("posts")
  const { comments } = useData<CmsCommentsProps>()
  return "<main>" + (post ? ContentRenderer({ value: post }) : "Nothing here") + CmsComments({ comments }) + "</main>"
}
`,
}

const COUNT = 'document.querySelector("#comments h2")?.textContent'
const within = (form: string, name: string) => `document.querySelector('${form} [name="${name}"]')`

browserDescribe("the comments of the CMS", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  const target = serveCms("cms-comments", {
    files: FILES,
    settings: { comments: { collections: ["posts"], guests: true } },
  })

  adminTest(
    "a guest's comment, sent without a script, waits until it is approved in the admin, and is then on the cached page with an answer below it",
    target,
    "ada",
    async (page: Page) => {
      const post = (path: string, body: unknown) =>
        page.evaluate(
          `fetch(${JSON.stringify(path)}, { method: "POST", headers: { "content-type": "application/json" }, body: ${JSON.stringify(JSON.stringify(body))} }).then((answer) => answer.status)`,
        )
      await openEntry(page, "write", [["p", {}, "Words"]])
      expect(await post("/admin/api/c/posts/write/publish", { version: 1 })).toBe(200)

      // The editor tells the other tabs of the entry that it is there, which nobody signed out may.
      await open(page, "/", "h1")
      await page.session.send("Network.clearBrowserCookies")
      await open(page, "/write", "#comments")
      await shows(page, COUNT, "No comments")
      await click(page, within("#comments > form", "name"))
      await type(page, "Eve")
      await click(page, within("#comments > form", "text"))
      await type(page, "<b>Hi</b> https://b.test/x")
      await click(page, 'document.querySelector("#comments > form button")')
      await shows(page, 'document.querySelector("h1")?.textContent', "Thank you")
      await click(page, 'document.querySelector("a")')
      await shows(page, `location.pathname + " " + ${COUNT}`, "/write No comments")

      expect(await post("/test/login", { user: "ada" })).toBe(200)
      await open(page, "/admin/comments", "[data-comment]")
      await shows(
        page,
        'document.querySelector("[data-comment] .cms-message").textContent',
        "<b>Hi</b> https://b.test/x",
      )
      await page.evaluate(`(() => {
        const select = document.querySelector("[data-comment] select")
        select.value = "approved"
        select.dispatchEvent(new Event("change", { bubbles: true }))
      })()`)
      await shows(page, NOTICE, "Saved")

      await open(page, "/write", "#comments li")
      await shows(page, COUNT, "1 comment")
      await shows(page, 'document.querySelector("#comments li").children[1].textContent', "<b>Hi</b> https://b.test/x")
      await shows(page, '[...document.querySelectorAll("#comments li a")].map((one) => one.href + " " + one.rel)', [
        "https://b.test/x nofollow ugc",
      ])

      await click(page, 'document.querySelector("#comments summary")')
      await click(page, within("#comments details", "name"))
      await type(page, "Ada")
      await click(page, within("#comments details", "text"))
      await type(page, "Thanks")
      await click(page, 'document.querySelector("#comments details button")')
      await shows(page, 'document.querySelector("main p")?.textContent', "Your comment is on the page.")
      await open(page, "/write", "#comments li li")
      await shows(page, COUNT, "2 comments")
      await shows(page, 'document.querySelector("#comments li li strong").textContent', "Ada")
    },
  )
})
