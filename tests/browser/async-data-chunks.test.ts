import { beforeAll, expect } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("extracted async-data handlers", () => {
  let site: Awaited<ReturnType<typeof previewFixture>> | undefined
  let handler = ""
  beforeAll(async () => {
    site = await previewFixture("async-chunks-html", "async-chunks")
    const dir = join(site.root, ".output/public/_hamur")
    for (const file of (await readdir(dir)).filter((name) => name.endsWith(".js"))) {
      if ((await Bun.file(join(dir, file)).text()).includes("c765-handler-marker")) handler = `/_hamur/${file}`
    }
  }, SERVER_TIMEOUT)
  const target = { label: "async-chunks-html", origin: () => site!.origin, output: () => site?.output() ?? "" }

  browserTest(
    "a client navigation to the page restores its data from the payload file and never requests the handler chunk",
    target,
    async (page) => {
      expect(handler).not.toBe("")
      await page.goto("/")
      await page.waitForPage("Home", "/")
      const before = page.requests.length
      await page.click("Moved")
      await page.waitForPage("Moved", "/moved")
      await page.waitForText("Data: C765-HANDLER-MARKER")
      await Bun.sleep(1500)
      const requests = page.requests.slice(before).map((url) => new URL(url))
      expect(requests.filter((url) => url.pathname === "/moved/_payload.json")).toHaveLength(1)
      expect(requests.filter((url) => url.pathname === handler)).toEqual([])
      expect(page.documents).toHaveLength(1)

      await page.goto("/moved")
      await page.waitForText("Data: C765-HANDLER-MARKER")
      await Bun.sleep(1500)
      expect(page.requests.map((url) => new URL(url).pathname)).not.toContain(handler)
      expect(page.problems()).toEqual([])
    },
  )
})
