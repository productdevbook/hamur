import { afterEach, expect, test } from "bun:test"
import { useWebAuthn } from "./svelte-webauthn.ts"

const host = globalThis as unknown as Record<string, unknown>
const options = { registerEndpoint: "/r", authenticateEndpoint: "/a" } as const

afterEach(() => {
  delete host.window
  delete host.PublicKeyCredential
})

function read(): Promise<boolean[]> {
  const seen: boolean[] = []
  const stop = useWebAuthn(options).isSupported.subscribe((value) => seen.push(value))
  return Promise.resolve().then(() => (stop(), seen))
}

test("the isSupported store emits false first, then the environment's answer; the calls are there", async () => {
  expect(Object.keys(useWebAuthn(options)).sort()).toEqual(["authenticate", "isSupported", "register"])
  expect(await read()).toEqual([false, false])
  host.window = { isSecureContext: true }
  host.PublicKeyCredential = function PublicKeyCredential() {}
  expect(await read()).toEqual([false, true])
  host.window = { isSecureContext: false }
  expect(await read()).toEqual([false, false])
})

test("unsubscribing before the answer emits nothing more", async () => {
  host.window = { isSecureContext: true }
  host.PublicKeyCredential = function PublicKeyCredential() {}
  const seen: boolean[] = []
  useWebAuthn(options).isSupported.subscribe((value) => seen.push(value))()
  await Promise.resolve()
  expect(seen).toEqual([false])
})
