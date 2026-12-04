import { afterAll, beforeAll, expect } from "bun:test"
import { browserDescribe, browserTest, dev, SERVER_TIMEOUT, type Page } from "./runner.ts"

const REACT_HOOK = `window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
  supportsFiber: true,
  renderers: new Map(),
  injected: [],
  inject(renderer) { this.injected.push(renderer.rendererPackageName); this.renderers.set(this.injected.length, renderer); return this.injected.length; },
  onCommitFiberRoot() {},
  onPostCommitFiberRoot() {},
  onCommitFiberUnmount() {},
};`

const VUE_HOOK = `window.__VUE_DEVTOOLS_GLOBAL_HOOK__ = {
  events: [],
  emit(event, ...args) { this.events.push({ event, version: args[1] }); },
  on() {},
  once() {},
  off() {},
};`

type Server = Awaited<ReturnType<typeof dev>>

async function withHook(page: Page, hook: string): Promise<void> {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", { source: hook })
}

for (const library of ["react", "vue"]) {
  browserDescribe(`library devtools · ${library}`, () => {
    let server: Server | undefined
    beforeAll(async () => void (server = await dev(library)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `${library}-library-devtools`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    if (library === "react") {
      browserTest("the react client registers one renderer with the page's hook", target, async (page) => {
        await withHook(page, REACT_HOOK)
        await page.goto("/")
        expect(await page.evaluate<string[]>("window.__REACT_DEVTOOLS_GLOBAL_HOOK__.injected")).toEqual(["react-dom"])
      })
    } else {
      browserTest("the vue client hands its app to the page's hook once", target, async (page) => {
        await withHook(page, VUE_HOOK)
        await page.goto("/")
        const events = await page.evaluate<Array<{ event: string; version: string }>>(
          `window.__VUE_DEVTOOLS_GLOBAL_HOOK__.events.filter((entry) => entry.event === "app:init")`,
        )
        expect(events).toHaveLength(1)
        expect(events[0]!.version).toMatch(/^3\./)
      })
    }
  })
}
