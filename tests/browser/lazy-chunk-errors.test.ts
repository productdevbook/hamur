import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const MARKER = "lazy-probe-904-ready"

const FILES: Record<string, string> = {
  "app/lib/lazy-probe.ts": `export const marker = "${MARKER}";\n`,
  "app/plugins/lazy-probe.client.ts": [
    `import { definePlugin } from "hamur/app";`,
    ``,
    `export default definePlugin(() => {`,
    `  (globalThis as { __lazyProbe?: () => Promise<string> }).__lazyProbe = () => import("../lib/lazy-probe.ts").then((module) => module.marker, (error: Error) => "error:" + error.message);`,
    `});`,
    ``,
  ].join("\n"),
}

const prepared = (mode: string) => async (root: string) => {
  if (mode !== "reload")
    await editFile(root, "hamur.config.ts", (config) => config.replace("app: {", `app: { chunkErrors: "${mode}",`))
  for (const [path, content] of Object.entries(FILES)) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), content)
  }
}

async function lazyChunkPaths(root: string): Promise<string[]> {
  const base = join(root, ".output/public")
  const found: string[] = []
  for await (const file of new Bun.Glob("**/*.js").scan({ cwd: base })) {
    if ((await Bun.file(join(base, file)).text()).includes(MARKER)) found.push(`/${file}`)
  }
  if (!found.length) throw new Error("no client chunk of .output/public holds " + MARKER)
  return found
}

const probe = (page: Page) => page.evaluate<string>(`window.__lazyProbe()`)
const entries = (page: Page) =>
  page.evaluate<Array<{ stage?: string; reload?: boolean }>>(`JSON.parse(sessionStorage.getItem("k49") ?? "[]")`)
const lazyEntries = async (page: Page) => (await entries(page)).filter((entry) => entry.stage === "lazy")
const versionRequests = (page: Page) => page.requests.filter((url) => new URL(url).pathname === "/_version.json").length

browserDescribe("lazy chunk errors, app.chunkErrors", () => {
  for (const mode of ["reload", "reload-immediate"]) {
    describe(`conformance-html · ${mode}`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      let chunks: string[] = []
      beforeAll(async () => {
        server = await previewChanged("html", `lazy-${mode}`, prepared(mode))
        chunks = await lazyChunkPaths(server.root)
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `html-lazy-${mode}`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      if (mode === "reload") {
        browserTest(
          "the caller gets the error, the hook runs with reload false and an update check runs",
          target,
          async (page) => {
            for (const chunk of chunks) await page.failRequests(chunk)
            await page.goto("/")
            await page.waitForPage("Home", "/")
            const documents = page.documents.length
            expect(versionRequests(page)).toBe(0)
            expect(await probe(page)).toStartWith("error:")
            await page.waitFor(
              async () => versionRequests(page),
              (count) => count >= 1,
              "the update check",
            )
            expect(await lazyEntries(page)).toEqual([{ stage: "lazy", reload: false }])
            expect(page.documents.length).toBe(documents)
          },
        )
      } else {
        browserTest("the current URL reloads once and the stamp stops a second reload", target, async (page) => {
          for (const chunk of chunks) await page.failRequests(chunk)
          await page.goto("/")
          await page.waitForPage("Home", "/")
          const documents = page.documents.length
          expect(await probe(page)).toStartWith("error:")
          await page.waitFor(
            async () => page.documents.length,
            (length) => length === documents + 1,
            "the reload",
          )
          await page.waitForPage("Home", "/")
          await page.waitFor(
            () => page.evaluate<boolean>(`typeof window.__lazyProbe === "function"`),
            Boolean,
            "the probe plugin after the reload",
          )
          expect(await probe(page)).toStartWith("error:")
          await page.waitFor(
            async () => (await lazyEntries(page)).length,
            (count) => count === 2,
            "two lazy entries",
          )
          await Bun.sleep(1_500)
          expect(page.documents.length).toBe(documents + 1)
          expect(await lazyEntries(page)).toEqual([
            { stage: "lazy", reload: true },
            { stage: "lazy", reload: false },
          ])
        })
      }
    })
  }
})
