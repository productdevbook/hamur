import { afterAll, beforeAll, expect } from "bun:test"
import { readdir, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, type FakeApp } from "../utils/app.ts"
import { ASSETS_FRONT } from "../utils/workerd.ts"
import { browserDescribe, browserTest, SERVER_TIMEOUT, type Page } from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

const place = `const place = async () => (typeof document === "undefined" ? "build" : "browser");`
const page = (name: string, input = "") =>
  `import { read, searchParam, useData } from "@hamur/adapter-react";\n${place}\nexport const reads = { from: read(place${input}) };\nexport default function Page() { return <h1>{"${name} " + useData(reads).from}</h1>; }`

const files = {
  "app/layouts/default.tsx": `import { useAsyncData, useRouter } from "@hamur/adapter-react";
export default function Layout({ children }) {
  const { data, refresh } = useAsyncData("user", async () => (typeof document === "undefined" ? "nobody" : "Ada"));
  const router = useRouter();
  return <><p id="user">{data}</p><button onClick={() => refresh()}>Sign in</button><button onClick={() => router.refresh()}>Refresh</button>
    {["/plain", "/open", "/open?x=1", "/gone", "/live", "/admin", "/welcome", "/guide-a", "/torn-a", "/lang?lang=de"].map((to) => <a key={to} href={to}>{"to " + to}</a>)}{children}</>;
}`,
  "app/pages/live.tsx": `import { ServerIsland, useAsyncData } from "@hamur/adapter-react";
export default function Live() {
  const { data } = useAsyncData("live", async () => (typeof document === "undefined" ? "build" : "browser"));
  return <><h1>{"live " + data}</h1><ServerIsland name="Now" fallback="waiting" /></>;
}`,
  "app/layouts/member.tsx": `import { read, useAsyncData, useData, useState } from "@hamur/adapter-react";
${place}
export const reads = { from: read(place) };
const from = () => (typeof document === "undefined" ? "build" : "browser");
export default function Member({ children }) {
  const { data } = useAsyncData("member", async () => from());
  const [state] = useState("member", from);
  return <><p id="member">{[useData(reads).from, data, state].join(" ")}</p><a href="/dashboard">to /dashboard</a>{children}</>;
}`,
  "app/pages/lang.tsx": `import { useData } from "@hamur/adapter-react";
export default function Lang() { const data = useData<{ lang: string; from: string }>(); return <h1>{"lang " + data.lang + " " + data.from}</h1>; }`,
  "app/pages/lang.load.ts": `export const searchKeys = ["lang"];
export const load = ({ query }) => ({ lang: query.lang ?? "none", from: typeof document === "undefined" ? "build" : "browser" });
export const entries = () => [{ lang: "en" }, { lang: "de" }];`,
  ...Object.fromEntries(
    ["welcome", "dashboard"].map((name) => [
      `app/pages/${name}.tsx`,
      `export const meta = { layout: "member" };\nexport default function Page() { return <h1>${name}</h1>; }`,
    ]),
  ),
  "app/layouts/account.tsx": `import { read, useAsyncData, useData } from "@hamur/adapter-react";
import { me } from "#server";
export const reads = { me: read(me) };
export default function Account({ children }) {
  const { data } = useAsyncData("me", () => me());
  return <><p id="account">{[useData(reads).me.user, data?.user].join(" ")}</p>
    {["/start", "/plans", "/inbox"].map((to) => <a key={to} href={to}>{"to " + to}</a>)}{children}</>;
}`,
  ...Object.fromEntries(
    ["start", "plans", "inbox"].map((name) => [
      `app/pages/${name}.tsx`,
      `export const meta = { layout: "account" };\nexport default function Page() { return <h1>${name}</h1>; }`,
    ]),
  ),
  "app/layouts/guide.tsx": `import { useMemo } from "react";
import { read, useData } from "@hamur/adapter-react";
import { tree } from "#server";
export const reads = { guide: read(tree) };
export default function Guide({ children }) {
  const { guide } = useData(reads);
  const items = useMemo(() => {
    globalThis.guideRuns = (globalThis.guideRuns ?? 0) + 1;
    return guide.items.length;
  }, [guide]);
  return <><p id="items">{items}</p><a href="/guide-a">to /guide-a</a><a href="/guide-b">to /guide-b</a>{children}</>;
}`,
  "app/layouts/torn.tsx": `import { read, useData } from "@hamur/adapter-react";
import { torn } from "#server";
${place}
export const reads = { torn: read(torn), from: read(place) };
export default function Torn({ children }) {
  const { torn, from } = useData(reads);
  return <><p id="torn">{torn.items.length + " " + from}</p><a href="/plain">to /plain</a>{children}</>;
}`,
  ...Object.fromEntries(
    ["torn-a", "torn-b"].map((name) => [
      `app/pages/${name}.tsx`,
      `export const meta = { layout: "torn" };\nexport default function Page() { return <h1>${name}</h1>; }`,
    ]),
  ),
  ...Object.fromEntries(
    ["guide-a", "guide-b"].map((name) => [
      `app/pages/${name}.tsx`,
      `export const meta = { layout: "guide" };\nexport default function Page() { return <h1>${name}</h1>; }`,
    ]),
  ),
  "server/tree.ts": `import { defineHandler } from "hamur/server";
export const tree = defineHandler({ method: "GET", handler: () => ({ items: Array.from({ length: 300 }, (_, at) => "item " + at) }) });
export const torn = defineHandler({ method: "GET", handler: () => ({ items: Array.from({ length: 300 }, (_, at) => "torn " + at) }) });`,
  "server/index.ts": `export { me, signIn } from "./session.ts";\nexport { torn, tree } from "./tree.ts";`,
  "server/session.ts": `import { defineHandler, useSession } from "hamur/server";
const session = (event) => useSession<{ user?: string }>(event, { password: "${"p".repeat(32)}", cookie: { secure: false } });
export const me = defineHandler({
  method: "GET",
  handler: async (_, { event }) => ({ user: (await session(event)).data.user ?? "nobody" }),
});
export const signIn = defineHandler({
  route: "/sign-in",
  method: "POST",
  async handler(_, { event }) {
    await (await session(event)).update({ user: "Ada" });
    return { ok: true };
  },
});`,
  "app/server-islands/Now.tsx": `export default function Now() { return <i id="now">island</i>; }`,
  ...Object.fromEntries(
    ["plain", "open", "gone", "admin"].map((name) => [
      `app/pages/${name}.tsx`,
      page(name, name === "open" ? ', { x: searchParam("x") }' : ""),
    ]),
  ),
}

