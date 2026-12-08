import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFileAtomically, pageFile, SERVER_TIMEOUT } from "./runner.ts"

const BROKEN = "const oops = ;"
const RECOVER_MS = 5_000

const breakPage = (source: string) =>
  /<script[^>]*>/.test(source) ? source.replace(/<script[^>]*>/, (tag) => `${tag}\n${BROKEN}`) : `${BROKEN}\n${source}`

browserDescribe("build error on a document request", () => {
  for (const library of ["react", "svelte", "vue"]) {
    describe(`conformance-${library} · dev`, () => {
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => void (server = await dev(library)), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-build-error`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "a reload during a build error shows Bun's overlay; saving the fix hydrates the page without a reload by the test",
        target,
        async (page) => {
          const file = join("app/pages", pageFile(library, "index")!)
          const good = await Bun.file(join(server.root, file)).text()
          await page.goto("/")

          await editFileAtomically(server.root, file, breakPage)
          await page.waitFor(
            () => fetch(`${server.origin}/_hamur/shell`).then((response) => response.status),
            (status) => status === 500,
            "the failed client build",
          )
          await page.session.send("Page.reload", {})
          await page.waitFor(
            () =>
              page.evaluate<boolean>(
                `document.readyState === "complete" && document.title.includes("Build Failed") && getComputedStyle(document.querySelector("bun-hmr")).display === "block"`,
              ),
            Boolean,
            "Bun's build-error overlay",
          )
          expect(page.console.filter((entry) => entry.text.includes("appendChild"))).toEqual([])

          const documents = page.documents.length
          // The navigator stamps history.state right before it hydrates; the stamp of the first load survives the reloads.
          await page.evaluate(`history.replaceState(null, "")`)
          await Bun.write(join(server.root, file), good)
          const fixedAt = Date.now()
          const left = () => Math.max(1, RECOVER_MS - (Date.now() - fixedAt))
          await page.waitFor(
            () => page.evaluate<boolean>(`document.readyState === "complete" && Boolean(history.state?.hamurKey)`),
            Boolean,
            "the hydrated page after the fix",
            left(),
          )
          await page.click("Root count: 0")
          await page.waitForText("Root count: 1", left())
          expect(page.documents.length).toBeGreaterThan(documents)
          expect(page.console.filter((entry) => entry.text.includes("appendChild"))).toEqual([])
        },
      )
    })
  }
})

const STYLES = `@import "./extra.css";\nbody { color: rgb(64, 52, 45); }\n`
const BODY_COLOR = `getComputedStyle(document.body).color`

browserDescribe("build error in a stylesheet a layout imports by #app/", () => {
  let server: Awaited<ReturnType<typeof dev>>
  beforeAll(
    async () =>
      void (server = await dev("react", async (root) => {
        await Bun.write(
          join(root, "package.json"),
          JSON.stringify({ type: "module", imports: { "#app/*": "./app/*" } }),
        )
        await Bun.write(join(root, "app/styles.css"), STYLES)
        await Bun.write(join(root, "app/extra.css"), "body { background: rgb(255, 255, 255); }\n")
        const layout = join(root, "app/layouts/default.tsx")
        await Bun.write(layout, `import "#app/styles.css"\n${await Bun.file(layout).text()}`)
      })),
    SERVER_TIMEOUT,
  )
  afterAll(() => server?.stop())
  const target = {
    label: "react-stylesheet-error",
    origin: () => server.origin,
    output: () => server?.output() ?? "",
  }

  browserTest(
    "a reload while the @import comes after a rule shows Bun's overlay; moving it back styles the page again",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitFor(
        () => page.evaluate<string>(BODY_COLOR),
        (color) => color === "rgb(64, 52, 45)",
        "the app's stylesheet",
      )

      await editFileAtomically(server.root, "app/styles.css", (source) =>
        source.replace(/^(@import[^\n]*\n)([^]*)$/, "$2$1"),
      )
      await page.waitFor(
        () => fetch(`${server.origin}/_hamur/shell`).then((response) => response.status),
        (status) => status === 500,
        "the failed client build",
      )
      await page.session.send("Page.reload", {})
      await page.waitFor(
        () => page.evaluate<boolean>(`document.readyState === "complete" && document.title.includes("Build Failed")`),
        Boolean,
        "Bun's build-error overlay",
      )

      await page.evaluate(`history.replaceState(null, "")`)
      await editFileAtomically(server.root, "app/styles.css", () => STYLES)
      await page.waitFor(
        () => page.evaluate<boolean>(`document.readyState === "complete" && Boolean(history.state?.hamurKey)`),
        Boolean,
        "the hydrated page after the fix",
      )
      await page.waitFor(
        () => page.evaluate<string>(BODY_COLOR),
        (color) => color === "rgb(64, 52, 45)",
        "the app's stylesheet after the fix",
      )
      expect(await page.evaluate<string>("getComputedStyle(document.body).backgroundColor")).toBe("rgb(255, 255, 255)")
    },
  )
})
