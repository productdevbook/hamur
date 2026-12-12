import { afterAll, beforeAll, expect } from "bun:test"
import { rm } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, type FakeApp } from "../utils/app.ts"
import { ASSETS_FRONT } from "../utils/workerd.ts"
import { browserDescribe, browserTest, SERVER_TIMEOUT, type Page } from "./runner.ts"

const page = (name: string) =>
  `import { useData } from "@hamur/adapter-react";\nexport default function Page() { return <h1>{"${name} " + useData<{ from: string }>().from}</h1>; }`
const load = `export const load = () => ({ from: typeof document === "undefined" ? "build" : "browser" });`

const files = {
  "app/layouts/default.tsx": `import { useAsyncData, useRouter } from "@hamur/adapter-react";
export default function Layout({ children }) {
  const { data, refresh } = useAsyncData("user", async () => (typeof document === "undefined" ? "nobody" : "Ada"));
  const router = useRouter();
  return <><p id="user">{data}</p><button onClick={() => refresh()}>Sign in</button><button onClick={() => router.refresh()}>Refresh</button>
    {["/plain", "/open", "/open?x=1", "/gone", "/live", "/admin", "/welcome", "/guide-a", "/lang?lang=de"].map((to) => <a key={to} href={to}>{"to " + to}</a>)}{children}</>;
}`,
  "app/pages/live.tsx": `import { ServerIsland, useAsyncData } from "@hamur/adapter-react";
export default function Live() {
  const { data } = useAsyncData("live", async () => (typeof document === "undefined" ? "build" : "browser"));
  return <><h1>{"live " + data}</h1><ServerIsland name="Now" fallback="waiting" /></>;
}`,
  "app/layouts/member.tsx": `import { useAsyncData, useData, useState } from "@hamur/adapter-react";
const from = () => (typeof document === "undefined" ? "build" : "browser");
export default function Member({ children }) {
  const { data } = useAsyncData("member", async () => from());
  const [state] = useState("member", from);
  return <><p id="member">{[useData<{ from: string }>().from, data, state].join(" ")}</p><a href="/dashboard">to /dashboard</a>{children}</>;
}`,
  "app/layouts/member.load.ts": `${load}\nexport const searchKeys = [];`,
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
  "app/layouts/account.tsx": `import { useAsyncData, useData } from "@hamur/adapter-react";
import { me } from "#server";
export default function Account({ children }) {
  const { data } = useAsyncData("me", () => me());
  return <><p id="account">{[useData<{ user: string }>().user, data?.user].join(" ")}</p>
    {["/start", "/plans", "/inbox"].map((to) => <a key={to} href={to}>{"to " + to}</a>)}{children}</>;
}`,
  "app/layouts/account.load.ts": `import { me } from "#server";\nexport const searchKeys = [];\nexport const load = () => me();`,
  ...Object.fromEntries(
    ["start", "plans", "inbox"].map((name) => [
      `app/pages/${name}.tsx`,
      `export const meta = { layout: "account" };\nexport default function Page() { return <h1>${name}</h1>; }`,
    ]),
  ),
  "app/layouts/guide.tsx": `import { useMemo } from "react";
import { useData } from "@hamur/adapter-react";
export default function Guide({ children }) {
  const data = useData<{ items: string[] }>();
  const items = useMemo(() => {
    globalThis.guideRuns = (globalThis.guideRuns ?? 0) + 1;
    return data.items.length;
  }, [data]);
  return <><p id="items">{items}</p><a href="/guide-a">to /guide-a</a><a href="/guide-b">to /guide-b</a>{children}</>;
}`,
  "app/layouts/guide.load.ts": `import { tree } from "#server";\nexport const searchKeys = [];\nexport const load = () => tree();`,
  ...Object.fromEntries(
    ["guide-a", "guide-b"].map((name) => [
      `app/pages/${name}.tsx`,
      `export const meta = { layout: "guide" };\nexport default function Page() { return <h1>${name}</h1>; }`,
    ]),
  ),
  "server/tree.ts": `import { defineHandler } from "hamur/server";
export const tree = defineHandler({ method: "GET", handler: () => ({ items: Array.from({ length: 300 }, (_, at) => "item " + at) }) });`,
  "server/index.ts": `export { me, signIn } from "./session.ts";\nexport { tree } from "./tree.ts";`,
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
    ["plain", "open", "gone", "admin"].flatMap((name) => [
      [`app/pages/${name}.tsx`, page(name)],
      [`app/pages/${name}.load.ts`, load],
    ]),
  ),
}

const config = `export default { framework: "react", preset: "cloudflare", experimental: { islands: true }, routeRules: {
  "/open": { prerender: true }, "/gone": { prerender: true }, "/live": { prerender: true }, "/welcome": { prerender: true },
  "/start": { prerender: true }, "/plans": { prerender: true },
  "/admin": { prerender: true, basicAuth: { username: "a", password: "pw" } },
}, hooks: { "prerender:routes": (routes) => { routes.add("/guide-a"); routes.add("/guide-b"); } } };`

browserDescribe("payload files on the cloudflare preset", () => {
  let app: FakeApp
  let server: Bun.Server<undefined>
  beforeAll(async () => {
    app = await createApp(files, config)
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    const output = join(app.root, ".output")
    await rm(join(output, "public/gone/_payload.json"))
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
    "a page under prerender: true is one request for its payload file and runs no load",
    target,
    async (page) => {
      await page.goto("/plain")
      expect(await visit(page, "to /open", "open build")).toEqual(["/open/_payload.json?_b"])
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest("refresh() and a URL with a query run load", target, async (page) => {
    await page.goto("/plain")
    await visit(page, "to /open", "open build")
    expect(await visit(page, "Refresh", "open browser")).toEqual([])
    await visit(page, "to /plain", "plain browser")
    expect(await visit(page, "to /open?x=1", "open browser")).toEqual([])
  })

  browserTest(
    "what a layout read from a payload file is loaded in the browser on the next page that has none",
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

  browserTest("a missing payload file runs load without a document load", target, async (page) => {
    await page.goto("/plain")
    expect(await visit(page, "to /gone", "gone browser")).toEqual(["/gone/_payload.json?_b"])
    expect(page.documents).toHaveLength(1)
  })

  browserTest(
    "a page without the rule and a page under basicAuth run load and ask for no file",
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
