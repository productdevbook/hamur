import { afterEach, expect, test } from "bun:test"
import { createApp, defineComponent, h } from "vue"
import { renderToString } from "vue/server-renderer"
import { useWebAuthn } from "./vue.ts"

const host = globalThis as unknown as Record<string, unknown>
const options = { registerEndpoint: "/r", authenticateEndpoint: "/a" } as const

afterEach(() => {
  delete host.window
  delete host.PublicKeyCredential
})

function supportedEnvironment(secure: boolean): void {
  host.window = { isSecureContext: secure }
  host.PublicKeyCredential = function PublicKeyCredential() {}
}

test("outside a component isSupported reads the environment and the calls are there", () => {
  const off = useWebAuthn(options)
  expect(off.isSupported.value).toBe(false)
  expect(Object.keys(off).sort()).toEqual(["authenticate", "isSupported", "register"])
  supportedEnvironment(true)
  expect(useWebAuthn(options).isSupported.value).toBe(true)
  supportedEnvironment(false)
  expect(useWebAuthn(options).isSupported.value).toBe(false)
})

test("in a component isSupported is false in the server render, so hydration agrees", async () => {
  supportedEnvironment(true)
  const Probe = defineComponent({
    setup() {
      const webAuthn = useWebAuthn(options)
      return () => h("p", String(webAuthn.isSupported.value))
    },
  })
  expect(await renderToString(createApp(Probe))).toBe("<p>false</p>")
})
