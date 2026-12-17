import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewChanged, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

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

const tallPage = `export default function Tall() {
  return '<h1>Tall</h1><div style="height: 3000px"></div>'
}
`

browserDescribe("the scroll position of a reload", () => {
  let server: Awaited<ReturnType<typeof previewChanged>>
  beforeAll(async () => {
    server = await previewChanged("html", "scroll-reload", (root) =>
      Bun.write(join(root, "app/pages/tall.ts"), tallPage).then(() => undefined),
    )
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "scroll-reload-html", origin: () => server.origin, output: () => server?.output() ?? "" }

  browserTest("is restored before any script of the page runs", target, async (page) => {
    await page.viewport(1000, 400)
    await page.goto("/tall")
    await page.waitFor(() => page.evaluate<boolean>(`Boolean(history.state?.hamurKey)`), Boolean, "the navigator")
    await page.evaluate(`scrollTo(0, 300)`)
    await page.waitFor(
      () => page.scrollY(),
      (y) => y === 300,
      "scrollY 300",
    )
    const entry = await page.evaluate<string>(
      `new URL(document.querySelector('script[type="module"][src]').src).pathname`,
    )
    const { failed } = await page.failRequests(entry)
    await page.evaluate("window.beforeReload = true")
    await page.session.send("Page.reload", { ignoreCache: true })
    await page.waitFor(
      () => page.evaluate<boolean>(`!window.beforeReload && document.readyState === "complete"`),
      Boolean,
      "the reloaded document",
    )
    expect(failed()).toBeGreaterThan(0)
    expect(await page.scrollY()).toBe(300)
  })
})

browserDescribe("the scroll position of a reload after a swap", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-react", "scroll-reload-swap")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "scroll-reload-swap", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest("is restored by the browser", target, async (page) => {
    await page.viewport(1000, 60)
    await page.gotoScriptFree("/swap-a")
    const swapped = await page.waitFor(
      () =>
        page.evaluate<string>(
          `(() => { if (location.pathname === "/swap-a") document.querySelector('[data-hamur-swap] a[href="/swap-b"], a[data-hamur-swap][href="/swap-b"]')?.click(); return location.pathname })()`,
        ),
      (path) => path === "/swap-b",
      "the swap to /swap-b",
    )
    expect(swapped).toBe("/swap-b")
    expect(page.documents).toHaveLength(1)
    await page.waitFor(
      async () => (await page.evaluate(`scrollTo(0, 30)`), page.scrollY()),
      (y) => y === 30,
      "scrollY 30",
    )
    await page.evaluate("window.beforeReload = true")
    await page.session.send("Page.reload", { ignoreCache: true })
    await page.waitFor(
      () => page.evaluate<boolean>(`!window.beforeReload && document.readyState === "complete"`),
      Boolean,
      "the reloaded document",
    )
    expect(await page.scrollY()).toBe(30)
  })
})

const paneSource = `export default function Pane() {
  return '<h1>Pane</h1><div id="pane" data-hamur-scroll-restore="pane" style="height: 100px; overflow: auto"><div style="height: 2000px"></div></div><div style="height: 3000px"></div>'
}
`

const lateSource = `export default function Late() {
  return '<h1>Late</h1>'
}
`

const slowPlugin = `import { definePlugin } from "hamur/app";

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    if (location.pathname === "/late") document.body.insertAdjacentHTML("beforeend", '<div style="height: 3000px"></div>');
  });
  app.hooks.hookOnce("page:finish", () => void ((window as unknown as { __finished: boolean }).__finished = true));
  if (location.pathname !== "/late") return new Promise<void>((resolve) => setTimeout(resolve, 500));
});
`

browserDescribe("a reload while the app starts", () => {
  let server: Awaited<ReturnType<typeof previewChanged>>
  beforeAll(async () => {
    server = await previewChanged("html", "scroll-slow-start", async (root) => {
      await Bun.write(join(root, "app/pages/tall.ts"), tallPage)
      await Bun.write(join(root, "app/pages/pane.ts"), paneSource)
      await Bun.write(join(root, "app/pages/late.ts"), lateSource)
      await Bun.write(join(root, "app/plugins/slow.client.ts"), slowPlugin)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "scroll-slow-start", origin: () => server.origin, output: () => server?.output() ?? "" }

  const reload = async (page: Page) => {
    await page.evaluate("window.beforeReload = true")
    await page.session.send("Page.reload", { ignoreCache: true })
  }
  const afterReload = (page: Page, expression: string) =>
    page.waitFor(() => page.evaluate<boolean>(`!window.beforeReload && ${expression}`), Boolean, expression)

  browserTest("a visitor who scrolled before the app mounted stays where they are", target, async (page) => {
    await page.viewport(1000, 400)
    await page.goto("/tall")
    await page.waitFor(() => page.evaluate<boolean>("window.__finished === true"), Boolean, "the app")
    await page.evaluate("scrollTo(0, 300)")
    await page.waitFor(
      () => page.scrollY(),
      (y) => y === 300,
      "scrollY 300",
    )
    await reload(page)
    await afterReload(page, "scrollY === 300 && !window.__finished")
    await page.evaluate("scrollTo(0, 900)")
    await afterReload(page, "window.__finished === true")
    expect(await page.scrollY()).toBe(900)
  })

  browserTest("a container the visitor scrolled before the app mounted stays where it is", target, async (page) => {
    await page.viewport(1000, 400)
    await page.goto("/pane")
    await page.waitFor(() => page.evaluate<boolean>("window.__finished === true"), Boolean, "the app")
    await page.evaluate('document.getElementById("pane").scrollTop = 400; scrollTo(0, 300)')
    await page.waitFor(
      () => page.scrollY(),
      (y) => y === 300,
      "scrollY 300",
    )
    await reload(page)
    await afterReload(page, "scrollY === 300 && !window.__finished")
    await page.evaluate('document.getElementById("pane").scrollTop = 100')
    await afterReload(page, "window.__finished === true")
    expect(await page.evaluate<number>('document.getElementById("pane").scrollTop')).toBe(100)
  })

  browserTest("a page that gets its height when it mounts ends at the saved position", target, async (page) => {
    await page.viewport(1000, 400)
    await page.goto("/late")
    await page.waitFor(() => page.evaluate<boolean>("window.__finished === true"), Boolean, "the app")
    await page.evaluate("scrollTo(0, 300)")
    await page.waitFor(
      () => page.scrollY(),
      (y) => y === 300,
      "scrollY 300",
    )
    await reload(page)
    await afterReload(page, "window.__finished === true")
    expect(await page.scrollY()).toBe(300)
  })
})
