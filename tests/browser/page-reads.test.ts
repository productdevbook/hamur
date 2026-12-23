import { afterAll, beforeAll, expect } from "bun:test"
import { rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  doorId,
  editFile,
  LIBRARIES,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const COMMENTS = `/_hamur/fn/${doorId("listComments")}`

const dataRequests = (page: Page) =>
  page.requests
    .map((url) => new URL(url).pathname)
    .filter((path) => path.startsWith("/_hamur/fn/") || path.startsWith("/_hamur/data"))

for (const library of LIBRARIES)
  browserDescribe(`page reads · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`page-reads-${library}`, "page-reads")
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    // The client of a resumed page starts at its first event, which `goto` would wait for.
    const open = (page: Page, path: string) => (library === "qwik" ? page.gotoScriptFree(path) : page.goto(path))
    /** Waits for the error of `code` at `path`: Qwik's root boundary shows its message in place, any other library the error page. */
    const waitForFailure = (page: Page, path: string, code: string) =>
      library === "qwik"
        ? page.waitFor(
            async () => `${await page.path()} ${await page.text()}`,
            (shown) => shown.startsWith(`${path} ${code} `),
            `${code} at ${path}`,
          )
        : page.waitForPage("Error page", path)
    const target = {
      label: `page-reads-${library}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      "the data of the document stays through hydration, a render in the browser and a navigation away, with no request for it",
      target,
      async (page) => {
        await open(page, "/posts/hello?view=full")
        const shown = await page.waitForLines(
          ["Clicks: 0 in Section of hello", "Post hello", "Above: Section of hello", "Comment on hello"],
          ["Comments on their way"],
        )
        const layout = /^Layout: Section of hello, visit \d+$/m.exec(shown)?.[0]
        const visit = /visit (\d+)$/.exec(layout ?? "")?.[1]
        expect(visit).toBeDefined()
        expect(shown.split("\n")).toContain(`View: full, visit ${visit}`)
        expect(page.problems()).toEqual([])
        if (library !== "html") {
          await page.click("Add")
          await page.waitForLines(["Clicks: 1 in Section of hello", layout!, `View: full, visit ${visit}`])
        }
        await page.click("Home")
        await page.waitForPage("Home", "/")
        expect(page.documents).toHaveLength(1)
        expect(dataRequests(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a page that alone read its layout's data leaves for one that does not, under that layout",
      target,
      async (page) => {
        await open(page, "/shelf/first")
        expect(await page.text()).toMatch(/^Visit \d+ of the shelf$/m)
        await page.click("Second")
        await page.waitForPage("Second shelf", "/shelf/second")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a page without reads that renders the component of a page with them fails as its document does",
      target,
      async (page) => {
        const answer = await fetch(new URL("/twin/b", server!.origin), { headers: { accept: "text/html" } })
        expect(answer.status).toBe(500)
        expect(await answer.text()).toContain("Error page")
        await open(page, "/twin/a")
        expect(await page.text()).toMatch(/^Visit \d+ of the twin$/m)
        await page.click("Other twin")
        await waitForFailure(page, "/twin/b", "HAMUR_E3082")
      },
    )

    /** The number of the visit the layout shows for the section of `id`. */
    const visitOf = (text: string, id: string) =>
      new RegExp(`^Layout: Section of ${id}, visit (\\d+)$`, "m").exec(text)?.[1]

    browserTest(
      "a click calls the handlers whose input changed and keeps the other data, and going back sends nothing",
      target,
      async (page) => {
        await open(page, "/articles/one")
        const visit = visitOf(await page.waitForLines(["Post one", "View: none"]), "one")
        expect(visit).toBeDefined()
        await page.click("Next")
        await page.waitForPage("Post two", "/articles/two")
        expect(visitOf(await page.waitForLines(["View: none"]), "two")).toBe(visit)
        expect(dataRequests(page)).toHaveLength(2)
        await page.click("Full")
        expect(visitOf(await page.waitForLines(["Post two", "View: full"]), "two")).toBe(visit)
        expect(dataRequests(page)).toHaveLength(3)
        // The pointer leaves the links: one that comes back under it would be a hover.
        await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 })
        await page.back()
        await page.waitForLines(["Post two", "View: none"])
        await page.back()
        await page.waitForPage("Post one", "/articles/one")
        expect(visitOf(await page.text(), "one")).toBe(visit)
        expect(dataRequests(page)).toHaveLength(3)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a click follows the redirect of a read", target, async (page) => {
      await open(page, "/articles/two")
      await page.click("Away")
      await page.waitForPage("Post one", "/articles/one")
      expect(page.documents).toHaveLength(1)
    })

    browserTest("a click to a page whose read answers 404 shows the error page", target, async (page) => {
      await open(page, "/articles/two")
      await page.click("Gone")
      await page.waitForPage("Error page", "/articles/gone")
      expect((await page.text()).split("\n")).toContain("404")
      expect(page.documents).toHaveLength(1)
    })

    browserTest(
      "a click shows a page before the value of its lazy read, and the value once it is there",
      target,
      async (page) => {
        const comments = await page.holdRequests(COMMENTS)
        await open(page, "/links")
        await page.click("Post")
        await page.waitForPage("Post late", "/posts/late")
        await page.waitForLines(["Comments on their way"], ["Comment on late"])
        expect(comments.held()).toBe(1)
        await comments.release()
        await page.waitForLines(["Post late", "Comment on late"], ["Comments on their way"])
        expect(page.documents).toHaveLength(1)
        expect(dataRequests(page).filter((path) => path === COMMENTS)).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a page with ssr: false reads in the browser before it shows", target, async (page) => {
      await page.goto("/browser")
      await page.waitForPage("Browser", "/browser")
      expect(await page.text()).toMatch(/^Visit \d+ of the browser$/m)
      expect(dataRequests(page)).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "a click between two pages that share one component asks for the input of the second alone",
      target,
      async (page) => {
        await open(page, "/cards/first")
        await page.waitForLines(["Post first", "View: none"])
        await page.click("Second card")
        await page.waitForLines(["Post second", "View: full"], ["Post first"])
        expect(await page.path()).toBe("/cards/second")
        expect(dataRequests(page)).toEqual([`/_hamur/fn/${doorId("getPost")}`])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "an intercepted click asks for the reads of the intercepting page alone, and a visit shows the page",
      target,
      async (page) => {
        await open(page, "/gallery")
        await page.waitForLines(["Gallery", "No picture open"])
        await page.click("Open picture")
        await page.waitForLines(["Gallery", "Over the gallery: Section of one"], ["No picture open"])
        expect(await page.path()).toBe("/picture/one")
        expect(dataRequests(page)).toEqual([`/_hamur/fn/${doorId("getSection")}`])
        expect(page.documents).toHaveLength(1)
        await open(page, "/picture/one")
        await page.waitForLines(["Post one"], ["Gallery"])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a click to a prerendered page with a listed query reads the file of that query",
      target,
      async (page) => {
        await open(page, "/links")
        await page.click("Archive")
        await page.waitForLines(["Archive", "Page 2 of 2026"], ["Page 1 of 2026"])
        expect(page.requests.map((url) => new URL(url).pathname)).toContain(
          "/archive/2026/_search/page~3D2/_payload.json",
        )
        expect(dataRequests(page)).toEqual([])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a form shows the list its handler read again, with one request", target, async (page) => {
      await open(page, "/tasks")
      const list = /^List: .+$/m.exec(await page.text())?.[0]
      expect(list).toBeDefined()
      await page.click("Save")
      await page.waitForLines([`${list}, added`])
      await page.waitForQuiet()
      // html and qwik post the document, whose answer is the page with the new list.
      const posted = library === "html" || library === "qwik"
      expect(dataRequests(page)).toEqual(posted ? [] : [`/_hamur/fn/${doorId("addTask")}`])
      expect(page.documents).toHaveLength(posted ? 2 : 1)
      expect(page.problems()).toEqual([])
    })

    if (library === "qwik")
      browserTest(
        "a resumed instance that two pages with one component and one meta.key share shows the second page's data on the second",
        target,
        async (page) => {
          await open(page, "/keyed/a")
          await page.waitForLines(["View: none"])
          await page.click("Other page")
          await page.waitForLines(["View: second"], ["View: none"])
          expect(await page.path()).toBe("/keyed/b")
          expect(page.problems()).toEqual([])
        },
      )
  })

const NEXT_LINKS = {
  solid: ["app/pages/posts/[id].tsx", "import { Await,", "import { Await, Link,"],
  vue: ["app/pages/posts/[id].vue", "import { Await,", "import { Await, Link,"],
} as const

for (const [library, [page, from, to]] of Object.entries(NEXT_LINKS))
  browserDescribe(`page reads · a page that stays for another param · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`page-reads-${library}`, "page-reads-next", (root) =>
        editFile(root, page, (source) =>
          source.replace(from, to).replace("</main>", '<Link to="/posts/next">Next post</Link></main>'),
        ),
      )
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `page-reads-next-${library}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      "shows the fallback of its Await while the lazy read of the new param is on its way, then the new value",
      target,
      async (page) => {
        const comments = await page.holdRequests(COMMENTS)
        await page.goto("/posts/first")
        await page.waitForLines(["Post first", "Comment on first"])
        await page.click("Next post")
        await page.waitForLines(["Post next", "Comments on their way"], ["Comment on first", "Comment on next"])
        await comments.release()
        await page.waitForLines(["Post next", "Comment on next"], ["Comments on their way"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })

browserDescribe("page reads · the first page of a page with ssr: false", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("page-reads-react", "page-reads-late", (root) =>
      editFile(root, "app/pages/posts/[id].tsx", (source) => source.replace("rules: { stream: true }", "ssr: false")),
    )
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "page-reads-late", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest("shows before the value of its lazy read, and the value once it is there", target, async (page) => {
    const comments = await page.holdRequests(COMMENTS)
    await page.goto("/posts/late")
    await page.waitForLines(["Post late", "Comments on their way"], ["Comment on late"])
    expect(comments.held()).toBe(1)
    await comments.release()
    await page.waitForLines(["Post late", "Comment on late"], ["Comments on their way"])
    expect(dataRequests(page).filter((path) => path === COMMENTS)).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })
})

const STATIC_PAGES = {
  "hamur.config.ts": `import { defineConfig } from "hamur"
export default defineConfig(() => ({ framework: "html", preset: "static" }))`,
  "app/pages/index.ts": `import { Link } from "@hamur/adapter-html"
export const meta = { layout: false }
export default () => \`<main><h1>Home</h1>\${Link({ to: "/articles/one", children: "Article" })}\${Link({ to: "/late", children: "Late" })}</main>\``,
  "app/pages/late.ts": `import { read, useData } from "@hamur/adapter-html"
import { getVisit } from "#server"
export const meta = { ssr: false, layout: false }
export const reads = { visit: read(getVisit) }
export default () => \`<main><h1>Late</h1><p>Visit \${useData(reads).visit.run} of the build</p></main>\``,
  "app/pages/articles/[id].ts": `import { Link, param, read, useData } from "@hamur/adapter-html"
import { getPost } from "#server"
export const meta = { layout: "section" }
export const reads = { post: read(getPost, { id: param("id") }) }
export default () => \`<main><h1>\${useData(reads).post.title}</h1>\${Link({ to: "/articles/two", children: "Next" })}</main>\``,
}

browserDescribe("page reads · a static site", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("page-reads-html", "page-reads-static", async (root) => {
      for (const name of [
        "archive",
        "cards",
        "charts",
        "gallery",
        "gallery.ts",
        "picture",
        "posts",
        "rates",
        "shelf",
        "twin",
        "account.ts",
        "browser.ts",
        "links.ts",
        "tasks.ts",
      ])
        await rm(join(root, "app/pages", name), { recursive: true })
      for (const [name, source] of Object.entries(STATIC_PAGES)) await writeFile(join(root, name), source)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "page-reads-static", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest(
    "a click shows what the build read, for the page and its layout, and asks no handler",
    target,
    async (page) => {
      await page.goto("/")
      await page.click("Article")
      await page.waitForPage("Post one", "/articles/one")
      expect(await page.text()).toContain("Layout: Section of one")
      await page.click("Next")
      await page.waitForPage("Post two", "/articles/two")
      expect(await page.text()).toContain("Layout: Section of two")
      expect(page.documents).toHaveLength(1)
      expect(dataRequests(page)).toEqual([])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a page with ssr: false shows it on a click and on a visit", target, async (page) => {
    await page.goto("/")
    await page.click("Late")
    await page.waitForPage("Late", "/late")
    const visit = /^Visit \d+ of the build$/m.exec(await page.text())?.[0]
    expect(visit).toBeDefined()
    await page.goto("/late")
    await page.waitForPage("Late", "/late")
    expect(await page.text()).toContain(visit!)
    expect(dataRequests(page)).toEqual([])
    expect(page.problems()).toEqual([])
  })
})
