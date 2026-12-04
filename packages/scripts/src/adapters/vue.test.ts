import { afterEach, expect, test } from "bun:test"
import { createSSRApp, defineComponent, effectScope, h, nextTick, ref, type Ref } from "vue"
import type { AppContext } from "hamur/app"
import { AppKey } from "../../../adapter-vue/src/context.ts"
import { render } from "../../../adapter-vue/src/runtime/server.ts"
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
} from "./vue.ts"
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

const Caller = defineComponent({
  props: { label: { type: String, required: true } },
  setup(props) {
    const { status } = useScript("/s.js")
    return () => h("p", `${props.label}: ${status.value}`)
  },
})

test("the server render records only: two callers show awaitingLoad, and a server Script is one head tag", async () => {
  const ctx = renderContext({
    setup: () => () =>
      h("main", [
        h(Caller, { label: "first" }),
        h(Caller, { label: "second" }),
        h(Script, { src: "/server.js", trigger: "server" }),
        h(Script, { src: "/server.js", trigger: "server" }),
      ]),
  })
  expectServerRender(ctx, String((await render(ctx)).body))
})

afterEach(() => {
  delete (globalThis as { document?: unknown }).document
})

const settled = (promise: Promise<void>): Promise<boolean> =>
  Promise.race([promise.then(() => true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5))])

test("useScriptTriggerConsent gives the app's one object; on the server a granted consent ref grants nothing and no gated tag is written", async () => {
  const seen: ScriptConsent[] = []
  const Gated = defineComponent({
    setup() {
      const consent = useScriptTriggerConsent({ consent: ref(true) })
      seen.push(consent)
      useScript("/c.js", { trigger: consent })
      useScript("/a.js", { trigger: consent.for("analytics") })
      return () => h("p", "gated")
    },
  })
  const Other = defineComponent({
    setup() {
      seen.push(useScriptTriggerConsent({ consent: Promise.resolve(true) }))
      return () => null
    },
  })
  const ctx = renderContext({ setup: () => () => h("main", [h(Gated), h(Other)]) })
  await render(ctx)
  await expectConsentServerRender(ctx, seen)
})

test("in the browser the consent ref is followed with its scope: true accepts, false revokes, and a stopped scope changes nothing", async () => {
  Object.assign(globalThis, { document: {} })
  const vueApp = createSSRApp({ render: () => null })
  vueApp.provide(AppKey, {} as AppContext)
  const granted = ref(false)
  const scope = effectScope()
  const consent = scope.run(() => vueApp.runWithContext(() => useScriptTriggerConsent({ consent: granted })))!
  expect(await settled(consent)).toBe(false)
  granted.value = true
  await nextTick()
  expect(await settled(consent.for("marketing"))).toBe(true)
  granted.value = false
  await nextTick()
  expect(await settled(consent)).toBe(false)
  scope.stop()
  granted.value = true
  await nextTick()
  expect(await settled(consent)).toBe(false)
})

test("useScripts gives the scripts the app plugin loaded by name, each with the library's status", async () => {
  const page = {
    setup() {
      const script = support<Readonly<Ref<ScriptStatus>>>(useScripts())
      return () => h("p", `support: ${script?.status.value}`)
    },
  }
  expectGlobalRender(String((await render(withGlobal(renderContext(page)))).body))
})

test("the facades render their placeholder, play button and reserved box on the server, load nothing from the vendors and write the click script once", async () => {
  const ctx = renderContext({
    setup: () => () =>
      h("main", [
        h(YouTubePlayer, FACADE_PROPS.youtube),
        h(VimeoPlayer, FACADE_PROPS.vimeo, { default: () => "vimeo-placeholder" }),
        h(GoogleMaps, FACADE_PROPS.maps, { loading: () => "Loading map" }),
        h(GoogleAnalytics, { id: "G-TEST1" }),
        h(GoogleTagManager, { id: "GTM-TEST1" }),
      ]),
  })
  expectFacadeServerRender(ctx, String((await render(ctx)).body))
})

test("the chat facades render a fixed bottom-right button on the server, load nothing from the vendors and write the click script once", async () => {
  const ctx = renderContext({
    setup: () => () => h("main", [h(IntercomFacade, CHAT_PROPS.intercom), h(CrispFacade, CHAT_PROPS.crisp)]),
  })
  expectChatServerRender(ctx, String((await render(ctx)).body))
})
