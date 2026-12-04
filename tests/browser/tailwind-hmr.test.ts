import { afterAll, beforeAll, expect } from "bun:test"
import { linkFixtureDeps } from "../utils/vite-compat.ts"
import { browserDescribe, browserTest, devFixture, editFileAtomically, SERVER_TIMEOUT } from "./runner.ts"

const PAGE = "app/pages/index.tsx"
const RED = "rgb(255, 0, 0)"

/** A class a source edit adds reaches the open page's CSS through the dev stamp, with no restart and no document request. */
browserDescribe("#1965 @hamur/tailwind · dev", () => {
  let server: Awaited<ReturnType<typeof devFixture>> | undefined
  beforeAll(
    async () => void (server = await devFixture("tailwind", "t1965", (root) => linkFixtureDeps(root, "tailwind"))),
    SERVER_TIMEOUT,
  )
  afterAll(() => server?.stop())
  const target = { label: "tailwind-t1965", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest("a class added to the page appears in the served CSS without a reload", target, async (page) => {
    await page.goto("/")
    const color = () =>
      page.evaluate<string>(`getComputedStyle(document.querySelector("#probe")).getPropertyValue("color")`)
    expect(await color()).not.toBe(RED)
    await page.evaluate("window.__marker = 1")
    const output = server!.output().length

    await editFileAtomically(server!.root, PAGE, (source) =>
      source.replace('<p id="probe">', '<p id="probe" className="text-[#ff0000]">'),
    )
    await page.waitFor(color, (seen) => seen === RED, "the red #probe", 15_000)

    expect(await page.evaluate("window.__marker")).toBe(1)
    expect(page.documents).toHaveLength(1)
    expect(server!.output().slice(output)).not.toContain("restarting")
    expect(page.problems()).toEqual([])
  })
})
