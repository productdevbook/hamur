import { test } from "bun:test"
import { createComponent, createSignal, type Accessor } from "solid-js"
import { render } from "../../../adapter-solid/src/runtime/server.ts"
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
} from "./solid.ts"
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

function Caller(props: { label: string }) {
  const script = useScript("/s.js")
  return `${props.label}: ${script.status()} `
}

test("the server render records only: two callers show awaitingLoad, and a server Script is one head tag", async () => {
  const ctx = renderContext(() => [
    createComponent(Caller, { label: "first" }),
    createComponent(Caller, { label: "second" }),
    createComponent(Script, { src: "/server.js", trigger: "server" as const }),
    createComponent(Script, { src: "/server.js", trigger: "server" as const }),
  ])
  expectServerRender(ctx, String((await render(ctx)).body))
})

test("useScriptTriggerConsent gives the app's one object; on the server a granted consent input grants nothing and no gated tag is written", async () => {
  const seen: ScriptConsent[] = []
  function Gated() {
    const [granted] = createSignal(true)
    const consent = useScriptTriggerConsent({ consent: granted })
    seen.push(consent)
    useScript("/c.js", { trigger: consent })
    useScript("/a.js", { trigger: consent.for("analytics") })
    return "gated"
  }
  function Other() {
    seen.push(useScriptTriggerConsent({ consent: Promise.resolve(true) }))
    return ""
  }
  const ctx = renderContext(() => [createComponent(Gated, {}), createComponent(Other, {})])
  await render(ctx)
  await expectConsentServerRender(ctx, seen)
})

test("useScripts gives the scripts the app plugin loaded by name, each with the library's status", async () => {
  function Page() {
    return `support: ${support<Accessor<ScriptStatus>>(useScripts())?.status()} `
  }
  expectGlobalRender(String((await render(withGlobal(renderContext(() => createComponent(Page, {}))))).body))
})

test("the facades render their placeholder, play button and reserved box on the server, load nothing from the vendors and write the click script once", async () => {
  const ctx = renderContext(() => [
    createComponent(YouTubePlayer, FACADE_PROPS.youtube),
    createComponent(VimeoPlayer, { ...FACADE_PROPS.vimeo, children: "vimeo-placeholder" }),
    createComponent(GoogleMaps, { ...FACADE_PROPS.maps, loading: "Loading map" }),
    createComponent(GoogleAnalytics, { id: "G-TEST1" }),
    createComponent(GoogleTagManager, { id: "GTM-TEST1" }),
  ])
  expectFacadeServerRender(ctx, String((await render(ctx)).body))
})

test("the chat facades render a fixed bottom-right button on the server, load nothing from the vendors and write the click script once", async () => {
  const ctx = renderContext(() => [
    createComponent(IntercomFacade, CHAT_PROPS.intercom),
    createComponent(CrispFacade, CHAT_PROPS.crisp),
  ])
  expectChatServerRender(ctx, String((await render(ctx)).body))
})
