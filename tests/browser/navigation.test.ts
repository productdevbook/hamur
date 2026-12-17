import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { chunkClosure } from "../../packages/hamur/src/runtime/chunk-closure.ts"
import type { Manifest } from "../../packages/hamur/src/build/context.ts"
import type { ChunkGraph } from "../../packages/hamur/src/runtime/preload.ts"
import {
  browserDescribe,
  browserTest,
  chunkGraphURL,
  doorId,
  eachPreview,
  editFile,
  preview,
  previewChanged,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

/** Holds every script request from now on, until the returned function lets them all go on. */
async function holdScripts(page: Page): Promise<() => void> {
  const held: string[] = []
  let holding = true
  const go = (requestId: string) => void page.session.send("Fetch.continueRequest", { requestId }).catch(() => {})
  page.session.on("Fetch.requestPaused", (params) => (holding ? held.push(params.requestId) : go(params.requestId)))
  await page.session.send("Fetch.enable", { patterns: [{ urlPattern: "*.js*" }] })
  return () => {
    holding = false
    held.splice(0).forEach(go)
  }
}

const locationPath = (page: Page) => page.evaluate<string>("location.pathname + location.search")

/** Reloads the page on screen, goes back while its scripts are held, then lets them go on. */
async function backBeforeStart(page: Page, at: string, to: string): Promise<void> {
  const release = await holdScripts(page)
  const documents = page.documents.length
  await page.session.send("Page.reload")
  await page.waitFor(
    async () => [
      page.documents.length,
      await page.evaluate<boolean>("history.state !== null && !!document.querySelector('h1')"),
    ],
    ([count, shown]) => count === documents + 1 && shown === true,
    `the reload of ${at}`,
  )
  await Bun.sleep(300)
  await page.back()
  await page.waitFor(
    () => locationPath(page),
    (path) => path === to,
    `the URL ${to}`,
  )
  release()
}

browserDescribe("navigation", () => {
  eachPreview((library, target) => {
    browserTest(
      "back after a reload, before the app started, loads the document of the URL once",
      target,
      async (page) => {
        await page.goto("/")
        await page.click("About")
        await page.waitForPage("About", "/about")
        await backBeforeStart(page, "/about", "/")
        await page.waitForPage("Home", "/")
        await page.settle()
        expect([await page.heading(), await page.path()]).toEqual(["Home", "/"])
        expect(page.documents).toHaveLength(3)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "back after a reload, before the app started, to another query of the page loads the document of the URL once",
      target,
      async (page) => {
        await page.goto("/")
        await page.click("View a")
        await page.waitFor(
          () => locationPath(page),
          (path) => path === "/?view=a",
          "/?view=a",
        )
        await page.click("View b")
        await page.waitFor(
          () => locationPath(page),
          (path) => path === "/?view=b",
          "/?view=b",
        )
        await backBeforeStart(page, "/?view=b", "/?view=a")
        await page.waitFor(
          async () => page.documents.length,
          (count) => count === 3,
          "the document of /?view=a",
        )
        await page.settle()
        expect(page.documents.at(-1)).toEndWith("/?view=a")
        expect(page.documents).toHaveLength(3)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "K13 · Link navigation changes the page and the title without a document request",
      target,
      async (page) => {
        await page.goto("/")
        expect(page.documents).toHaveLength(1)
        await page.click("About")
        await page.waitForPage("About", "/about")
        await page.waitForServerTitle("/about")
        expect(page.documents).toHaveLength(1)
        await page.click("Home")
        await page.waitForPage("Home", "/")
        await page.waitForServerTitle("/")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a click on a link to a page shown before starts after the click's task and fetches nothing for it",
      target,
      async (page) => {
        await page.goto("/")
        await page.click("About")
        await page.waitForPage("About", "/about")
        await page.click("Home")
        await page.waitForPage("Home", "/")
        await page.settle()
        const before = page.requests.length
        const started = await page.evaluate<string>(`new Promise((resolve) => {
          let marker = false
          const channel = new MessageChannel()
          channel.port1.onmessage = () => (marker = true)
          channel.port2.postMessage(null)
          document.addEventListener("hamur:beforenavigate", () => resolve(marker ? "after the click task" : "in the click task"), { once: true })
          ;[...document.querySelectorAll("a")].find((node) => node.textContent.trim() === "About").click()
        })`)
        expect(started).toBe("after the click task")
        await page.waitForPage("About", "/about")
        expect(page.requests.slice(before).filter((url) => /about/i.test(new URL(url).pathname))).toEqual([])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "/k61-nav → /slow · while it loads the clicked anchor has router-link-pending and aria-busy, another link has neither, and nothing stays marked",
      target,
      async (page) => {
        await page.goto("/k61-nav")
        await Bun.sleep(300)
        await page.click("K61 slow")
        await Bun.sleep(300)
        const marks = await page.evaluate<Array<[string | null, boolean, string | null]>>(
          `[...document.querySelectorAll("a[data-hamur-prefetch]")].map((anchor) => [anchor.getAttribute("href"), anchor.classList.contains("router-link-pending"), anchor.getAttribute("aria-busy")])`,
        )
        expect(marks.find(([href]) => href === "/slow")).toEqual(["/slow", true, "true"])
        expect(marks.filter(([href]) => href !== "/slow").length).toBeGreaterThan(0)
        expect(marks.filter(([href, pending, busy]) => href !== "/slow" && (pending || busy !== null))).toEqual([])
        await page.waitForLines(["K61 slow"], ["K61 nav", "K61 pending"], 4000)
        expect(
          await page.evaluate<number>(`document.querySelectorAll("[aria-busy], .router-link-pending").length`),
        ).toBe(0)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a page painted by a client navigation reads Navigation: idle", target, async (page) => {
      await page.goto("/about")
      await page.evaluate(
        `(() => { const link = document.createElement("a"); link.href = "/app-info"; document.body.append(link); link.click(); link.remove(); })()`,
      )
      await page.waitFor(
        () => page.path(),
        (path) => path === "/app-info",
        "/app-info",
      )
      await page.waitForText("Navigation: idle")
      await Bun.sleep(300)
      expect((await page.text()).split("\n")).toContain("Navigation: idle")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest("K25 ·/blog/a → Blog b shows the echo of b without a document request", target, async (page) => {
      await page.goto("/blog/a")
      if (library !== "html") await page.waitForText("Echo: a")
      await page.click("Blog b")
      await page.waitForPage("Post: b", "/blog/b")
      await page.waitForText("Echo: b")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest("K14 · back restores the page and its scroll position, forward returns", target, async (page) => {
      await page.viewport(1000, 400)
      await page.goto("/")
      await page.evaluate(`(() => {
        const top = document.createElement("div");
        top.style.height = "300px";
        document.body.prepend(top);
        const bottom = document.createElement("div");
        bottom.style.height = "2000px";
        document.body.append(bottom);
        scrollTo(0, 300);
      })()`)
      await page.waitFor(
        () => page.scrollY(),
        (y) => y === 300,
        "scrollY 300",
      )
      await page.click("About")
      await page.waitForPage("About", "/about")
      await page.waitFor(
        () => page.scrollY(),
        (y) => y === 0,
        "scrollY 0 on /about",
      )
      await page.back()
      await page.waitForPage("Home", "/")
      await page.waitFor(
        () => page.scrollY(),
        (y) => Math.abs(y - 300) <= 2,
        "scrollY 300 back on /",
      )
      await page.forward()
      await page.waitForPage("About", "/about")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "a container with data-hamur-scroll-restore is back at its position after /about and back",
      target,
      async (page) => {
        await page.goto("/")
        await page.evaluate(`(() => {
        const nav = document.createElement("div");
        nav.id = "scroll-nav";
        nav.setAttribute("data-hamur-scroll-restore", "nav");
        nav.style.cssText = "position:fixed;right:0;bottom:0;width:100px;height:100px;overflow:auto;pointer-events:none";
        const tall = document.createElement("div");
        tall.style.height = "2000px";
        nav.append(tall);
        document.body.append(nav);
        nav.scrollTop = 400;
      })()`)
        await page.waitFor(
          () => page.evaluate<number>(`document.getElementById("scroll-nav").scrollTop`),
          (top) => top === 400,
          "nav scrollTop 400",
        )
        await page.click("About")
        await page.waitForPage("About", "/about")
        await page.evaluate(`document.getElementById("scroll-nav").scrollTop = 0`)
        await page.back()
        await page.waitForPage("Home", "/")
        await page.waitFor(
          () => page.evaluate<number>(`document.getElementById("scroll-nav").scrollTop`),
          (top) => Math.abs(top - 400) <= 2,
          "nav scrollTop 400 back on /",
        )
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})

browserDescribe("back before the app started on prerendered pages", () => {
  let server: Awaited<ReturnType<typeof previewChanged>>
  beforeAll(async () => {
    server = await previewChanged("react", "back-start", (root) =>
      editFile(root, "hamur.config.ts", (source) =>
        source.replace("routeRules: {", 'routeRules: { "/": { prerender: true }, "/about": { prerender: true },'),
      ),
    )
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = {
    label: "back-start",
    origin: () => server.origin,
    output: () => server?.output() ?? "",
  }

  browserTest("the document of the URL loads once", target, async (page) => {
    await page.goto("/")
    await page.click("About")
    await page.waitForPage("About", "/about")
    await backBeforeStart(page, "/about", "/")
    await page.waitForPage("Home", "/")
    await page.settle()
    expect(await Bun.file(join(server.root, ".output/public/about/index.html")).exists()).toBe(true)
    expect(page.documents).toHaveLength(3)
    expect(page.problems()).toEqual([])
  })
})

const slowLoader = `export const load = async () => { await new Promise((r) => setTimeout(r, 1500)); return { slow: true }; };
`

const racePages: Record<string, Record<string, string>> = {
  html: {
    "app/pages/long.ts": `import { Link, useHead } from "@hamur/adapter-html";
export default function Long(): string {
  useHead({ title: "Long" });
  return \`<main><h1>Long</h1>\${Link({ to: "/about", children: "About" })} <a href="#s2">To s2</a><div style="height:2000px"></div><div id="s2">S2</div><div style="height:3000px"></div></main>\`;
}
`,
    "app/pages/scroll-link.ts": `import { Link, useHead } from "@hamur/adapter-html";
export default function ScrollLink(): string {
  useHead({ title: "Scroll link" });
  return \`<main><h1>Scroll link</h1>\${Link({ to: "/long", scroll: false, style: "position:fixed;top:0;left:0", children: "Stay" })}\${Link({ to: "/long", style: "position:fixed;top:40px;left:0", children: "Top" })}<div style="height:5000px"></div></main>\`;
}
`,
    "app/pages/slow.ts": `import { Link, useHead } from "@hamur/adapter-html";
export default function Slow(): string {
  useHead({ title: "Slow" });
  return \`<main><h1>Slow</h1>\${Link({ to: "/about", children: "About" })}</main>\`;
}
`,
    "app/pages/slow.load.ts": slowLoader,
    "app/pages/many.ts": `import { Link } from "@hamur/adapter-html";
export default function Many(): string {
  let links = "";
  for (let i = 0; i < 100; i++) links += Link({ to: "/blog/p" + i, prefetch: "visible", children: "p" + i }) + " ";
  return \`<main><h1>Many</h1>\${links}</main>\`;
}
`,
    "app/pages/leave.ts": `import { Link, useHead, useRouter } from "@hamur/adapter-html";
export default function Leave(): string {
  useHead({ title: "Leave" });
  if (typeof window !== "undefined") (window as unknown as { __router: unknown }).__router = useRouter();
  return \`<main><h1>Leave</h1>\${Link({ to: "/about", children: "About" })}</main>\`;
}
`,
  },
  react: {
    "app/pages/long.tsx": `import { Link, useHead } from "@hamur/adapter-react";
export default function Long() {
  useHead({ title: "Long" });
  return (<main><h1>Long</h1><Link to="/about">About</Link> <a href="#s2">To s2</a><div style={{ height: 2000 }} /><div id="s2">S2</div><div style={{ height: 3000 }} /></main>);
}
`,
    "app/pages/scroll-link.tsx": `import { Link, useHead } from "@hamur/adapter-react";
export default function ScrollLink() {
  useHead({ title: "Scroll link" });
  return (<main><h1>Scroll link</h1><Link to="/long" scroll={false} style={{ position: "fixed", top: 0, left: 0 }}>Stay</Link><Link to="/long" style={{ position: "fixed", top: 40, left: 0 }}>Top</Link><div style={{ height: 5000 }} /></main>);
}
`,
    "app/pages/slow.tsx": `import { Link, useHead } from "@hamur/adapter-react";
export default function Slow() {
  useHead({ title: "Slow" });
  return (<main><h1>Slow</h1><Link to="/about">About</Link></main>);
}
`,
    "app/pages/slow.load.ts": slowLoader,
    "app/pages/many.tsx": `import { Link } from "@hamur/adapter-react";
export default function Many() {
  return (<main><h1>Many</h1>{Array.from({ length: 100 }, (_, i) => <Link key={i} to={"/blog/p" + i} prefetchOn="visibility">{"p" + i}</Link>)}</main>);
}
`,
  },
}

browserDescribe("navigation races, history keys and prefetch", () => {
  for (const [library, files] of Object.entries(racePages)) {
    describe(`${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>>
      beforeAll(async () => {
        server = await previewChanged(
          library,
          "c155",
          async (root) => {
            for (const [path, text] of Object.entries(files)) await Bun.write(join(root, path), text)
          },
          ["blog"],
        )
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `c155-${library}`, origin: () => server.origin, output: () => server?.output() ?? "" }
      const near = (expected: number) => (y: number) => Math.abs(y - expected) <= 2

      browserTest("back then forward during a slow load shows the page at the URL", target, async (page) => {
        await page.goto("/slow")
        await page.click("About")
        await page.waitForPage("About", "/about")
        await page.back()
        await Bun.sleep(150)
        await page.forward()
        await Bun.sleep(2500)
        expect([await page.heading(), await page.path()]).toEqual(["About", "/about"])
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })

      browserTest("back to an entry made by a #hash link restores its own position", target, async (page) => {
        await page.viewport(1000, 400)
        await page.goto("/long")
        await page.click("To s2")
        const atHash = await page.waitFor(
          () => page.scrollY(),
          (y) => y > 1500,
          "the scroll to #s2",
        )
        await Bun.sleep(200)
        await page.evaluate(`document.querySelector('a[href="/about"]').click()`)
        await page.waitForPage("About", "/about")
        await page.back()
        await page.waitForPage("Long", "/long")
        await page.waitFor(() => page.scrollY(), near(atHash), `scrollY ${atHash} at /long#s2`)
        expect(page.documents).toHaveLength(1)
      })

      browserTest(
        "a Link with scroll={false} keeps scrollY on the next page; one without goes to the top",
        target,
        async (page) => {
          await page.viewport(1000, 400)
          await page.goto("/scroll-link")
          await page.evaluate(`scrollTo(0, 300)`)
          await page.waitFor(
            () => page.scrollY(),
            (y) => y === 300,
            "scrollY 300",
          )
          await page.click("Stay")
          await page.waitForPage("Long", "/long")
          await Bun.sleep(300)
          expect(near(300)(await page.scrollY())).toBe(true)
          await page.goto("/scroll-link")
          await page.evaluate(`scrollTo(0, 300)`)
          await page.waitFor(
            () => page.scrollY(),
            (y) => y === 300,
            "scrollY 300 again",
          )
          await page.click("Top")
          await page.waitForPage("Long", "/long")
          await page.waitFor(
            () => page.scrollY(),
            (y) => y === 0,
            "scrollY 0 on /long",
          )
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("back and forward between #hash entries of one page scroll", target, async (page) => {
        await page.viewport(1000, 400)
        await page.goto("/long")
        const before = await page.scrollY()
        await page.click("To s2")
        const atHash = await page.waitFor(
          () => page.scrollY(),
          (y) => y > 1500,
          "the scroll to #s2",
        )
        await Bun.sleep(200)
        await page.back()
        await page.waitFor(() => page.scrollY(), near(before), `scrollY ${before} after back`)
        await page.forward()
        await page.waitFor(() => page.scrollY(), near(atHash), `scrollY ${atHash} after forward`)
        expect(page.documents).toHaveLength(1)
      })

      browserTest(
        "a data-hamur-reload link to a #hash of the page loads the document and ends at the hash",
        target,
        async (page) => {
          await page.viewport(1000, 400)
          await page.goto("/long")
          await page.evaluate(
            `[...document.querySelectorAll("a")].find((node) => node.textContent.trim() === "To s2").setAttribute("data-hamur-reload", "")`,
          )
          await page.click("To s2")
          await page.waitFor(
            async () => page.documents.length,
            (count) => count === 2,
            "the second document",
          )
          await page.waitFor(
            () => page.scrollY(),
            (y) => y > 1500,
            "the scroll to #s2",
          )
          expect(await page.evaluate<string>("location.pathname + location.hash")).toBe("/long#s2")
        },
      )

      browserTest("a reload keeps the scroll position; a fresh load starts at the top", target, async (page) => {
        await page.viewport(1000, 400)
        await page.goto("/long")
        await page.evaluate("scrollTo(0, 1500)")
        await Bun.sleep(200)
        await page.session.send("Page.reload", {})
        await page.waitFor(
          async () => page.documents.length,
          (count) => count === 2,
          "the reload",
        )
        await page.settle()
        await page.waitFor(() => page.scrollY(), near(1500), "scrollY 1500 after the reload")
        await Bun.sleep(300)
        expect(near(1500)(await page.scrollY())).toBe(true)
        await page.goto("/long")
        expect(await page.scrollY()).toBe(0)
      })

      if (library === "html") {
        browserTest(
          "navigate() to another origin without external rejects and makes no document request",
          target,
          async (page) => {
            await page.goto("/leave")
            await page.click("About")
            await page.waitForPage("About", "/about")
            await page.back()
            await page.waitForPage("Leave", "/leave")
            const outcomes = await page.evaluate<string[]>(
              `Promise.all(["https://evil.example/phish", "//evil.example/x", "/\\\\evil.example"].map((to) => __router.navigate(to).then(() => "resolved", (error) => error.name)))`,
            )
            expect(outcomes).toEqual(["TypeError", "TypeError", "TypeError"])
            await Bun.sleep(500)
            expect(page.documents).toHaveLength(1)
            expect(await page.path()).toBe("/leave")
            await page.evaluate(`__router.navigate(location.origin + "/about")`)
            await page.waitForPage("About", "/about")
            expect(page.documents).toHaveLength(1)
          },
        )
      }

      browserTest("100 visible links make no loader request", target, async (page) => {
        await page.goto("/many")
        await Bun.sleep(1500)
        const count = await page.evaluate<number>(
          `performance.getEntriesByType("resource").filter((entry) => entry.name.includes("/_hamur/fn/")).length`,
        )
        expect(count).toBe(0)
        expect(page.problems()).toEqual([])
      })
    })
  }
})

const heavyModule = `export function heavy(count: number): string {
  let text = "";
  for (let i = 0; i < count; i++) text += String.fromCharCode(97 + (i % 26));
  return "heavy " + text.length + " " + text.slice(0, 3);
}
`
const lazyModule = `export const lazyValue = "lazy loaded";\n`
const navOnlyCss = `.nav-only { color: rgb(1, 2, 3); }\n`

const stablePages: Record<string, Record<string, string>> = {
  html: {
    "app/pages/deps-a.ts": `import { heavy } from "../utils/heavy.ts";
export default function DepsA(): string {
  return \`<main><h1>Deps A</h1><p>\${heavy(5)}</p></main>\`;
}
`,
    "app/pages/deps-b.ts": `import { heavy } from "../utils/heavy.ts";
export default function DepsB(): string {
  return \`<main><h1>Deps B</h1><p>\${heavy(7)}</p></main>\`;
}
`,
    "app/pages/dyn.ts": `if (typeof document !== "undefined") import("../utils/lazy.ts").then((module) => { document.body.dataset.lazy = module.lazyValue; });
export default function Dyn(): string {
  return "<main><h1>Dyn</h1></main>";
}
`,
    "app/pages/css-page.ts": `import "../assets/nav-only.css";
export default function CssPage(): string {
  return '<main><h1>CSS page</h1><p class="nav-only">styled</p></main>';
}
`,
  },
  react: {
    "app/pages/deps-a.tsx": `import { heavy } from "../utils/heavy.ts";
export default function DepsA() {
  return (<main><h1>Deps A</h1><p>{heavy(5)}</p></main>);
}
`,
    "app/pages/deps-b.tsx": `import { heavy } from "../utils/heavy.ts";
export default function DepsB() {
  return (<main><h1>Deps B</h1><p>{heavy(7)}</p></main>);
}
`,
    "app/pages/dyn.tsx": `import { useEffect } from "react";
export default function Dyn() {
  useEffect(() => {
    import("../utils/lazy.ts").then((module) => { document.body.dataset.lazy = module.lazyValue; });
  }, []);
  return (<main><h1>Dyn</h1></main>);
}
`,
    "app/pages/css-page.tsx": `import "../assets/nav-only.css";
export default function CssPage() {
  return (<main><h1>CSS page</h1><p className="nav-only">styled</p></main>);
}
`,
  },
}

browserDescribe("stable client chunks through the import map", () => {
  for (const [library, files] of Object.entries(stablePages)) {
    describe(`${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>>
      let manifest: Manifest & { importMap: Record<string, string> }
      /** Every client chunk's URL: the import map's and the chunk graph's. */
      let chunkFiles: Set<string>
      beforeAll(async () => {
        server = await previewChanged(library, "c200", async (root) => {
          await editFile(root, "hamur.config.ts", (source) =>
            source.replace("app: {", 'app: { link: { prefetchOn: "interaction" },'),
          )
          await Bun.write(join(root, "app/utils/heavy.ts"), heavyModule)
          await Bun.write(join(root, "app/utils/lazy.ts"), lazyModule)
          await Bun.write(join(root, "app/assets/nav-only.css"), navOnlyCss)
          for (const [path, text] of Object.entries(files)) await Bun.write(join(root, path), text)
        })
        manifest = await Bun.file(join(server.root, ".output/server/manifest.json")).json()
        const graphURL = manifest.importMap["#hamur-chunk/graph"]!
        const graph = (await Bun.file(join(server.root, ".output/public", graphURL)).json()) as ChunkGraph
        chunkFiles = new Set([
          ...Object.values(manifest.importMap),
          ...graph.files.map((file) => `${graphURL.slice(0, graphURL.lastIndexOf("/") + 1)}${file}.js`),
        ])
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `c200-${library}`, origin: () => server.origin, output: () => server?.output() ?? "" }
      const scripts = (page: Page) =>
        page.evaluate<string[]>(
          `performance.getEntriesByType("resource").map((entry) => new URL(entry.name).pathname).filter((path) => path.endsWith(".js"))`,
        )
      const outsideChunks = async (page: Page) => (await scripts(page)).filter((path) => !chunkFiles.has(path))
      const mapped = (url: string) => Object.values(manifest.importMap).includes(url)

      browserTest(
        "hovering the About link fetches the about chunk through the chunk graph, read once, and the click navigates",
        target,
        async (page) => {
          await page.goto("/")
          const about = manifest.routes.about!.js.at(-1)!
          const graph = new URL(manifest.importMap["#hamur-chunk/graph"]!, server.origin).href
          expect(await scripts(page)).not.toContain(about)
          await page.evaluate(
            `document.querySelector('a[href="/about"][data-hamur-prefetch="hover"]').dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))`,
          )
          await page.waitFor(
            () => scripts(page),
            (paths) => paths.includes(about),
            `a request for ${about}`,
          )
          await navigate(page, "/about")
          await page.waitForPage("About", "/about")
          expect(page.requests.filter((url) => url === graph)).toHaveLength(1)
          expect(page.documents).toHaveLength(1)
          expect(await outsideChunks(page)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

      const links = (page: Page) =>
        page.evaluate<string[]>(
          `[...document.querySelectorAll('link[rel="modulepreload"]')].map((link) => link.getAttribute("href"))`,
        )
      const navigate = (page: Page, path: string) =>
        page.evaluate(
          `(() => { const link = document.createElement("a"); link.href = ${JSON.stringify(path)}; document.body.append(link); link.click(); link.remove(); })()`,
        )
      const chunkErrors = (page: Page) =>
        page.evaluate<Array<{ stage?: string }>>(
          `JSON.parse(sessionStorage.getItem("k49") ?? "[]").filter((entry) => entry.stage !== undefined)`,
        )

      browserTest(
        "a client navigation adds a modulepreload link for each chunk of the page chunk's static closure, each once",
        target,
        async (page) => {
          await page.goto("/")
          const dependencies = chunkClosure(manifest, manifest.routes["deps-a"]!.js).slice(0, -1)
          const home = chunkClosure(manifest, manifest.routes.index!.js)
          const unloaded = dependencies.filter((url) => !home.includes(url))
          expect(unloaded.length).toBeGreaterThan(0)
          for (const url of unloaded) expect(await links(page)).not.toContain(url)
          await navigate(page, "/deps-a")
          await page.waitForPage("Deps A", "/deps-a")
          await page.waitForText("heavy 5 abc")
          await page.waitFor(
            () => links(page),
            (hrefs) => dependencies.every((url) => hrefs.includes(url)),
            "a modulepreload link for each static dependency of deps-a",
          )
          const hrefs = await links(page)
          for (const url of dependencies) expect(hrefs.filter((href) => href === url)).toHaveLength(1)
          expect(new Set(hrefs).size).toBe(hrefs.length)
          expect(page.documents).toHaveLength(1)
          expect(await outsideChunks(page)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "a chunk graph read that fails once is read again at the next need, and the client navigates without a reload",
        target,
        async (page) => {
          const graph = manifest.importMap["#hamur-chunk/graph"]!
          const failing = await page.failRequests(graph, 1)
          await page.goto("/")
          expect(page.documents).toHaveLength(1)
          await navigate(page, "/deps-a")
          await page.waitForPage("Deps A", "/deps-a")
          await page.waitForText("heavy 5 abc")
          expect(failing.failed()).toBe(1)
          await navigate(page, "/")
          await page.waitForPage("Home", "/")
          expect(page.documents).toHaveLength(1)
        },
      )

      browserTest(
        "a chunk graph that answers 404 rejects with its message, is read at most twice a document, and a navigation that needs it loads the target's document",
        target,
        async (page) => {
          const graph = manifest.importMap["#hamur-chunk/graph"]!
          let asked = 0
          page.session.on("Fetch.requestPaused", (params) => {
            if (new URL(params.request.url).pathname !== graph)
              return void page.session.send("Fetch.continueRequest", { requestId: params.requestId }).catch(() => {})
            asked++
            void page.session
              .send("Fetch.fulfillRequest", { requestId: params.requestId, responseCode: 404, body: "" })
              .catch(() => {})
          })
          await page.session.send("Fetch.enable", { patterns: [{ urlPattern: `*${graph}*` }] })
          await page.goto("/")
          expect(page.documents).toHaveLength(1)
          expect(
            await page.evaluate<string>(
              `globalThis.__hamur_import("#hamur-chunk/0000ffff").then(() => "loaded", (error) => error.message)`,
            ),
          ).toBe(`[hamur] The chunk graph ${graph} did not load: 404`)
          await navigate(page, "/deps-a")
          await page.waitFor(
            async () => page.documents.length,
            (count) => count === 2,
            "the load of /deps-a after the chunk error",
          )
          await page.waitForPage("Deps A", "/deps-a")
          expect(await page.text()).toContain("heavy 5 abc")
          await Bun.sleep(1000)
          expect(page.documents).toHaveLength(2)
          expect(asked).toBeGreaterThan(0)
          expect(asked).toBeLessThanOrEqual(2 * 2)
        },
      )

      browserTest("a dynamic import() in a page loads through the chunk graph", target, async (page) => {
        await page.goto("/dyn")
        await page.waitFor(
          () => page.evaluate<string | undefined>("document.body.dataset.lazy"),
          (value) => value === "lazy loaded",
          "the lazy module",
        )
        expect(await outsideChunks(page)).toEqual([])
        expect(page.problems()).toEqual([])
      })

      browserTest(
        "a route chunk reached only by import() loads with the import map lacking its key",
        target,
        async (page) => {
          const chunk = manifest.routes["deps-a"]!.js.at(-1)!
          expect(mapped(chunk)).toBe(false)
          expect(Object.keys(manifest.importMap).length).toBeLessThan(chunkFiles.size)
          await page.goto("/")
          expect(await scripts(page)).not.toContain(chunk)
          await navigate(page, "/deps-a")
          await page.waitForPage("Deps A", "/deps-a")
          await page.waitForText("heavy 5 abc")
          expect(await scripts(page)).toContain(chunk)
          expect(page.documents).toHaveLength(1)
          expect(await chunkErrors(page)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("a navigation to a route with its own CSS links it before the swap", target, async (page) => {
        const css = manifest.routes["css-page"]!.css
        expect(css).toHaveLength(1)
        expect(mapped(css[0]!)).toBe(false)
        await page.goto("/")
        expect(
          await page.evaluate<boolean>(
            `[...document.querySelectorAll('link[rel="stylesheet"]')].some((link) => link.getAttribute("href") === ${JSON.stringify(css[0])})`,
          ),
        ).toBe(false)
        await page.evaluate(`(() => {
          window.__swapColor = undefined;
          new MutationObserver((_, observer) => {
            const styled = document.querySelector(".nav-only");
            if (!styled) return;
            window.__swapColor = getComputedStyle(styled).color;
            observer.disconnect();
          }).observe(document.body, { childList: true, subtree: true });
        })()`)
        await navigate(page, "/css-page")
        await page.waitForPage("CSS page", "/css-page")
        expect(await page.evaluate<string>("window.__swapColor")).toBe("rgb(1, 2, 3)")
        expect(
          await page.evaluate<string[]>(
            `[...document.querySelectorAll('link[rel="stylesheet"][data-hamur-css]')].map((link) => link.getAttribute("href"))`,
          ),
        ).toContain(css[0]!)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })
    })
  }
})

browserDescribe("script-free pages (html)", () => {
  let server: Awaited<ReturnType<typeof preview>>
  beforeAll(async () => void (server = await preview("html")), SERVER_TIMEOUT)
  const target = { label: "html-script-free", origin: () => server.origin, output: () => server?.output() ?? "" }

  browserTest("a script-free page loads without a script request and its link is a full load", target, async (page) => {
    await page.gotoScriptFree("/script-free")
    expect(await page.heading()).toBe("Script free")
    expect(page.requests.filter((url) => /\.m?js(?:[?#]|$)/.test(url))).toEqual([])
    expect(await page.evaluate(`document.querySelectorAll("script").length`)).toBe(0)

    await page.click("About")
    await page.waitForPage("About", "/about")
    expect(page.documents).toHaveLength(2)
    expect(page.problems()).toEqual([])
  })

  browserTest("a client navigation to a script-free page is a full load", target, async (page) => {
    await page.goto("/about")
    await page.evaluate(
      `(() => { const link = document.createElement("a"); link.href = "/script-free"; document.body.append(link); link.click(); link.remove(); })()`,
    )
    await page.waitFor(
      () => page.path(),
      (path) => path === "/script-free",
      "/script-free",
    )
    await page.waitForPage("Script free", "/script-free")
    expect(page.documents).toHaveLength(2)
    expect(page.problems()).toEqual([])
  })
})

const goAnchor = (page: Page, href: string) =>
  page.evaluate(
    `(() => { const link = document.createElement("a"); link.href = ${JSON.stringify(href)}; document.body.append(link); link.click(); link.remove(); })()`,
  )

const focused = (page: Page) =>
  page.evaluate<{ tag: string; id: string; text: string; tabindex: string | null } | null>(`(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    return { tag: element.tagName, id: element.id, text: (element.textContent ?? "").trim(), tabindex: element.getAttribute("tabindex") };
  })()`)

const region = (page: Page, id: string) =>
  page.evaluate<{ live: string | null; atomic: string | null; text: string } | null>(`(() => {
    const element = document.getElementById(${JSON.stringify(id)});
    return element ? { live: element.getAttribute("aria-live"), atomic: element.getAttribute("aria-atomic"), text: element.textContent ?? "" } : null;
  })()`)

async function type(page: Page, text: string): Promise<void> {
  for (const character of text) {
    await page.session.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: character,
      text: character,
      unmodifiedText: character,
    })
    await page.session.send("Input.dispatchKeyEvent", { type: "keyUp", key: character })
  }
}

browserDescribe("K65 · route announcer, announcer and navigation focus", () => {
  eachPreview((library, target) => {
    browserTest(
      `K65 (1) · ${library} · /k65-nav → /about · #__hamur_announcer is polite and atomic and holds the new title within 500 ms`,
      target,
      async (page) => {
        await page.goto("/k65-nav")
        await Bun.sleep(300)
        await page.click("K65 go about")
        await page.waitForPage("About", "/about")
        const title = await page.title()
        const found = await page.waitFor(
          () => region(page, "__hamur_announcer"),
          (value) => value !== null && value.text !== "",
          `${library} /about: text in #__hamur_announcer`,
          500,
        )
        expect(found!.live, `${library} /about: aria-live of #__hamur_announcer`).toBe("polite")
        expect(found!.atomic, `${library} /about: aria-atomic of #__hamur_announcer`).toBe("true")
        expect(
          title.startsWith("About"),
          `${library} /about: document.title (read: ${JSON.stringify(title)}) starts with About`,
        ).toBe(true)
        expect(found!.text, `${library} /about: text of #__hamur_announcer, the document title`).toBe(title)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K65 (2) · ${library} · /k65-nav → /about · the h1 has the focus with tabindex -1, the window did not scroll, and a blur removes the tabindex`,
      target,
      async (page) => {
        await page.goto("/k65-nav")
        await Bun.sleep(300)
        await page.click("K65 go about")
        await page.waitForPage("About", "/about")
        await Bun.sleep(300)
        const active = await focused(page)
        expect(active, `${library} /about: document.activeElement`).toEqual({
          tag: "H1",
          id: "about",
          text: "About",
          tabindex: "-1",
        })
        expect(await page.scrollY(), `${library} /about: scrollY after the focus`).toBe(0)
        await page.evaluate("document.activeElement.blur()")
        expect(
          await page.evaluate<boolean>(`document.querySelector("#${page.rootId} h1").hasAttribute("tabindex")`),
          `${library} /about: the h1 has a tabindex after blur`,
        ).toBe(false)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K65 (3) · ${library} · /about → /k65-nav#k65-target · the target takes the focus with tabindex -1`,
      target,
      async (page) => {
        await page.goto("/k65-nav")
        await Bun.sleep(300)
        await page.click("K65 go about")
        await page.waitForPage("About", "/about")
        await Bun.sleep(300)
        await goAnchor(page, "/k65-nav#k65-target")
        await page.waitForPage("K65 nav", "/k65-nav")
        await Bun.sleep(300)
        const active = await focused(page)
        expect(active, `${library} /k65-nav#k65-target: document.activeElement`).toEqual({
          tag: "P",
          id: "k65-target",
          text: "K65 target text",
          tabindex: "-1",
        })
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K65 (4) · ${library} · /k65-announce · the button fills #__hamur_announcer_assertive and leaves #__hamur_announcer_polite empty`,
      target,
      async (page) => {
        await page.goto("/k65-announce")
        await Bun.sleep(300)
        await page.click("K65 save")
        const assertive = await page.waitFor(
          () => region(page, "__hamur_announcer_assertive"),
          (value) => value !== null && value.text !== "",
          `${library} /k65-announce: text in #__hamur_announcer_assertive`,
        )
        expect(assertive!.live, `${library} /k65-announce: aria-live of #__hamur_announcer_assertive`).toBe("assertive")
        expect(assertive!.text, `${library} /k65-announce: text of #__hamur_announcer_assertive`).toBe("Saved")
        const polite = await region(page, "__hamur_announcer_polite")
        expect(polite?.live, `${library} /k65-announce: aria-live of #__hamur_announcer_polite`).toBe("polite")
        expect(polite?.text, `${library} /k65-announce: text of #__hamur_announcer_polite`).toBe("")
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K65 (5) · ${library} · /k65-search · typing abc ends at ?q=abc with the focus and the value still in #k65-q`,
      target,
      async (page) => {
        await page.goto("/k65-search")
        await Bun.sleep(300)
        await page.evaluate(`document.getElementById("k65-q").focus()`)
        await type(page, "abc")
        await page.waitFor(
          () => page.evaluate<string>("location.search"),
          (value) => value === "?q=abc",
          `${library} /k65-search: location.search ?q=abc`,
        )
        await Bun.sleep(500)
        expect(await page.evaluate<string>("location.search"), `${library} /k65-search: location.search`).toBe("?q=abc")
        expect(
          await page.evaluate<string>("document.activeElement?.id ?? ''"),
          `${library} /k65-search: id of document.activeElement`,
        ).toBe("k65-q")
        expect(
          await page.evaluate<string>(`document.getElementById("k65-q")?.value ?? null`),
          `${library} /k65-search: value of #k65-q`,
        ).toBe("abc")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})

const bar = (page: Page) =>
  page.evaluate<{ opacity: string; width: string } | null>(`(() => {
    const element = document.querySelector("[data-hamur-loading-indicator]");
    return element ? { opacity: element.style.opacity, width: element.style.width } : null;
  })()`)

const pendingLine = (page: Page) =>
  page.evaluate<string | null>(`document.getElementById("k66-pending")?.textContent ?? null`)

browserDescribe("K66 · loading indicator, pending state and the pending link", () => {
  eachPreview((library, target) => {
    browserTest(
      `K66 (1–3) · ${library} · /k66-nav → /slow · the clicked anchor has router-link-pending and aria-busy at 400 ms; #k66-pending reads false at 500 ms and true at 1200 ms; the bar shows with a width; once the page shows nothing stays marked, #k66-pending reads false and the bar is hidden`,
      target,
      async (page) => {
        await page.goto("/k66-nav")
        await Bun.sleep(300)
        await page.click("K66 go slow")
        const clicked = Date.now()
        await Bun.sleep(400)
        const anchor = await page.evaluate<{ pending: boolean; busy: string | null } | null>(`(() => {
        const element = document.querySelector('a[href="/slow"]');
        return element ? { pending: element.classList.contains("router-link-pending"), busy: element.getAttribute("aria-busy") } : null;
      })()`)
        expect(
          anchor,
          `${library} /k66-nav at 400 ms: the anchor to /slow (class router-link-pending, aria-busy true)`,
        ).toEqual({ pending: true, busy: "true" })
        await Bun.sleep(500 - (Date.now() - clicked))
        expect(await pendingLine(page), `${library} /slow at 500 ms: #k66-pending`).toBe("false")
        const shown = await page.waitFor(
          () => bar(page),
          (value) => value?.opacity === "1" && Number.parseFloat(value.width) > 0,
          `${library} /slow: the bar shown with a width while the 2 s load runs`,
          1000,
        )
        expect(shown, `${library} /slow: [data-hamur-loading-indicator] exists`).not.toBeNull()
        await Bun.sleep(1200 - (Date.now() - clicked))
        expect(
          await page.evaluate<boolean>(`document.getElementById("pending") !== null`),
          `${library} /slow at 1200 ms: #pending is in the document`,
        ).toBe(true)
        expect(await pendingLine(page), `${library} /slow at 1200 ms: #k66-pending`).toBe("true")
        await page.waitForLines(["K61 slow"], ["K66 nav", "K61 pending"], 4000)
        const [after, marked, hidden] = await Promise.all([
          page.waitFor(
            () => pendingLine(page),
            (value) => value === "false",
            `${library} /slow: #k66-pending false after the page`,
            1000,
          ),
          page.waitFor(
            () => page.evaluate<number>(`document.querySelectorAll("[aria-busy], .router-link-pending").length`),
            (count) => count === 0,
            `${library} /slow: no element with aria-busy or router-link-pending`,
            1000,
          ),
          page.waitFor(
            () => bar(page),
            (value) => value?.opacity === "0" && value.width === "0%",
            `${library} /slow: opacity 0 and width 0% of the bar`,
            2000,
          ),
        ])
        expect(after, `${library} /slow once #slow shows: #k66-pending`).toBe("false")
        expect(marked, `${library} /slow once #slow shows: elements with aria-busy or router-link-pending`).toBe(0)
        expect(hidden, `${library} /slow within 900 ms of the page: the bar`).toEqual({ opacity: "0", width: "0%" })
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K66 (4) · ${library} · /k66-nav → /k66-brief · the 1.1 s page shows no sooner than 1500 ms after the click`,
      target,
      async (page) => {
        await page.goto("/k66-nav")
        await Bun.sleep(300)
        await page.click("K66 go brief")
        const clicked = Date.now()
        await page.waitFor(
          () => page.evaluate<boolean>(`document.getElementById("k66-brief") !== null`),
          Boolean,
          `${library} /k66-brief: h1#k66-brief`,
          15_000,
        )
        const shownAt = Date.now() - clicked
        // real clock: pendingMs plus pendingMinMs is the behaviour under test; a lower bound cannot fail on a slow runner
        expect(
          shownAt,
          `${library} /k66-brief: ms from the click to h1#k66-brief (pendingMs 1000 plus pendingMinMs 500)`,
        ).toBeGreaterThanOrEqual(1500)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      `K66 (5) · ${library} · /k66-nav → /about · the bar never gets a width above 0`,
      target,
      async (page) => {
        await page.goto("/k66-nav")
        await Bun.sleep(300)
        await page.evaluate(
          `(() => { window.__k66Widest = 0; setInterval(() => { window.__k66Widest = Math.max(window.__k66Widest, Number.parseFloat(document.querySelector("[data-hamur-loading-indicator]")?.style.width) || 0); }, 10); })()`,
        )
        await page.click("K66 go about")
        await page.waitForPage("About", "/about")
        await Bun.sleep(1000)
        expect(
          await page.evaluate<number>("window.__k66Widest"),
          `${library} /about: widest width of the bar in %, sampled every 10 ms`,
        ).toBe(0)
        expect(page.problems()).toEqual([])
      },
    )
  })
})

const unheldFiles: Record<string, string> = {
  "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react", app: { navigation: { pendingMs: 300, pendingMinMs: 3000 } } }))
`,
  "app/pages/unheld.jsx": `import { Link } from "@hamur/adapter-react"

export default function Unheld() {
  return (
    <main>
      <h1>Unheld</h1>
      <Link to="/late" prefetch={false}>
        Go late
      </Link>
    </main>
  )
}
`,
  "app/pages/late.jsx": `export default function Late() {
  return (
    <main>
      <h1>Late</h1>
    </main>
  )
}
`,
  "app/pages/late.load.ts": `export const load = async () => {
  await new Promise((resolve) => setTimeout(resolve, 600))
  if (typeof window !== "undefined") (window as { __lateLoaded?: number }).__lateLoaded = performance.now()
  return {}
}
`,
  "app/plugins/rendered.client.ts": `import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hook("page:rendered", (route) => {
    if (route.path === "/late") (window as { __lateRendered?: number }).__lateRendered = performance.now()
  })
})
`,
}

browserDescribe("a pending navigation that nothing shows commits when its load ends", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("basic-react", "unheld", async (root) => {
      for (const [path, text] of Object.entries(unheldFiles)) await Bun.write(join(root, path), text)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "unheld-react", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest(
    "basic-react · /unheld → /late · with no pending component and no read of pending, page:rendered follows the 600 ms load by less than 1500 ms though pendingMinMs is 3000",
    target,
    async (page) => {
      await page.goto("/unheld")
      await page.waitForPage("Unheld", "/unheld")
      await page.click("Go late")
      await page.waitForPage("Late", "/late", 10_000)
      const gap = await page.waitFor(
        () =>
          page.evaluate<number | null>(
            `window.__lateLoaded !== undefined && window.__lateRendered !== undefined ? window.__lateRendered - window.__lateLoaded : null`,
          ),
        (value) => value !== null,
        "window.__lateLoaded and window.__lateRendered",
      )
      expect(gap, "ms from the end of the /late load to page:rendered (the hold would make it 2700)").toBeLessThan(1500)
      expect(page.problems()).toEqual([])
    },
  )
})

browserDescribe("a page whose path starts with //", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("basic-react", "double-slash", async (root) => {
      await Bun.write(
        join(root, "app/pages/[...slug].jsx"),
        `export default function Slug() {
  return <a href="?a=1">Add a query</a>
}
`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "double-slash", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest("a click on a relative link stays on the origin", target, async (page) => {
    await page.goto(`${page.origin}//evil.test/x`)
    await page.click("Add a query")
    await page.waitFor(
      () => page.evaluate<string>("location.href"),
      (href) => href.endsWith("?a=1"),
      "the query in the address bar",
    )
    expect(await page.evaluate<string>("location.href")).toBe(`${page.origin}//evil.test/x?a=1`)
    expect(page.documents).toEqual([`${page.origin}//evil.test/x`])
    expect(page.problems()).toEqual([])
  })
})

browserDescribe("links and forms the navigator takes", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("basic-react", "taken-links", async (root) => {
      await Bun.write(
        join(root, "app/pages/links.jsx"),
        `import { useEffect, useRef } from "react"
import { Form, Link } from "@hamur/adapter-react"

export default function Links() {
  const host = useRef(null)
  useEffect(() => {
    if (host.current.shadowRoot) return
    host.current.attachShadow({ mode: "open" }).innerHTML = '<a href="/about"><b>Shadow</b></a>'
  }, [])
  return (
    <main>
      <h1>Links</h1>
      <div id="host" ref={host} />
      <svg width="80" height="20">
        <a href="/about">
          <text y="15">Vector</text>
        </a>
      </svg>
      <map name="places">
        <area href="/about" alt="Place" shape="rect" coords="0,0,9,9" />
      </map>
      <Link to="#part" replace>
        To the part
      </Link>
      <div style={{ height: 3000 }} />
      <p id="part">Part</p>
      <Form action="/links" scroll={false}>
        <input name="q" defaultValue="lamp" />
        <button>Search here</button>
      </Form>
      <div style={{ height: 3000 }} />
    </main>
  )
}
`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "taken-links", origin: () => server!.origin, output: () => server?.output() ?? "" }

  for (const [name, element] of [
    ["in an open shadow root", `document.getElementById("host").shadowRoot.querySelector("b")`],
    ["on an SVG link", `document.querySelector("svg text")`],
    ["on an <area>", `document.querySelector("area")`],
  ] as const)
    browserTest(`a click ${name} makes no document request`, target, async (page) => {
      await page.goto("/links")
      await page.evaluate(
        `void ${element}.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true }))`,
      )
      await page.waitForPage("About", "/about")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

  browserTest("a #hash link with replace adds no history entry", target, async (page) => {
    await page.goto("/links")
    const length = await page.evaluate<number>("history.length")
    await page.click("To the part")
    await page.waitFor(
      () => page.evaluate<string>("location.hash"),
      (hash) => hash === "#part",
      "the hash in the address bar",
    )
    expect(await page.evaluate<number>("history.length")).toBe(length)
    expect(await page.scrollY()).toBeGreaterThan(1000)
    expect(page.documents).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("a search form with scroll={false} keeps the scroll position", target, async (page) => {
    await page.goto("/links")
    await page.evaluate("scrollTo(0, 2800)")
    await page.click("Search here")
    await page.waitFor(
      () => page.evaluate<string>("location.search"),
      (search) => search === "?q=lamp",
      "the query in the address bar",
    )
    await page.settle()
    expect(await page.scrollY()).toBeGreaterThan(1000)
    expect(page.documents).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })
})

const urlReadsFiles: Record<string, string> = {
  "server/pages/url-reads.ts": `import { defineHandler } from "hamur/server"

export const urlReadsTree = defineHandler({
  method: "GET",
  handler: (input: { lang: string }) => ({ tree: input.lang }),
})

export const urlReadsPage = defineHandler({
  method: "GET",
  handler: (input: { slug: string }) => ({ slug: input.slug }),
})
`,
  "app/layouts/url-reads.load.ts": `import type { Load } from "hamur/app"
import { urlReadsTree } from "#server"

export const load = (({ params }) => urlReadsTree({ lang: String(params.lang) })) satisfies Load
`,
  "app/layouts/url-reads.tsx": `import { useData } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function UrlReadsLayout({ children }: { children?: ReactNode }) {
  const layout = useData<{ tree: string }>()
  return (
    <div>
      <p>{\`Tree: \${layout?.tree ?? "none"}\`}</p>
      {children}
    </div>
  )
}
`,
  "app/pages/url-reads/[lang]/[slug].load.ts": `import type { Load } from "hamur/app"
import { urlReadsPage } from "#server"

export const load = (({ params }) => urlReadsPage({ slug: String(params.slug) })) satisfies Load
`,
  "app/pages/url-reads/[lang]/[slug].tsx": `import { Link, useData } from "@hamur/adapter-react"

export const meta = { layout: "url-reads" }

export default function UrlReadsPage() {
  const page = useData<{ slug: string }>()
  return (
    <main>
      <h1>{\`Doc \${page?.slug ?? "none"}\`}</h1>
      <Link to="/url-reads/en/a">Doc a</Link> <Link to="/url-reads/en/b">Doc b</Link>
    </main>
  )
}
`,
}

browserDescribe("a layout load runs again only when the URL parts it read change", () => {
  let server: Awaited<ReturnType<typeof previewChanged>>
  beforeAll(async () => {
    server = await previewChanged("react", "url-reads", async (root) => {
      for (const [path, text] of Object.entries(urlReadsFiles)) await Bun.write(join(root, path), text)
      const door = join(root, "server/index.ts")
      await Bun.write(
        door,
        `export { urlReadsPage, urlReadsTree } from "./pages/url-reads.ts"\n${await Bun.file(door).text()}`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "url-reads-react", origin: () => server.origin, output: () => server?.output() ?? "" }
  const calls = (page: Page, name: string) =>
    page.requests.filter((url) => new URL(url).pathname === `/_hamur/fn/${doorId(name)}`).length

  browserTest(
    "a click between two pages under a layout that reads lang calls only the page's handler",
    target,
    async (page) => {
      await page.goto("/url-reads/en/a")
      await page.waitForText("Tree: en")
      await page.click("Doc b")
      await page.waitForPage("Doc b", "/url-reads/en/b")
      await page.click("Doc a")
      await page.waitForPage("Doc a", "/url-reads/en/a")
      await page.waitForText("Tree: en")
      expect(calls(page, "urlReadsTree")).toBe(0)
      expect(calls(page, "urlReadsPage")).toBeGreaterThanOrEqual(2)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )
})

const restorePage = (name: string, other: string) => `import { Link, useData } from "@hamur/adapter-react";
export default function Restore() {
  return (<main><h1>{"Restore " + useData<{ name: string }>().name}</h1><Link to="/restore-${other}">to restore ${other}</Link></main>);
}
`

browserDescribe("back and forward show what the entry showed", () => {
  let server: Awaited<ReturnType<typeof previewChanged>>
  beforeAll(async () => {
    server = await previewChanged("react", "restore", async (root) => {
      for (const [name, other] of [
        ["a", "b"],
        ["b", "a"],
      ] as const) {
        await Bun.write(join(root, `app/pages/restore-${name}.tsx`), restorePage(name, other))
        await Bun.write(
          join(root, `app/pages/restore-${name}.load.ts`),
          `export const load = () => ({ name: "${name}" });\n`,
        )
      }
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "restore-react", origin: () => server.origin, output: () => server?.output() ?? "" }

  browserTest("back and forward between two pages with a load send no request", target, async (page) => {
    await page.goto("/restore-a")
    await page.waitForPage("Restore a", "/restore-a")
    await page.click("to restore b")
    await page.waitForPage("Restore b", "/restore-b")
    const before = page.requests.length
    await page.back()
    await page.waitForPage("Restore a", "/restore-a")
    await page.forward()
    await page.waitForPage("Restore b", "/restore-b")
    expect(page.requests.slice(before)).toEqual([])
    expect(page.documents).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })
})

const closureFiles: Record<string, string> = {
  "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react", app: { link: { prefetch: false } } }))\n`,
  "app/components/Count.jsx": `import { useState } from "react"

export default function Count({ label }) {
  const [count, setCount] = useState(0)
  return <button onClick={() => setCount(count + 1)}>{\`\${label} \${count}\`}</button>
}
`,
  "app/pages/index.jsx": `import { Link } from "@hamur/adapter-react"
import Count from "../components/Count.jsx"

export default function Home() {
  return (
    <main>
      <h1>Home</h1>
      <Count label="count" />
      <p>
        <Link to="/about">About</Link>
      </p>
    </main>
  )
}
`,
  "app/components/Late.jsx": `import Count from "./Count.jsx"

export default function Late() {
  return <Count label="late" />
}
`,
  "app/pages/lazy.jsx": `import { lazy, Suspense } from "react"

const Late = lazy(() => import("../components/Late.jsx"))

export default function Lazy() {
  return (
    <main>
      <h1>Lazy</h1>
      <Suspense fallback={<p>loading</p>}>
        <Late />
      </Suspense>
    </main>
  )
}
`,
}

browserDescribe("a document preloads what its start runs, and the chunk graph loads at its first need", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("basic-react", "preload-closure", async (root) => {
      for (const [path, text] of Object.entries(closureFiles)) await Bun.write(join(root, path), text)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "preload-closure-react", origin: () => server!.origin, output: () => server?.output() ?? "" }
  const graphReads = (page: Page) => page.requests.filter((url) => url === chunkGraphURL(server!))

  browserTest(
    "basic-react · / hydrates without the chunk graph, and a click to a route outside its closure reads it once and renders",
    target,
    async (page) => {
      await page.goto("/")
      const linked = await page.evaluate<string[]>(
        `[...document.querySelectorAll("link[href], script[src]")].map((node) => node.getAttribute("href") ?? node.getAttribute("src"))`,
      )
      expect(linked.length).toBeGreaterThan(1)
      expect(linked).not.toContain(new URL(chunkGraphURL(server!)).pathname)
      await page.click("count 0")
      await page.waitForText("count 1")
      expect(graphReads(page)).toEqual([])
      await page.click("About")
      await page.waitForPage("About", "/about")
      expect(graphReads(page)).toHaveLength(1)
      await page.click("Home")
      await page.waitForPage("Home", "/")
      expect(graphReads(page)).toHaveLength(1)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("basic-react · /lazy hydrates its lazy component once the graph is read", target, async (page) => {
    await page.goto("/lazy")
    await page.click("late 0")
    await page.waitForText("late 1")
    expect(graphReads(page)).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })
})
