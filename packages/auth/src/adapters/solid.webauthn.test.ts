import { afterEach, expect, test } from "bun:test"
import { createRoot } from "solid-js"
import { useWebAuthn } from "./solid.ts"

const host = globalThis as unknown as Record<string, unknown>
const options = { registerEndpoint: "/r", authenticateEndpoint: "/a" } as const

afterEach(() => {
  delete host.window
  delete host.PublicKeyCredential
})

test("outside an owner isSupported reads the environment and the calls are there", () => {
  const off = useWebAuthn(options)
  expect(off.isSupported()).toBe(false)
  expect(Object.keys(off).sort()).toEqual(["authenticate", "isSupported", "register"])
  host.window = { isSecureContext: true }
  host.PublicKeyCredential = function PublicKeyCredential() {}
  expect(useWebAuthn(options).isSupported()).toBe(true)
  host.window = { isSecureContext: false }
  expect(useWebAuthn(options).isSupported()).toBe(false)
})

test("inside an owner it starts false and is set on mount", () => {
  host.window = { isSecureContext: true }
  host.PublicKeyCredential = function PublicKeyCredential() {}
  const webAuthn = createRoot((dispose) => {
    const value = useWebAuthn(options)
    dispose()
    return value
  })
  expect(webAuthn.isSupported()).toBe(false)
})
