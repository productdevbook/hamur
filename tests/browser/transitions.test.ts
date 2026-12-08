import { afterAll, beforeAll, describe, expect } from "bun:test"
import {
  browserDescribe,
  browserTest,
  editFile,
  eachPreview,
  LIBRARIES,
  previewChanged,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

interface Recorded {
  types: string[] | null
  direction: string | undefined
  finished: boolean
  failed: string | null
  before: string
  updated: string | null
  ready: boolean | null
  text: string | null
}

const RECORD = (rootId: string) => `(() => {
  const original = document.startViewTransition.bind(document);
  window.__transitions = [];
  document.startViewTransition = (argument) => {
    const entry = { types: typeof argument === "function" ? null : [...argument.types], direction: document.documentElement.dataset.hamurDirection, finished: false, failed: null, before: document.getElementById(${JSON.stringify(rootId)}).innerText, updated: null, ready: null, text: null };
    window.__transitions.push(entry);
    const transition = original(argument);
    transition.updateCallbackDone.then(() => { entry.updated = document.getElementById(${JSON.stringify(rootId)}).innerText; }, () => {});
    transition.ready.then(() => { entry.ready = true; }, () => { entry.ready = false; });
    transition.finished.then(
      () => { entry.text = document.getElementById(${JSON.stringify(rootId)}).innerText; entry.finished = true; },
      (error) => { entry.failed = String(error); entry.finished = true; },
    );
    return transition;
  };
  return true;
})()`

const recorded = (page: Page) => page.evaluate<Recorded[]>("window.__transitions")

async function finishedTransitions(page: Page, count: number): Promise<Recorded[]> {
  return page.waitFor(
    () => recorded(page),
    (list) => list.length >= count && list.slice(0, count).every((entry) => entry.finished),
    `${count} finished view transitions`,
  )
}

browserDescribe("view transitions", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · app.viewTransition`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "view-transition", (root) =>
          editFile(root, "hamur.config.ts", (source) => source.replace("app: {", "app: { viewTransition: true,")),
        )
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())
      const target = {
        label: `${library}-view-transition`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "a link navigation finishes its view transition with the new page's text in the DOM, and back reverses the direction",
        target,
        async (page) => {
          await page.goto("/")
          await page.waitForPage("Home", "/")
          expect(await page.evaluate<boolean>(`typeof document.startViewTransition === "function"`)).toBe(true)
          await page.evaluate(RECORD(page.rootId))
          await page.click("About")
          const [forward] = await finishedTransitions(page, 1)
          expect(forward!.failed).toBeNull()
          expect(forward!.ready).toBe(true)
          expect(forward!.before.split("\n")).toContain("Home")
          expect(forward!.before.split("\n")).not.toContain("About")
          expect(forward!.updated!.split("\n")).toContain("About")
          expect(forward!.text!.split("\n")).toContain("About")
          expect(forward!.direction).toBe("forward")
          if (forward!.types) expect(forward!.types).toEqual(["forward"])
          await page.waitForPage("About", "/about")
          await page.back()
          const [, back] = await finishedTransitions(page, 2)
          expect(back!.failed).toBeNull()
          expect(back!.ready).toBe(true)
          expect(back!.before.split("\n")).toContain("About")
          expect(back!.updated!.split("\n")).toContain("Home")
          expect(back!.text!.split("\n")).toContain("Home")
          expect(back!.direction).toBe("back")
          if (back!.types) expect(back!.types).toEqual(["back"])
          expect(await page.evaluate<string>(`document.documentElement.dataset.hamurDirection`)).toBe("back")
          expect(await recorded(page)).toHaveLength(2)
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
          expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        },
      )
    })
  }
})

interface K64Entry {
  ghosts: string[]
  classes: string[]
  holderHidden: boolean | null
  holderClass: string | null
}

const OBSERVE = (rootId: string) => `(() => {
  window.__k64Log = [];
  new MutationObserver((records) => {
    const root = document.getElementById(${JSON.stringify(rootId)});
    if (!root) return;
    const main = document.getElementById("k64-fade")?.closest("main") ?? null;
    const holder = main?.parentElement?.localName === "ng-component" ? main.parentElement : main;
    window.__k64Log.push({
      ghosts: [...root.querySelectorAll("[data-hamur-ghost]")].map((element) => element.className),
      classes: records.filter((record) => record.type === "attributes" && record.attributeName === "class").map((record) => String(record.target.className)),
      holderHidden: holder ? holder.hasAttribute("hidden") : null,
      holderClass: holder ? holder.className : null,
    });
  }).observe(document, { attributes: true, attributeFilter: ["class", "hidden"], childList: true, subtree: true });
})()`

const WRAP_VIEW_TRANSITION = `(() => {
  const original = document.startViewTransition.bind(document);
  window.__vtCalls = 0;
  window.__vtDone = 0;
  document.startViewTransition = (argument) => {
    window.__vtCalls++;
    const transition = original(argument);
    transition.finished.then(() => { window.__vtDone++; }, () => { window.__vtDone++; });
    return transition;
  };
})()`

const LEFTOVERS = (rootId: string) =>
  `[...document.getElementById(${JSON.stringify(rootId)}).querySelectorAll('[class*="fade-"], [hidden]:not(script), [data-hamur-ghost]')].map((element) => element.outerHTML.slice(0, 120))`

const log = (page: Page) => page.evaluate<K64Entry[]>("window.__k64Log")
const viewTransitions = (page: Page) => page.evaluate<number>("window.__vtCalls")
const goAnchor = (page: Page, href: string) =>
  page.evaluate(
    `(() => { const link = document.createElement("a"); link.href = ${JSON.stringify(href)}; document.body.append(link); link.click(); link.remove(); })()`,
  )
const search = (page: Page) => page.evaluate<string>("location.search")

async function observed(page: Page, path: string): Promise<void> {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", { source: OBSERVE(page.rootId) })
  await page.goto(path)
  await Bun.sleep(300)
}

browserDescribe("K64 · page transitions and view transitions", () => {
  eachPreview((library, target) => {
    browserTest(
      `K64 (1) · ${library} · /k64-nav → /k64-fade · the old page's ghost gets fade-leave-active while the new page is hidden, then the new page gets fade-enter-active, and nothing is left after 600 ms`,
      target,
      async (page) => {
        await observed(page, "/k64-nav")
        await page.click("K64 go fade")
        await page.waitForPage("K64 fade", "/k64-fade")
        await Bun.sleep(600)
        const entries = await log(page)
        const leaving = entries.find((entry) => entry.ghosts.some((name) => name.includes("fade-leave-active")))
        expect(
          leaving,
          `${library} /k64-fade: a log entry with a data-hamur-ghost element of class fade-leave-active (log: ${JSON.stringify(entries)})`,
        ).toBeDefined()
        expect(
          leaving!.holderHidden,
          `${library} /k64-fade: the element holding h1#k64-fade has hidden while the ghost leaves`,
        ).toBe(true)
        const entering = entries.find((entry) => entry.holderClass?.includes("fade-enter-active"))
        expect(
          entering,
          `${library} /k64-fade: a log entry where the element holding h1#k64-fade has fade-enter-active (log: ${JSON.stringify(entries)})`,
        ).toBeDefined()
        expect(entering!.ghosts, `${library} /k64-fade: no ghost left once the enter started`).toEqual([])

        expect(
          await page.evaluate<string[]>(LEFTOVERS(page.rootId)),
          `${library} /k64-fade: elements with a fade- class, hidden or data-hamur-ghost 600 ms after the click`,
        ).toEqual([])
        expect(
          await page.evaluate<number | undefined>("window.__k64Finish"),
          `${library} /k64-fade: page:transition:finish runs counted by window.__k64Finish`,
        ).toBe(1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K64 (2) · ${library} · /k64-nav → /about · a page with no transition logs no -enter-/-leave- class and no ghost`,
      target,
      async (page) => {
        await observed(page, "/k64-nav")
        await page.click("K64 go about")
        await page.waitForPage("About", "/about")
        await Bun.sleep(600)
        const entries = await log(page)
        const classes = entries.flatMap((entry) => entry.classes).filter((name) => /-(enter|leave)-/.test(name))
        expect(classes, `${library} /about: class changes carrying -enter- or -leave-`).toEqual([])
        expect(
          entries.filter((entry) => entry.ghosts.length > 0).length,
          `${library} /about: log entries with a data-hamur-ghost element`,
        ).toBe(0)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(`K64 (3) · ${library} · /k64-fade · a direct load logs no fade-enter- class`, target, async (page) => {
      await observed(page, "/k64-fade")
      await Bun.sleep(600)
      const entries = await log(page)
      const classes = entries
        .flatMap((entry) => [...entry.classes, entry.holderClass ?? ""])
        .filter((name) => name.includes("fade-enter-"))
      expect(classes, `${library} /k64-fade after hydration: class values holding fade-enter-`).toEqual([])
      expect(
        await page.evaluate<string[]>(LEFTOVERS(page.rootId)),
        `${library} /k64-fade after hydration: elements with a fade- class, hidden or data-hamur-ghost`,
      ).toEqual([])
      expect(page.problems()).toEqual([])
    })

    browserTest(
      `K64 (4) · ${library} · /k64-nav → /k64-fade → /about 50 ms later · ends on /about with no fade- class, ghost or hidden`,
      target,
      async (page) => {
        await observed(page, "/k64-nav")
        await page.click("K64 go fade")
        await Bun.sleep(50)
        await goAnchor(page, "/about")
        await page.waitForPage("About", "/about")
        await Bun.sleep(800)
        expect(await page.path(), `${library}: location.pathname after the second navigation`).toBe("/about")
        expect(await page.heading(), `${library}: the page after the second navigation`).toBe("About")
        expect(
          await page.evaluate<string[]>(LEFTOVERS(page.rootId)),
          `${library} /about: elements with a fade- class, hidden or data-hamur-ghost after the superseded transition`,
        ).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K64 (5a) · ${library} · /k64-nav → /k64-vt → /k64-vt?step=2 · meta.viewTransition calls startViewTransition once per click, with data-hamur-direction forward`,
      target,
      async (page) => {
        await page.goto("/k64-nav")
        await Bun.sleep(300)
        expect(
          await page.evaluate<boolean>(`typeof document.startViewTransition === "function"`),
          `${library}: document.startViewTransition exists`,
        ).toBe(true)
        await page.evaluate(WRAP_VIEW_TRANSITION)
        const settled = (calls: number) =>
          page.waitFor(
            () => page.evaluate<number[]>("[window.__vtCalls, window.__vtDone]"),
            (counts) => counts[0]! >= calls && counts[1]! >= calls,
            `${library} /k64-vt: ${calls} finished view transitions`,
          )
        await page.click("K64 go view transition")
        await page.waitForPage("K64 view transition", "/k64-vt")
        await settled(1)
        expect(
          await viewTransitions(page),
          `${library} /k64-vt: startViewTransition calls after the click from /k64-nav`,
        ).toBe(1)
        expect(
          await page.evaluate<string | undefined>("document.documentElement.dataset.hamurDirection"),
          `${library} /k64-vt: data-hamur-direction on <html> after the click`,
        ).toBe("forward")
        await page.click("K64 step two")
        await page.waitFor(
          () => search(page),
          (value) => value === "?step=2",
          "?step=2",
        )
        await settled(2)
        await Bun.sleep(300)
        expect(
          await viewTransitions(page),
          `${library} /k64-vt?step=2: startViewTransition calls after the click on the page's own link`,
        ).toBe(2)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K64 (5b) · ${library} · /k64-vt?step=2 → back · browser back to /k64-vt calls startViewTransition once more with data-hamur-direction back`,
      target,
      async (page) => {
        await page.goto("/k64-vt")
        await Bun.sleep(300)
        await page.click("K64 step two")
        await page.waitFor(
          () => search(page),
          (value) => value === "?step=2",
          "?step=2",
        )
        await Bun.sleep(300)
        await page.evaluate(WRAP_VIEW_TRANSITION)
        await page.back()
        await page.waitFor(
          () => search(page),
          (value) => value === "",
          "an empty query after back",
        )
        await Bun.sleep(500)
        expect(
          await viewTransitions(page),
          `${library} /k64-vt: startViewTransition calls after browser back from ?step=2`,
        ).toBe(1)
        expect(
          await page.evaluate<string | undefined>("document.documentElement.dataset.hamurDirection"),
          `${library} /k64-vt: data-hamur-direction on <html> after browser back`,
        ).toBe("back")
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K64 (5c) · ${library} · /k64-vt → back to /k64-nav · a page whose meta sets no viewTransition calls startViewTransition zero times`,
      target,
      async (page) => {
        await page.goto("/k64-nav")
        await Bun.sleep(300)
        await page.click("K64 go view transition")
        await page.waitForPage("K64 view transition", "/k64-vt")
        await Bun.sleep(500)
        await page.evaluate(WRAP_VIEW_TRANSITION)
        await page.back()
        await page.waitForPage("K64 nav", "/k64-nav")
        await Bun.sleep(500)
        expect(
          await viewTransitions(page),
          `${library} /k64-nav: startViewTransition calls after browser back to a page with no viewTransition`,
        ).toBe(0)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K64 (6) · ${library} · /k64-nav → /k64-vt · with prefers-reduced-motion: reduce no view transition starts and the page shows`,
      target,
      async (page) => {
        await page.session.send("Emulation.setEmulatedMedia", {
          features: [{ name: "prefers-reduced-motion", value: "reduce" }],
        })
        await page.goto("/k64-nav")
        await Bun.sleep(300)
        await page.evaluate(WRAP_VIEW_TRANSITION)
        await page.click("K64 go view transition")
        await page.waitForPage("K64 view transition", "/k64-vt")
        await Bun.sleep(500)
        expect(await viewTransitions(page), `${library} /k64-vt with reduced motion: startViewTransition calls`).toBe(0)
        expect(
          await page.evaluate<boolean>(`document.getElementById("k64-vt") !== null`),
          `${library} /k64-vt with reduced motion: h1#k64-vt is in the document`,
        ).toBe(true)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