const config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react", preset: "cloudflare", islands: true, routeRules: {
  "/open": { prerender: true }, "/gone": { prerender: true }, "/live": { prerender: true }, "/welcome": { prerender: true },
  "/start": { prerender: true }, "/plans": { prerender: true },
  "/admin": { prerender: true, basicAuth: { username: "a", password: "pw" } },
}, hooks: { "prerender:routes": (routes) => { for (const path of ["/guide-a", "/guide-b", "/torn-a", "/torn-b"]) routes.add(path); } } }));`

browserDescribe("payload files on the cloudflare preset", () => {
  let app: FakeApp
  let server: Bun.Server<undefined>
  beforeAll(async () => {
    app = await createApp(files, config)
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    const output = join(app.root, ".output")
    await rm(join(output, "public/gone/_payload.json"))
    const parts = join(output, "public/_hamur/payload")
    for (const name of await readdir(parts))
      if ((await Bun.file(join(parts, name)).text()).includes("torn 299")) await rm(join(parts, name))
    const worker = (await import(join(output, "server/index.mjs"))).default
    await app.write(".output/front.mjs", ASSETS_FRONT)
    const front = (await import(join(output, "front.mjs"))).default
    const { assets } = await Bun.file(join(output, "wrangler.json")).json()
    const ASSETS = {
      async fetch(request: Request) {
        const { pathname } = new URL(request.url)
        for (const name of [pathname, `${pathname}/index.html`]) {
          const file = Bun.file(join(output, "public", decodeURIComponent(name)))
          if (await file.exists()) return new Response(file)
        }
        return new Response(null, { status: 404 })
      },
    }
    const context = { waitUntil: () => {}, passThroughOnException: () => {} }
    server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: (request) =>
        front.fetch(request, {
          FIRST: assets.run_worker_first,
          ASSETS,
          WORKER: { fetch: (inner: Request) => worker.fetch(inner, { ASSETS }, context) },
        }),
    })
  }, SERVER_TIMEOUT)
  afterAll(async () => {
    await server?.stop(true)
    await app?.cleanup()
  })
  const target = { label: "payload-files", origin: () => server.url.origin }

  const text = (page: Page, selector: string, value: string) =>
    page.waitFor(
      () => page.evaluate<string | undefined>(`document.querySelector(${JSON.stringify(selector)})?.textContent`),
      (found) => found === value,
      `${selector} ${value}`,
    )
  /** What the click fetched, scripts, styles and the payload list left out. */
  async function visit(page: Page, label: string, shown: string): Promise<string[]> {
    const before = page.requests.length
    await page.click(label)
    await text(page, "h1", shown)
    return page.requests
      .slice(before)
      .map((url) => new URL(url))
      .filter(({ pathname }) => !/\.(?:js|css|map)$/.test(pathname) && pathname !== "/_payloads.json")
      .map(({ pathname, search }) => `${pathname}${search.replace(/^\?_b=[0-9a-f]{16}$/, "?_b")}`)
  }

  browserTest(
    "a page under prerender: true is one request for its payload file and runs no read",
    target,
    async (page) => {
      await page.goto("/plain")
      expect(await visit(page, "to /open", "open build")).toEqual(["/open/_payload.json?_b"])
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest("refresh() and a URL with a query no file was written for run the reads", target, async (page) => {
    await page.goto("/plain")
    await visit(page, "to /open", "open build")
    expect(await visit(page, "Refresh", "open browser")).toEqual([])
    await visit(page, "to /plain", "plain browser")
    expect(await visit(page, "to /open?x=1", "open browser")).toEqual([])
  })

  browserTest(
    "what a layout took from a payload file is read in the browser on the next page that has none",
    target,
    async (page) => {
      await page.goto("/plain")
      expect(await visit(page, "to /welcome", "welcome")).toEqual(["/welcome/_payload.json?_b"])
      await text(page, "#member", "build build browser")
      expect(await visit(page, "to /dashboard", "dashboard")).toEqual([])
      await text(page, "#member", "browser browser browser")
    },
  )

  browserTest(
    "after a landing on a prerendered page, the layout shows the user of the session on the next page that is not prerendered",
    target,
    async (page) => {
      await page.goto("/plain")
      expect(await page.evaluate<number>(`fetch("/sign-in", { method: "POST" }).then((answer) => answer.status)`)).toBe(
        200,
      )
      await page.goto("/start")
      await text(page, "#account", "nobody nobody")
      await visit(page, "to /inbox", "inbox")
      await text(page, "#account", "Ada Ada")
      await page.goto("/start")
      expect(await visit(page, "to /plans", "plans")).toEqual(["/plans/_payload.json?_b"])
      await text(page, "#account", "nobody nobody")
      await visit(page, "to /inbox", "inbox")
      await text(page, "#account", "Ada Ada")
      expect(page.documents).toHaveLength(3)
    },
  )

  browserTest(
    "a page added by prerender:routes navigates with no handler call, and the next page with the same layout part fetches its file only",
    target,
    async (page) => {
      await page.goto("/plain")
      await page.waitFor(
        async () => page.requests.some((url) => new URL(url).pathname === "/_payloads.json"),
        (asked) => asked,
        "the payload list",
      )
      const shown = async (label: string, h1: string) =>
        (await visit(page, label, h1)).map((path) =>
          path.replace(/^\/_hamur\/payload\/[0-9a-f]{16}\.json$/, "/_hamur/payload/<hash>.json"),
        )
      expect(await shown("to /guide-a", "guide-a")).toEqual([
        "/guide-a/_payload.json?_b",
        "/_hamur/payload/<hash>.json",
      ])
      await text(page, "#items", "300")
      expect(await shown("to /guide-b", "guide-b")).toEqual(["/guide-b/_payload.json?_b"])
      await text(page, "#items", "300")
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest(
    "a memoized layout over a shared part runs once across two clicks between pages that share it",
    target,
    async (page) => {
      await page.goto("/plain")
      await visit(page, "to /guide-a", "guide-a")
      await visit(page, "to /guide-b", "guide-b")
      await visit(page, "to /guide-a", "guide-a")
      await text(page, "#items", "300")
      expect(await page.evaluate<number>("globalThis.guideRuns")).toBe(1)
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest(
    "a direct load of a page that shares a part shows the layout from one request for the part, and a click to a sibling asks for none",
    target,
    async (page) => {
      await page.goto("/guide-a")
      await text(page, "#items", "300")
      const parts = () => page.requests.filter((url) => new URL(url).pathname.startsWith("/_hamur/payload/"))
      expect(parts()).toHaveLength(1)
      expect(
        await page.evaluate<boolean>(
          `(() => { const text = document.getElementById("__hamur_payload").textContent; return text.includes('"parts"') && !text.includes("item 299"); })()`,
        ),
      ).toBe(true)
      expect(await visit(page, "to /guide-b", "guide-b")).toEqual(["/guide-b/_payload.json?_b"])
      await text(page, "#items", "300")
      expect(parts()).toHaveLength(1)
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest(
    "a page whose load reads ?lang and whose entries list lang navigates with one request, the file of that query, and no load",
    target,
    async (page) => {
      await page.goto("/plain")
      await page.waitFor(
        async () => page.requests.some((url) => new URL(url).pathname === "/_payloads.json"),
        (asked) => asked,
        "the payload list",
      )
      expect(await visit(page, "to /lang?lang=de", "lang de build")).toEqual([
        "/lang/_search/lang~3Dde/_payload.json?_b",
      ])
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest(
    "where a part is missing, a click and a direct load ask its handler for that read alone, without another document",
    target,
    async (page) => {
      await page.goto("/plain")
      await page.waitFor(
        async () => page.requests.some((url) => new URL(url).pathname === "/_payloads.json"),
        (asked) => asked,
        "the payload list",
      )
      await visit(page, "to /torn-a", "torn-a")
      await text(page, "#torn", "300 build")
      expect(page.documents).toHaveLength(1)
      await page.goto("/torn-b")
      await page.waitFor(
        async () => page.console.filter((entry) => entry.text.includes("its read runs in the browser")).length,
        (warned) => warned === 1,
        "the warning about the part",
      )
      await text(page, "#torn", "300 build")
      await visit(page, "to /plain", "plain browser")
      expect(page.documents).toHaveLength(2)
    },
  )

  browserTest("a missing payload file runs the reads without a document load", target, async (page) => {
    await page.goto("/plain")
    expect(await visit(page, "to /gone", "gone browser")).toEqual(["/gone/_payload.json?_b"])
    expect(page.documents).toHaveLength(1)
  })

  browserTest(
    "a page without the rule and a page under basicAuth run their reads and ask for no file",
    target,
    async (page) => {
      await page.goto("/open")
      expect(await visit(page, "to /plain", "plain browser")).toEqual([])
      expect(await visit(page, "to /admin", "admin browser")).toEqual([])
    },
  )

  browserTest(
    "the page's async data comes from the file, the layout's entry on screen stays, a server island loads",
    target,
    async (page) => {
      await page.goto("/plain")
      await page.click("Sign in")
      await text(page, "#user", "Ada")
      expect((await visit(page, "to /live", "live build"))[0]).toBe("/live/_payload.json?_b")
      await text(page, "#now", "island")
      await text(page, "#user", "Ada")
    },
  )
})

const emptyFiles = {
  "app/layouts/default.tsx": `export default function Layout({ children }) { return <main>{children}</main>; }`,
  "app/layouts/side.tsx": `import { useAppUpdate } from "@hamur/adapter-react";
