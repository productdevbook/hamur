import { expect, test } from "bun:test"
import { createSSRApp, effectScope } from "vue"
import { AppKey } from "../../../adapter-vue/src/context.ts"
import { createAppContext } from "../../../hamur/src/app/app.ts"
import { createHead } from "../../../hamur/src/app/head.ts"
import { createState } from "../../../hamur/src/app/state.ts"
import { authStore } from "../runtime/store.ts"
import { useUserSession } from "./vue.ts"

function setup() {
  const app = createAppContext({
    state: createState(),
    config: { public: {} },
    head: createHead(),
    modulePayload: { auth: { session: { user: { name: "ada" } } } },
  })
  const store = authStore(app)
  const subscribe = store.subscribe
  let listeners = 0
  store.subscribe = (listener) => {
    listeners++
    const stop = subscribe(listener)
    return () => {
      listeners--
      stop()
    }
  }
  const vueApp = createSSRApp({ render: () => null })
  vueApp.provide(AppKey, app)
  return { vueApp, listeners: () => listeners }
}

test("useUserSession outside an effect scope reads the state and adds no listener", () => {
  const { vueApp, listeners } = setup()
  const session = vueApp.runWithContext(() => useUserSession())
  expect(session.user.value).toEqual({ name: "ada" })
  expect(listeners()).toBe(0)
})

test("inside an effect scope it subscribes, and stopping the scope unsubscribes", () => {
  const { vueApp, listeners } = setup()
  const scope = effectScope()
  scope.run(() => vueApp.runWithContext(() => useUserSession()))
  expect(listeners()).toBe(1)
  scope.stop()
  expect(listeners()).toBe(0)
})
