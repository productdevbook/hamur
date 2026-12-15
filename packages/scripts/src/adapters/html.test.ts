import { expect, test } from "bun:test"
import { render } from "../../../adapter-html/src/runtime/server.ts"
import {
  CrispFacade,
  GoogleAnalytics,
  IntercomFacade,
  GoogleMaps,
  GoogleTagManager,
  Script,
  VimeoPlayer,
  YouTubePlayer,
  useScript,
  useScripts,
  useScriptTriggerConsent,
  useScriptTriggerElement,
  useScriptTriggerIdleTimeout,
  useScriptTriggerInteraction,
  type HtmlScriptStatus,
} from "./html.ts"
import type { ScriptConsent } from "../types.ts"
import {
  CHAT_PROPS,
  FACADE_PROPS,
  expectConsentServerRender,
  expectChatServerRender,
  expectFacadeServerRender,
  expectGlobalRender,
  expectServerRender,
  renderContext,
  support,
  withGlobal,
} from "./test/support.ts"

test("the server render records only: two callers show awaitingLoad, a server Script is one head tag, and the others are in the payload for the plugin", async () => {
  const ctx = renderContext(() => {
    const first = useScript("/s.js")
    const second = useScript("/s.js")
    return `<main><p>first: ${first.status.get()}</p><p>second: ${second.status.get()}</p>${Script({ src: "/server.js", trigger: "server" })}${Script({ src: "/server.js", trigger: "server" })}${Script({ src: "/m.js", trigger: "manual" })}</main>`
  })
  expectServerRender(ctx, String((await render(ctx)).body))
  expect(ctx.app.modulePayload.scripts).toEqual({
    "/s.js": { input: { src: "/s.js" }, trigger: "client" },
    "/server.js": { input: { src: "/server.js" }, trigger: "server" },
    "/m.js": { input: { src: "/m.js" }, trigger: "manual" },
  })
})

test("a helper's trigger is recorded as its description for the plugin; a promise with none is not", async () => {
  const ctx = renderContext(() => {
    useScript("/idle.js", { trigger: useScriptTriggerIdleTimeout({ timeout: 20 }) })
    useScript("/touch.js", { trigger: useScriptTriggerInteraction({ events: ["pointerdown"] }) })
    useScript("/seen.js", { trigger: useScriptTriggerElement({ trigger: "visible", el: "#map" }) })
    useScript("/play.js", { trigger: useScriptTriggerElement({ trigger: ["click"], el: "#play" }) })
    useScript("/own.js", { trigger: new Promise<void>(() => {}) })
    return "<main></main>"
  })
  await render(ctx)
  expect(ctx.app.modulePayload.scripts).toEqual({
    "/idle.js": { input: { src: "/idle.js" }, trigger: { kind: "idle", timeout: 20 } },
    "/touch.js": { input: { src: "/touch.js" }, trigger: { kind: "interaction", events: ["pointerdown"] } },
    "/seen.js": { input: { src: "/seen.js" }, trigger: { kind: "element", trigger: "visible", el: "#map" } },
    "/play.js": { input: { src: "/play.js" }, trigger: { kind: "element", trigger: ["click"], el: "#play" } },
  })
  expect(ctx.head.render().head.join("")).toContain("data-hamur-facade]")
})

test("useScriptTriggerConsent gives the app's one object; on the server it grants nothing, writes no gated tag, and records the consent triggers for the plugin", async () => {
  const seen: ScriptConsent[] = []
  const ctx = renderContext(() => {
    const consent = useScriptTriggerConsent({ consent: { get: () => true, subscribe: () => () => {} } })
    seen.push(consent, useScriptTriggerConsent({ consent: Promise.resolve(true) }))
    useScript("/c.js", { trigger: consent })
    useScript("/a.js", { trigger: consent.for("analytics") })
    return "<main></main>"
  })
  await render(ctx)
  await expectConsentServerRender(ctx, seen)
  expect(ctx.app.modulePayload.scripts).toEqual({
    "/c.js": { input: { src: "/c.js" }, trigger: { kind: "consent" } },
    "/a.js": { input: { src: "/a.js" }, trigger: { kind: "consent", category: "analytics" } },
  })
})