export default function Side({ children }) {
  const { available, check } = useAppUpdate();
  return <><aside id="side">side one</aside><p id="update">{"available " + available}</p><button onClick={() => check()}>Check</button>{children}</>;
}`,
  "app/pages/index.tsx": `import { useRouter } from "@hamur/adapter-react";
export default function Home() { const router = useRouter(); return <><h1>home</h1><button onClick={() => router.push("/about")}>Go about</button></>; }`,
  "app/pages/links.tsx": `export default function Links() { return <><h1>links</h1><a href="/about">to /about</a><a href="/data">to /data</a></>; }`,
  "app/pages/about.tsx": `export const meta = { layout: "side" };\nexport default function About() { return <h1>about</h1>; }`,
  "app/pages/data.tsx": page("data"),
  "app/pages/other.tsx": `export default function Other() { return <h1>other one</h1>; }`,
}

for (const preset of ["cloudflare", "static"] as const)
  browserDescribe(`a page whose payload file holds nothing, on the ${preset} preset`, () => {
    let app: FakeApp
    let server: Bun.Server<undefined>
    const output = () => join(app.root, ".output")
    const publicFile = async (pathname: string) => {
      for (const name of [pathname, `${pathname.replace(/\/$/, "")}/index.html`]) {
        const file = Bun.file(join(output(), "public", decodeURIComponent(name)))
        if (await file.exists()) return new Response(file)
      }
      return undefined
    }
    const redeploy = async (file: string, edit: (source: string) => string) => {
      await writeFile(join(app.root, file), edit(await readFile(join(app.root, file), "utf8")))
      await build(await createContext({ rootDir: app.root }))
    }
    beforeAll(async () => {
      app = await createApp(
        emptyFiles,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react", preset: "${preset}", app: { update: { pollInterval: false } }${
          preset === "cloudflare"
            ? `, routeRules: { ${["/", "/links", "/about", "/data", "/other"].map((path) => `"${path}": { prerender: true }`).join(", ")} }`
            : ""
        } }));`,
      )
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      if (preset === "static") {
        server = Bun.serve({
          port: 0,
          hostname: "127.0.0.1",
          fetch: async (request) =>
            (await publicFile(new URL(request.url).pathname)) ?? new Response(null, { status: 404 }),
        })
        return
      }
      const worker = (await import(join(output(), "server/index.mjs"))).default
      await app.write(".output/front.mjs", ASSETS_FRONT)
      const front = (await import(join(output(), "front.mjs"))).default
      const { assets } = await Bun.file(join(output(), "wrangler.json")).json()
      const ASSETS = {
        fetch: async (request: Request) =>
          (await publicFile(new URL(request.url).pathname)) ?? new Response(null, { status: 404 }),
      }
      const context = { waitUntil: () => {}, passThroughOnException: () => {} }
      server = Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        fetch: (request) =>
          front.fetch(request, {
            FIRST: assets.run_worker_first,
            ASSETS,
            WORKER: { fetch: (inner: Request) => worker.fetch(inner, { ASSETS }, context) },
          }),
      })
    }, SERVER_TIMEOUT)
    afterAll(async () => {
      await server?.stop(true)
      await app?.cleanup()
    })
    const target = { label: `payload-files-empty-${preset}`, origin: () => server.url.origin }
    const text = (page: Page, selector: string, value: string) =>
      page.waitFor(
        () => page.evaluate<string | undefined>(`document.querySelector(${JSON.stringify(selector)})?.textContent`),
        (found) => found === value,
        `${selector} ${value}`,
      )
    const listRead = (page: Page) =>
      page.waitFor(
        async () => page.requests.some((url) => new URL(url).pathname === "/_payloads.json"),
        (asked) => asked,
        "the payload list",
      )
    const payloadFiles = (page: Page) =>
      page.requests.map((url) => new URL(url).pathname).filter((path) => path.endsWith("/_payload.json"))

    browserTest(
      "a page with no data navigates with its chunks only and asks for no payload file; a page with data reads its file",
      target,
      async (page) => {
        await page.goto("/links")
        await listRead(page)
        await page.click("to /about")
        await text(page, "h1", "about")
        expect(payloadFiles(page)).toEqual([])
        await page.goto("/links")
        await listRead(page)
        await page.click("to /data")
        await text(page, "h1", "data build")
        expect(payloadFiles(page)).toEqual(["/data/_payload.json"])
        expect(page.documents).toHaveLength(2)
      },
    )

    browserTest(
      "after a deploy that changed only another page, the click shows the tab's build of the page and the next check finds the update",
      target,
      async (page) => {
        await page.goto("/")
        await listRead(page)
        await redeploy("app/pages/other.tsx", (source) => source.replace("other one", "other two"))
        await page.click("Go about")
        await text(page, "h1", "about")
        await text(page, "#side", "side one")
        expect(payloadFiles(page)).toEqual([])
        expect(page.documents).toHaveLength(1)
        await text(page, "#update", "available false")
        await page.click("Check")
        await text(page, "#update", "available true")
      },
    )

    browserTest(
      "after a deploy that changed the layout chunk the page needs, the click reloads on the chunk error and shows the new build",
      target,
      async (page) => {
        await page.goto("/")
        await listRead(page)
        await redeploy("app/layouts/side.tsx", (source) => source.replace("side one", "side two"))
        await page.click("Go about")
        await text(page, "#side", "side two")
        await text(page, "h1", "about")
        expect(page.documents).toHaveLength(2)
      },
    )
  })
