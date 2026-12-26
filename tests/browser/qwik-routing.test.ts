import { beforeAll, expect } from "bun:test"
import { ROUTE_ANNOUNCER_ID } from "../../packages/hamur/src/adapter/index.ts"
import { browserDescribe, browserTest, previewFixture, type Page } from "./runner.ts"

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-routing", origin: () => server!.origin, output: () => server?.output() ?? "" }

/** Starts the app's client the way a visitor does, with a hover on a link. */
async function startClient(page: Page): Promise<void> {
  const { x, y } = await page.evaluate<{ x: number; y: number }>(`(() => {
    const rect = document.querySelector("#about-link").getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`)
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y })
  await page.waitFor(() => page.evaluate<boolean>("Boolean(history.state?.hamurKey)"), Boolean, "the client to start")
}

/** What preloading the render imports of `names` links, from the build's chunk graph: the URLs of their chunks' closure over static and render imports, and of the chunks a render import reaches. */
const renderClosure = (page: Page, names: string[]) =>
  page.evaluate<{ all: string[]; segments: string[] }>(`(async () => {
    const map = JSON.parse(document.querySelector('script[type="importmap"]').textContent).imports;
    const graph = await (await fetch(map["#hamur-chunk/graph"])).json();
    const seen = new Set();
    const segments = new Set();
    const visit = (at) => {
      if (seen.has(at)) return;
      seen.add(at);
      for (const to of graph.imports[at]) visit(to);
      for (const to of graph.render?.[String(at)] ?? []) {
        segments.add(to);
        visit(to);
      }
    };
    for (const name of ${JSON.stringify(names)}) if (graph.routes?.[name] !== undefined) visit(graph.routes[name]);
    const base = new URL(map["#hamur-chunk/graph"], location.href);
    const url = (at) => new URL(graph.files[at] + ".js" + base.search, base).href;
    return { all: [...seen].map(url), segments: [...segments].map(url) };
  })()`)

const attribute = (page: Page, selector: string, name: string) =>
  page.evaluate<string | null>(
    `document.querySelector(${JSON.stringify(selector)})?.getAttribute(${JSON.stringify(name)}) ?? null`,
  )

