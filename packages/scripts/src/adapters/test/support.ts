import { expect } from "bun:test"
import { createAppContext, createHead, createState, type RenderContext } from "hamur/adapter"
import { withBase } from "hamur/app"
import { scriptOf, setScripts } from "../../runtime/registry.ts"
import type { ScriptConsent, UseScript } from "../../types.ts"

export function renderContext(component: unknown): RenderContext {
  return {
    url: new URL("http://localhost/"),
    route: { path: "/" },
    tree: { components: [{ id: "page", component }] },
    payload: {},
    head: createHead(),
    app: createAppContext({ state: createState(), config: { public: {} }, head: createHead() }),
    stream: false,
    baseURL: "/",
    href: (to: string) => withBase(to, "/"),
  } as unknown as RenderContext
}

/** The page every adapter test renders: two callers of `/s.js` and a `Script` of `/server.js` with the `"server"` trigger. */
export function expectServerRender(ctx: RenderContext, body: string): void {
  expect(body).toMatch(/first:(?:\s|<!--.*?-->)*awaitingLoad/)
  expect(body).toMatch(/second:(?:\s|<!--.*?-->)*awaitingLoad/)
  expect(body).not.toContain("<script")
  const head = ctx.head.render().head.join("")
  expect(head.match(/<script\b[^>]*\bsrc="\/server\.js"[^>]*>/g)).toHaveLength(1)
  expect(head).toMatch(/<script\b(?=[^>]* data-hamur-script="\/server\.js")(?=[^>]* async)[^>]*>/)
  expect(head.match(/<script\b[^>]*\bsrc="\/s\.js"/g)).toBeNull()
  const preloads = head.match(/<link\b[^>]*\bhref="\/s\.js"[^>]*>/g) ?? []
  expect(preloads).toHaveLength(1)
  expect(preloads[0]).toMatch(/\brel="preload"/)
  expect(preloads[0]).toMatch(/\bas="script"/)
  expect(preloads[0]).toMatch(/\bfetchpriority="low"/)
  expect(preloads[0]).not.toContain("crossorigin")
  expect(head).not.toMatch(/<link\b[^>]*href="\/server\.js"/)
}

/** What the Svelte consent page saw: a component cannot hand a value to its test otherwise. */
export const consentSeen: ScriptConsent[] = []

/** The consent page of every adapter: two `useScriptTriggerConsent` calls with a granted `consent` input, and `/c.js` and `/a.js` gated on it. */
export async function expectConsentServerRender(ctx: RenderContext, seen: ScriptConsent[]): Promise<void> {
  expect(seen).toHaveLength(2)
  expect(seen[1]).toBe(seen[0]!)
  const head = ctx.head.render().head.join("")
  expect(head).not.toContain("/c.js")
  expect(head).not.toContain("/a.js")
  const outcome = await Promise.race([
    Promise.any([seen[0]!, seen[0]!.for("analytics")]).then(() => "settled"),
    new Promise((resolve) => setTimeout(() => resolve("pending"), 20)),
  ])
  expect(outcome).toBe("pending")
}

/** What the generated app plugin leaves for `useScripts()`: a global `support` of `/g.js` with the `"server"` trigger. */
export function withGlobal(ctx: RenderContext): RenderContext {
  const { instance } = scriptOf(ctx.app, "/g.js", { trigger: "server" })
  setScripts(ctx.app, { support: instance })
  return ctx
}

/** `useScripts().support` without the generated `HamurScripts` names, which a test has none of. */
export const support = <S>(scripts: object): UseScript<unknown, S> | undefined =>
  (scripts as Record<string, UseScript<unknown, S> | undefined>).support

/** The page every adapter test renders for `useScripts()`: `support: <status>`, which is `loading` for a `"server"` script on the server. */
export function expectGlobalRender(body: string): void {
  expect(body).toMatch(/support:(?:\s|<!--.*?-->)*loading/)
}

export const CHAT_PROPS = {
  intercom: { appId: "abc123" },
  crisp: { websiteId: "11111111-2222-3333-4444-555555555555" },
}

export const FACADE_PROPS = {
  youtube: { videoId: "dQw4w9WgXcQ", title: "Demo" },
  vimeo: { videoId: 76979871, title: "Clip" },
  maps: { apiKey: "KEY-1", center: { lat: 41.0082, lng: 28.9784 }, zoom: 12, markers: [{ lat: 41, lng: 29 }] },
}

/**
 * The page every adapter's facade test renders: `YouTubePlayer`, `VimeoPlayer` with a placeholder, `GoogleMaps` with `loading`, a `GoogleAnalytics`
 * and a `GoogleTagManager`. The server writes each placeholder and button, reserves the box, loads nothing from the vendors and writes the click script once.
 */
export function expectFacadeServerRender(ctx: RenderContext, body: string): void {
  expect(body.match(/data-hamur-facade(?:=""|(?=[\s>]))/g)).toHaveLength(3)
  expect(body).toContain('src="https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"')
  expect(body).toMatch(/aria-label="Play video: Demo"/)
  expect(body).toMatch(/aria-label="Play video: Clip"/)
  expect(body).toMatch(/aria-label="Load interactive map"/)
  expect(body.match(/<button\b/g)).toHaveLength(3)
  expect(body.match(/aspect-ratio:\s*1\.77+\d*/g)).toHaveLength(3)
  expect(body).toContain("https://maps.googleapis.com/maps/api/staticmap?center=41.0082%2C28.9784&amp;zoom=12")
  expect(body).toMatch(/markers=41%2C29&amp;key=KEY-1/)
  expect(body).toContain("vimeo-placeholder")
  expect(body).not.toMatch(/aria-busy/)
  expect(body).not.toContain("<script")
  expect(body).not.toMatch(/youtube\.com|player\.vimeo\.com/)
  const head = ctx.head.render().head.join("")
  expect(head.match(/data-hamur-facade\]/g)).toHaveLength(1)
  expect(head).not.toMatch(/iframe_api|player\.js|maps\/api\/js/)
  expect(head.match(/<link\b[^>]*href="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-TEST1"/g)).toHaveLength(1)
  expect(head.match(/<link\b[^>]*href="https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=GTM-TEST1"/g)).toHaveLength(1)
}

/**
 * The page every adapter's chat test renders: `IntercomFacade` and `CrispFacade`. The server writes a fixed bottom-right `<button>` named "Open chat"
 * for each, loads nothing from either vendor, and writes the click script once.
 */
export function expectChatServerRender(ctx: RenderContext, body: string): void {
  expect(body.match(/data-hamur-facade(?:=""|(?=[\s>]))/g)).toHaveLength(2)
  expect(body).toMatch(/data-hamur-facade-kind="intercom"/)
  expect(body).toMatch(/data-hamur-facade-kind="crisp"/)
  expect(body.match(/<button\b[^>]*aria-label="Open chat"/g)).toHaveLength(2)
  expect(body.match(/position:\s*fixed;\s*right:\s*20px;\s*bottom:\s*20px/g)).toHaveLength(2)
  expect(body).not.toMatch(/aria-busy/)
  expect(body).not.toContain("<script")
  expect(body).not.toMatch(/widget\.intercom\.io|client\.crisp\.chat/)
  const head = ctx.head.render().head.join("")
  expect(head.match(/data-hamur-facade\]/g)).toHaveLength(1)
  expect(head).not.toMatch(/widget\.intercom\.io|client\.crisp\.chat/)
}
