import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const routerOptions = `import { defineRouterOptions } from "hamur/app";

export default defineRouterOptions({
  scrollBehavior: (to) => (to.path === "/calls" ? { type: "top", container: "pane", behavior: "smooth" } : { type: "top", container: "pane" }),
});
`

browserDescribe("scrollBehavior container", () => {
  describe("html · preview", () => {
    let server: Awaited<ReturnType<typeof previewChanged>>
    beforeAll(async () => {
      server = await previewChanged("html", "c1834", (root) =>
        Bun.write(join(root, "app/router.options.ts"), routerOptions).then(() => undefined),
      )
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "c1834-html", origin: () => server.origin, output: () => server?.output() ?? "" }

    const addPane = (page: { evaluate: <T>(expression: string) => Promise<T> }) =>
      page.evaluate(`(() => {
        const pane = document.createElement("div");
        pane.id = "pane";
        pane.setAttribute("data-hamur-scroll-restore", "pane");
        pane.style.cssText = "position:fixed;right:0;bottom:0;width:100px;height:100px;overflow:auto;pointer-events:none";
        const tall = document.createElement("div");
        tall.style.height = "2000px";
        pane.append(tall);
        document.body.append(pane);
        const bottom = document.createElement("div");
        bottom.style.height = "2000px";
        document.body.append(bottom);
        pane.scrollTop = 400;
        scrollTo(0, 300);
      })()`)

    browserTest(
      "a top action with container scrolls that element to 0 and leaves the window put",
      target,
      async (page) => {
        await page.viewport(1000, 400)
        await page.goto("/")
        await addPane(page)
        await page.waitFor(
          () => page.evaluate<number>(`document.getElementById("pane").scrollTop`),
          (top) => top === 400,
          "pane scrollTop 400",
        )
        await page.waitFor(
          () => page.scrollY(),
          (y) => y === 300,
          "scrollY 300",
        )
        await page.click("About")
        await page.waitForPage("About", "/about")
        await page.waitFor(
          () => page.evaluate<number>(`document.getElementById("pane").scrollTop`),
          (top) => top === 0,
          "pane scrollTop 0",
        )
        expect(await page.scrollY()).toBe(300)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("behavior smooth reaches Element.prototype.scrollTo", target, async (page) => {
      await page.viewport(1000, 400)
      await page.goto("/about")
      await addPane(page)
      await page.evaluate(`(() => {
        const original = Element.prototype.scrollTo;
        window.__scrollCalls = [];
        Element.prototype.scrollTo = function (...args) { window.__scrollCalls.push(args[0]); return original.apply(this, args); };
      })()`)
      await page.click("Calls")
      await page.waitFor(
        () => page.path(),
        (path) => path === "/calls",
        "/calls",
      )
      await page.waitFor(
        () => page.evaluate<number>(`window.__scrollCalls.length`),
        (count) => count > 0,
        "a scrollTo call",
      )
      const calls = await page.evaluate<Array<{ top: number; left: number; behavior: string }>>(`window.__scrollCalls`)
      expect(calls).toEqual([{ top: 0, left: 0, behavior: "smooth" }])
      expect(page.problems()).toEqual([])
    })
  })
})