browserDescribe("qwik · routing", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-routing", "qwik-routing")
  }, 180_000)

  browserTest(
    "a Link click navigates with no document request and the links follow the page on screen",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Home page", "Route: /"])
      expect(await attribute(page, "#home-link", "class")).toBe("router-link-active here")
      await page.click("About")
      await page.waitForLines(["About page", "Route: /about"], ["Home page"])
      expect(await page.path()).toBe("/about")
      await page.waitFor(
        () => attribute(page, "#about-link", "class"),
        (value) => value === "on router-link-exact-active",
        "the about link's class",
      )
      expect(await attribute(page, "#home-link", "aria-current")).toBe(null)
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a route-relative Link follows the route on screen", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Home page", "Route: /"])
    expect(await attribute(page, "#here-link", "href")).toBe("/")
    await page.click("About")
    await page.waitForLines(["About page", "Route: /about"], ["Home page"])
    await page.waitFor(
      () => attribute(page, "#here-link", "href"),
      (value) => value === "/about",
      "the route-relative link's href",
    )
    expect(await attribute(page, "#here-link", "aria-current")).toBe("page")
    expect(page.problems()).toEqual([])
  })

  browserTest("a handler that captured useRouter() navigates through the resumed client", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Home page"])
    await page.click("Router to about")
    await page.waitForLines(["About page"], ["Home page"])
    expect(await page.path()).toBe("/about")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("a named outlet renders its slot's chain after a navigation", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Home page"])
    await page.click("Open A")
    await page.waitForLines(["Main A", "Team A from dash", "Team path: a, first a"], ["Home page", "Team index"])
    await page.click("Open Settings")
    await page.waitForLines(["Main Settings", "Team A from dash"], ["Main A", "Team default"])
    expect(await page.path()).toBe("/dash/settings")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "a failed slot shows its boundary and a slow one its pending component beside the page",
    target,
    async (page) => {
      await page.gotoScriptFree("/dash/broken")
      await page.waitForLines(["Main Broken", "Team failed 503"], ["Team Broken"])
      await page.click("Dash A")
      await page.waitForLines(["Main A", "Team A from dash"], ["Main Broken", "Team failed 503"])
      await page.click("Open Broken")
      await page.waitForLines(["Main Broken", "Team failed 503", "Team path: broken, first broken"], ["Main A"])
      await page.click("Open Slow")
      await page.waitForLines(["Main Slow", "Team loading"], ["Team Slow slot slow data"])
      await page.waitForLines(["Main Slow", "Team Slow slot slow data"], ["Team loading"])
      expect(page.documents.length).toBe(1)
    },
  )

  browserTest("Form sends its get form through the started client's navigator", target, async (page) => {
    await page.gotoScriptFree("/form")
    await page.waitForLines(["Form page", "Query: none"])
    await startClient(page)
    await page.click("Search")
    await page.waitForLines(["Query: hamur"])
    expect(new URL(await page.evaluate<string>("location.href")).search).toBe("?q=hamur")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("useSearch's set navigates to the page with the new search", target, async (page) => {
    await page.gotoScriptFree("/items/7")
    await page.waitForLines(["Page: none"])
    await page.click("Next page")
    await page.waitForLines(["Page: 2"])
    expect(await page.evaluate<string>("location.search")).toBe("?page=2")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "the loading indicator shows, useLinkStatus is pending and the route announcer speaks on a slow navigation",
    target,
    async (page) => {
      await page.gotoScriptFree("/links")
      await page.waitForLines(["Links page", "Slow idle"])
      await page.click("Slow idle")
      await page.waitForLines(["Slow pending"])
      await page.waitFor(
        () => page.evaluate<string>(`document.querySelector("[data-hamur-loading-indicator]").style.opacity`),
        (opacity) => opacity === "1",
        "the loading indicator to show",
      )
      await page.waitForLines(["Slow page"], ["Links page"])
      await page.waitFor(
        () => page.evaluate<string>(`document.querySelector("[data-hamur-route-announcer]").textContent`),
        (message) => message.trim().length > 0,
        "the route announcer's message",
      )
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a Form with no action in the layout follows the page after a navigation", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Home page"])
    expect(await attribute(page, "#layout-form", "action")).toBe("/")
    await page.click("About")
    await page.waitForLines(["About page"], ["Home page"])
    await page.waitFor(
      () => attribute(page, "#layout-form", "action"),
      (value) => value === "/about",
      "the layout form's action",
    )
    expect(page.problems()).toEqual([])
  })

  browserTest("two unawaited search updaters chain: the second sees the first's write", target, async (page) => {
    await page.gotoScriptFree("/items/7")
    await page.waitForLines(["Page: none"])
    await page.click("Bump twice")
    await page.waitForLines(["Page: 2"])
    expect(await page.evaluate<string>("location.search")).toBe("?page=2")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("an Outlet's context follows the page that renders it", target, async (page) => {
    await page.gotoScriptFree("/dash/a")
    await page.waitForLines(["Main A", "Team A from dash", "Team path /dash/a"])
    await page.click("Open Settings")
    await page.waitForLines(["Main Settings", "Team A from dash", "Team path /dash/settings"], ["Team path /dash/a"])
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("useLinkStatus follows the href its Link renders after a navigation", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Home page"])
    await page.click("About")
    await page.waitForLines(["About page"], ["Home page"])
    await page.waitFor(
      () => attribute(page, "#status-link", "href"),
      (value) => value === "/slow",
      "the status link's href",
    )
    await page.click("Status link idle")
    await page.waitFor(
      () => page.evaluate<string>(`document.querySelector("#status-link").textContent.trim()`),
      (text) => text === "Status link pending",
      "the status link to be pending",
    )
    await page.waitForLines(["Slow page"])
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "a Link and a Form first rendered before the client started build their hrefs through it",
    target,
    async (page) => {
      await page.gotoScriptFree("/late")
      await page.waitForLines(["Late page"])
      expect(await page.evaluate<boolean>("Boolean(history.state?.hamurKey)")).toBe(false)
      await page.click("Show late")
      await page.waitFor(
        () => attribute(page, "#late-link", "href"),
        (value) => value === "/items/7",
        "the late link's href",
      )
      expect(await attribute(page, "#late-form", "action")).toBe("/items/7")
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a slot that shows another route follows it from one entry to the next", target, async (page) => {
    await page.gotoScriptFree("/feed")
    await page.waitForLines(["Feed"], ["Modal path /feed/photo/1"])
    await page.click("Open photo 1")
    await page.waitForLines(["Feed", "Modal path /feed/photo/1"])
    expect(await page.path()).toBe("/feed/photo/1")
    await page.click("Open photo 2")
    await page.waitForLines(["Feed", "Modal path /feed/photo/2"], ["Modal path /feed/photo/1"])
    expect(await page.path()).toBe("/feed/photo/2")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "a LoadingIndicator a component renders after the client started paints a navigation",
    target,
    async (page) => {
      await page.gotoScriptFree("/late")
      await page.waitForLines(["Late page"])
      await startClient(page)
      await page.click("Show widgets")
      await page.waitFor(
        () =>
          page.evaluate<boolean>(
            `Boolean(document.querySelector('[data-hamur-loading-indicator][data-color="#abcdef"]'))`,
          ),
        Boolean,
        "the late indicator",
      )
      await page.click("Status link idle")
      await page.waitFor(
        () =>
          page.evaluate<string>(
            `document.querySelector('[data-hamur-loading-indicator][data-color="#abcdef"]').style.opacity`,
          ),
        (opacity) => opacity === "1",
        "the late indicator to show",
      )
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a RouteAnnouncer a component renders after the page's own one stays inert", target, async (page) => {
    await page.gotoScriptFree("/late")
    await page.waitForLines(["Late page"])
    await startClient(page)
    await page.click("Show widgets")
    await page.waitFor(
      () => page.evaluate<boolean>(`document.querySelectorAll('[aria-live="off"][aria-atomic]').length === 1`),
      Boolean,
      "the late announcer, inert",
    )
    expect(await page.evaluate<number>(`document.querySelectorAll("[data-hamur-route-announcer]").length`)).toBe(1)
    expect(
      await page.evaluate<number>(`document.querySelectorAll("#" + ${JSON.stringify(ROUTE_ANNOUNCER_ID)}).length`),
    ).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("the route announcer a Qwik render wrote is hidden once the client binds it", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Home page"])
    await page.click("About")
    await page.waitForLines(["About page"], ["Home page"])
    await page.waitFor(
      () => page.evaluate<string>(`document.querySelector("[data-hamur-route-announcer]").textContent`),
      (message) => message.trim().length > 0,
      "the route announcer's message",
    )
    expect(
      await page.evaluate<number>(
        `document.querySelector("[data-hamur-route-announcer]").getBoundingClientRect().height`,
      ),
    ).toBeLessThanOrEqual(1)
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "after a hover on a link, its click requests none of the page's render segments",
    target,
    async (page) => {
      await page.gotoScriptFree("/start")
      await page.waitForLines(["Start page"])
      const expected = (await renderClosure(page, ["deep", "layout:default"])).all
      expect(expected.length).toBeGreaterThan(4)
      const { x, y } = await page.evaluate<{ x: number; y: number }>(`(() => {
      const rect = document.querySelector("#deep-link").getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    })()`)
      await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y })
      await page.waitFor(
        () => page.evaluate<boolean>("Boolean(history.state?.hamurKey)"),
        Boolean,
        "the client to start",
      )
      await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 })
      await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y })
      await page.waitFor(
        async () => expected.filter((url) => !page.requests.includes(url)),
        (missing) => missing.length === 0,
        "the hover to preload the render closure of the deep page and the layout",
      )
      const before = page.requests.length
      await page.click("Deep page")
      await page.waitForLines(["Level three: 0"], ["Start page"])
      expect(page.requests.slice(before).filter((url) => expected.includes(url))).toEqual([])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "once the resumed page is idle, it preloads the render closure of its route, its layout and the app root without an event",
    target,
    async (page) => {
      await page.gotoScriptFree("/start")
      await page.waitForLines(["Start page"])
      const expected = (await renderClosure(page, ["start", "layout:default", "app:root"])).all
      expect(expected.length).toBeGreaterThan(4)
      await page.waitFor(
        async () => expected.filter((url) => !page.requests.includes(url)),
        (missing) => missing.length === 0,
        "the idle page to preload the render closure of the page on screen",
      )
      expect(await page.evaluate<boolean>("Boolean(history.state?.hamurKey)")).toBe(false)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "without a hover, the first click after the page resumed requests every render segment of the page and of the layout on screen in one round",
    target,
    async (page) => {
      await page.gotoScriptFree("/start")
      await page.waitForLines(["Start page"])
      const expected = (await renderClosure(page, ["deep", "layout:default"])).segments
      await startClient(page)
      const loaded = new Set(page.requests)
      await page.evaluate(`(() => {
        const rounds = (window.__preloadRounds = []);
        new MutationObserver((records) => {
          const links = records
            .flatMap((record) => [...record.addedNodes])
            .filter((node) => node instanceof HTMLLinkElement && node.rel === "modulepreload")
            .map((link) => link.href);
          if (links.length) rounds.push(links);
        }).observe(document.head, { childList: true });
      })()`)
      const before = page.requests.length
      await page.click("Deep page without prefetch")
      await page.waitForLines(["Level three: 0"], ["Start page"])
      const fetched = expected.filter((url) => !loaded.has(url))
      expect(fetched.length).toBeGreaterThanOrEqual(4)
      expect(fetched.filter((url) => !page.requests.slice(before).includes(url))).toEqual([])
      const rounds = await page.evaluate<string[][]>("window.__preloadRounds")
      const round = rounds.find((links) => links.includes(fetched[0]!)) ?? []
      expect(fetched.filter((url) => !round.includes(url))).toEqual([])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a page rendered by a client navigation shows with its usePreventNavigate registered, so a back at once is blocked",
    target,
    async (page) => {
      await page.gotoScriptFree("/guard")
      await page.waitForLines(["Guard page", "Blocker: unblocked"])
      await page.waitFor(
        () => page.evaluate<boolean>("Boolean(history.state?.hamurKey)"),
        Boolean,
        "the client to start",
      )
      // A slow network widens the time between the paint and a registration made after it.
      await page.session.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 150,
        downloadThroughput: -1,
        uploadThroughput: -1,
      })
      await page.click("Prevent page")
      await page.waitForLines(["Prevent page", "Prevented: 0"], ["Guard page"])
      await page.back()
      await page.waitForLines(["Prevented: 1"])
      await page.waitFor(
        () => page.path(),
        (path) => path === "/prevent",
        "location.pathname /prevent after the blocked back",
      )
      expect(await page.heading()).toBe("Prevent page")
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a blocker keeps its pending navigation when its predicate changes", target, async (page) => {
    await page.gotoScriptFree("/guard")
    await page.waitForLines(["Guard page", "Blocker: unblocked"])
    await page.waitFor(() => page.evaluate<boolean>("Boolean(history.state?.hamurKey)"), Boolean, "the client to start")
    await page.waitForLines(["Guard: armed"])
    await page.click("Make dirty")
    await page.waitForLines(["Form: dirty"])
    await page.click("Leave")
    await page.waitForLines(["Blocker: blocked"])
    expect(await page.path()).toBe("/guard")
    await page.click("Make clean")
    await page.waitForLines(["Form: clean"])
    await Bun.sleep(300)
    await page.waitForLines(["Blocker: blocked"])
    await page.click("Proceed")
    await page.waitForLines(["About page"], ["Guard page"])
    expect(await page.path()).toBe("/about")
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "useAction runs a handler from a page that had no client: pending, then its value, its fail() or its error",
    target,
    async (page) => {
      await page.gotoScriptFree("/check")
      await page.waitForLines(["State: first - -", "Action: idle", "Form: idle"])
      await page.click("Good")
      await page.waitForLines(["Action: running", "Form: running"])
      await page.waitForLines(["State: good - -", "Action: idle", "Form: idle", "Heard: saved good,"])
      await page.click("Short")
      await page.waitForLines(["State: good 422 -", "Action: idle"])
      await page.click("Break")
      await page.waitForLines(["State: good - 503", "Action: idle", "Heard: saved good, error 503,"])
      await page.click("Reset")
      await page.waitForLines(["State: first - -"])
      expect(page.documents).toHaveLength(1)
      expect(page.problems((entry) => /status of (422|503)/.test(entry.text))).toEqual([])
    },
  )

  browserTest("a visible time starts ticking when it becomes relative", target, async (page) => {
    await page.gotoScriptFree("/check")
    await page.click("Good")
    await page.waitForLines(["State: good - -"])
    await page.evaluate("Date.now = () => new Date(document.querySelector('#clock').dateTime).getTime() + 120000")
    await page.click("Edit")
    await page.waitForLines(["2 minutes ago"])
  })

  browserTest("a browser fetch honors an already cancelled request", target, async (page) => {
    await page.gotoScriptFree("/check")
    await page.click("Edit")
    await page.waitForLines(["Search: error"])
  })

  browserTest("a mounted editor switches actions and follows the new form", target, async (page) => {
    await page.gotoScriptFree("/check")
    await page.click("Good")
    await page.waitForLines(["State: good - -"])
    await page.click("Edit")
    await page.waitForLines(["State: first - -", "Create"])
    await page.click("Good")
    await page.waitForLines(["Form: running"])
    await page.waitForLines(["State: updated good - -", "Form: idle"])
    await page.click("Good")
    await page.waitForLines(["Action: running"])
    await page.click("Create")
    await page.waitForLines(["State: first - -", "Action: idle"])
    await page.click("Short")
    await page.waitForLines(["State: first 422 -", "Note: Too short"])
  })

  browserTest(
    "a posted form shows its issue and value from useForm, and the page keeps them once its client starts",
    target,
    async (page) => {
      await page.gotoScriptFree("/check")
      await page.evaluate(`document.querySelector("#check-note").value = "a"`)
      await page.click("Send")
      await page.waitFor(
        async () => page.documents.length,
        (count) => count === 2,
        "the document request of the post",
      )
      await page.waitForLines(["State: first 422 -", "Note: Too short"])
      await page.click("Good")
      await page.waitForLines(["State: good - -", "Action: idle"], ["Note: Too short"])
      expect(page.problems((entry) => entry.text.includes("status of 422"))).toEqual([])
    },
  )
})