test("useScripts gives the scripts the app plugin loaded by name, each with the library's status", async () => {
  const ctx = withGlobal(
    renderContext(() => `<p>support: ${support<HtmlScriptStatus>(useScripts())?.status.get()}</p>`),
  )
  expectGlobalRender(String((await render(ctx)).body))
  expect(ctx.app.modulePayload.scripts).toBeUndefined()
})

test("the facades render their placeholder, play button and reserved box on the server, load nothing from the vendors, write the click script once and describe themselves for the enhancer", async () => {
  const ctx = renderContext(
    () =>
      `<main>${YouTubePlayer(FACADE_PROPS.youtube)}${VimeoPlayer({ ...FACADE_PROPS.vimeo, placeholder: "vimeo-placeholder" })}${GoogleMaps({ ...FACADE_PROPS.maps, loading: "Loading map", trigger: "visible" })}${GoogleAnalytics({ id: "G-TEST1" })}${GoogleTagManager({ id: "GTM-TEST1" })}</main>`,
  )
  const body = String((await render(ctx)).body)
  expectFacadeServerRender(ctx, body)
  expect(body).toContain(
    'data-hamur-facade-source="{&quot;kind&quot;:&quot;youtube&quot;,&quot;props&quot;:{&quot;videoId&quot;:&quot;dQw4w9WgXcQ&quot;,&quot;title&quot;:&quot;Demo&quot;}}"',
  )
  expect(body.match(/data-hamur-facade-trigger="(click|visible)"/g)).toEqual([
    'data-hamur-facade-trigger="click"',
    'data-hamur-facade-trigger="click"',
    'data-hamur-facade-trigger="visible"',
  ])
  expect(body).toMatch(/<div data-hamur-facade-loading style="[^"]*display:none[^"]*">Loading map<\/div>/)
})

test("an html facade takes no promise trigger", async () => {
  const ctx = renderContext(() =>
    YouTubePlayer({ ...FACADE_PROPS.youtube, trigger: new Promise<void>(() => {}) as never }),
  )
  await expect(render(ctx)).rejects.toThrow(
    'scripts: YouTubePlayer trigger must be "click", "visible" or "mouseover" in html (got a Promise)',
  )
  await expect(render(ctx)).rejects.toMatchObject({ code: "HAMUR_E6315" })
})

test("the chat facades render a fixed bottom-right button on the server, load nothing from the vendors and write the click script once, and describe themselves for the enhancer", async () => {
  const ctx = renderContext(
    () =>
      `<main>${IntercomFacade(CHAT_PROPS.intercom)}${CrispFacade({ ...CHAT_PROPS.crisp, trigger: "mouseover" })}</main>`,
  )
  const body = String((await render(ctx)).body)
  expectChatServerRender(ctx, body)
  expect(body.match(/data-hamur-facade-trigger="(click|mouseover)"/g)).toEqual([
    'data-hamur-facade-trigger="click"',
    'data-hamur-facade-trigger="mouseover"',
  ])
  expect(body).toContain(
    'data-hamur-facade-source="{&quot;kind&quot;:&quot;intercom&quot;,&quot;props&quot;:{&quot;appId&quot;:&quot;abc123&quot;}}"',
  )
})

test("a chat facade checks its id through the registry schema while rendering", async () => {
  await expect(render(renderContext(() => IntercomFacade({ appId: "" })))).rejects.toThrow(
    'scripts: IntercomFacade has an invalid input: appId must be a non-empty string (got "")',
  )
  await expect(render(renderContext(() => CrispFacade({ websiteId: undefined as never })))).rejects.toThrow(
    "scripts: CrispFacade has an invalid input: websiteId is required",
  )
})
