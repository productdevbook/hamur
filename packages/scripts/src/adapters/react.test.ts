import { expect, test } from "bun:test"
import { createElement } from "react"
import { render } from "../../../adapter-react/src/runtime/server.ts"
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
} from "./react.ts"
import type { ScriptConsent, ScriptStatus } from "../types.ts"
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

function Caller({ label }: { label: string }) {
  const script = useScript("/s.js")
  return createElement("p", null, `${label}: ${script.status}`)
}

test("the server render records only: two callers show awaitingLoad, and a server Script is one head tag", async () => {
  const ctx = renderContext(() =>
    createElement(
      "main",
      null,
      createElement(Caller, { label: "first" }),
      createElement(Caller, { label: "second" }),
      createElement(Script, { src: "/server.js", trigger: "server" }),
      createElement(Script, { src: "/server.js", trigger: "server" }),
    ),
  )
  expectServerRender(ctx, String((await render(ctx)).body))
})

test("the trigger helpers give a promise that never settles on the server, and a click trigger writes the facade script once", async () => {
  const seen: Promise<void>[] = []
  function Facade() {
    seen.push(
      useScriptTriggerIdleTimeout({ timeout: 10 }),
      useScriptTriggerInteraction(),
      useScriptTriggerElement({ trigger: ["click"], el: { current: null } }),
    )
    return createElement("button", { "data-hamur-facade": "" }, "play")
  }
  const ctx = renderContext(() => createElement("main", null, createElement(Facade), createElement(Facade)))
  await render(ctx)
  const outcome = await Promise.race([
    Promise.all(seen).then(() => "settled"),
    new Promise((resolve) => setTimeout(() => resolve("pending"), 20)),
  ])
  expect(outcome).toBe("pending")
  expect(
    ctx.head
      .render()
      .head.join("")
      .match(/data-hamur-facade\]/g),
  ).toHaveLength(1)
})

test("useScriptTriggerConsent gives the app's one object; on the server a granted consent input grants nothing and no gated tag is written", async () => {
  const seen: ScriptConsent[] = []
  function Gated() {
    const consent = useScriptTriggerConsent({ consent: true })
    seen.push(consent)
    useScript("/c.js", { trigger: consent })
    useScript("/a.js", { trigger: consent.for("analytics") })
    return createElement("p", null, "gated")
  }
  function Other() {
    seen.push(useScriptTriggerConsent({ consent: Promise.resolve(true) }))
    return null
  }
  const ctx = renderContext(() => createElement("main", null, createElement(Gated), createElement(Other)))
  await render(ctx)
  await expectConsentServerRender(ctx, seen)
})

test("useScripts gives the scripts the app plugin loaded by name, each with the library's status", async () => {
  function Page() {
    return createElement("p", null, `support: ${support<ScriptStatus>(useScripts())?.status}`)
  }
  expectGlobalRender(String((await render(withGlobal(renderContext(Page)))).body))
})

test("the facades render their placeholder, play button and reserved box on the server, load nothing from the vendors and write the click script once", async () => {
  const ctx = renderContext(() =>
    createElement(
      "main",
      null,
      createElement(YouTubePlayer, FACADE_PROPS.youtube),
      createElement(VimeoPlayer, FACADE_PROPS.vimeo, "vimeo-placeholder"),
      createElement(GoogleMaps, { ...FACADE_PROPS.maps, loading: "Loading map" }),
      createElement(GoogleAnalytics, { id: "G-TEST1" }),
      createElement(GoogleTagManager, { id: "GTM-TEST1" }),
    ),
  )
  expectFacadeServerRender(ctx, String((await render(ctx)).body))
})

test("the chat facades render a fixed bottom-right button on the server, load nothing from the vendors and write the click script once", async () => {
  const ctx = renderContext(() =>
    createElement(
      "main",
      null,
      createElement(IntercomFacade, CHAT_PROPS.intercom),
      createElement(CrispFacade, CHAT_PROPS.crisp),
    ),
  )
  expectChatServerRender(ctx, String((await render(ctx)).body))
})
