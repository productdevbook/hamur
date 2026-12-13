import { afterEach, expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import { consentOf, createConsent, followConsent, listenConsent, readConsent } from "./consent.ts"
import { consentModeState, googleConsentMode } from "./consent-mode.ts"
import { specOf } from "./triggers.ts"

const settled = (promise: Promise<void>): Promise<boolean> =>
  Promise.race([promise.then(() => true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5))])

afterEach(() => {
  for (const name of ["window", "document", "requestIdleCallback"]) delete (globalThis as Record<string, unknown>)[name]
})

test('accept({ analytics: true, marketing: false }) resolves the object and for("analytics"), and leaves for("marketing") pending', async () => {
  const consent = createConsent(true)
  const analytics = consent.for("analytics")
  const marketing = consent.for("marketing")
  expect(await settled(consent)).toBe(false)
  expect(await settled(analytics)).toBe(false)
  consent.accept({ analytics: true, marketing: false })
  expect(await settled(consent)).toBe(true)
  expect(await settled(analytics)).toBe(true)
  expect(await settled(marketing)).toBe(false)
  expect(consent.for("analytics")).toBe(analytics)
})

test("accept() and accept(true) grant every category, also one asked for later", async () => {
  const consent = createConsent(true)
  consent.accept()
  expect(await settled(consent.for("marketing"))).toBe(true)
  const other = createConsent(true)
  other.accept(true)
  expect(await settled(other)).toBe(true)
  expect(await settled(other.for("anything"))).toBe(true)
})

test("a record is the whole choice: a category it leaves out is no longer granted, and one with only false values does not resolve the object", async () => {
  const consent = createConsent(true)
  consent.accept()
  consent.accept({ analytics: true })
  expect(await settled(consent.for("analytics"))).toBe(true)
  expect(await settled(consent.for("marketing"))).toBe(false)
  const denied = createConsent(true)
  denied.accept({ analytics: false })
  expect(await settled(denied)).toBe(false)
})

test("revoke() stops later loads: a trigger read after it waits for the next accept()", async () => {
  const consent = createConsent(true)
  consent.accept()
  expect(await settled(consent)).toBe(true)
  consent.revoke()
  expect(await settled(consent)).toBe(false)
  expect(await settled(consent.for("analytics"))).toBe(false)
  const waiting = consent.then(() => "loaded")
  consent.accept({ analytics: true })
  expect(await waiting).toBe("loaded")
  expect(await settled(consent.for("analytics"))).toBe(true)
})

test("a trigger read while pending keeps waiting through a revoke() and resolves on the next accept()", async () => {
  const consent = createConsent(true)
  const waiting = settled(consent.then(() => {}))
  consent.revoke()
  consent.accept()
  expect(await waiting).toBe(true)
})

test("on the server nothing is granted: accept() is a no-op and the triggers never settle", async () => {
  const consent = createConsent(false)
  consent.accept()
  expect(await settled(consent)).toBe(false)
  expect(await settled(consent.for("analytics"))).toBe(false)
})

test("the app has one consent object, another app another; the first call's postConsentTrigger is kept", async () => {
  const app = {} as AppContext
  const first = consentOf(app)
  expect(consentOf(app, "onIdle")).toBe(first)
  expect(consentOf({} as AppContext)).not.toBe(first)
  expect(specOf(first)).toEqual({ kind: "consent" })
  expect(specOf(first.for("analytics"))).toEqual({ kind: "consent", category: "analytics" })
})

test('postConsentTrigger "onIdle" waits for the idle callback after consent, and a revoke() before it keeps the trigger pending', async () => {
  const idle: Array<() => void> = []
  Object.assign(globalThis, { requestIdleCallback: (run: () => void) => idle.push(run) })
  const consent = createConsent(true, "onIdle")
  consent.accept()
  expect(await settled(consent)).toBe(false)
  for (const run of idle.splice(0)) run()
  expect(await settled(consent)).toBe(true)

  const later = createConsent(true, "onIdle")
  later.accept()
  later.revoke()
  for (const run of idle.splice(0)) run()
  expect(await settled(later)).toBe(false)
  later.accept()
  for (const run of idle.splice(0)) run()
  expect(await settled(later)).toBe(true)
})

test("a postConsentTrigger promise is waited for after consent; a rejected one never resolves; another value throws", async () => {
  let go!: () => void
  const consent = createConsent(true, new Promise<void>((resolve) => (go = resolve)))
  consent.accept()
  expect(await settled(consent)).toBe(false)
  go()
  expect(await settled(consent)).toBe(true)
  const rejected = createConsent(true, Promise.reject(new Error("no")))
  rejected.accept()
  expect(await settled(rejected)).toBe(false)
  expect(() => createConsent(true, "later" as never)).toThrow(
    'scripts: postConsentTrigger must be "onIdle" or a Promise (got "later")',
  )
  expect(() => createConsent(true, "later" as never)).toThrow(expect.objectContaining({ code: "HAMUR_E6324" }))
})

test("the consent input: true accepts, a later false revokes, a first false or undefined changes nothing; a promise is read once", async () => {
  const consent = createConsent(true)
  const follow = followConsent(consent)
  follow(false)
  follow(undefined)
  expect(await settled(consent)).toBe(false)
  follow(true)
  expect(await settled(consent)).toBe(true)
  follow(false)
  expect(await settled(consent)).toBe(false)

  const read = createConsent(true)
  readConsent(read, Promise.resolve(false))
  readConsent(read, Promise.reject(new Error("no storage")))
  expect(await settled(read)).toBe(false)
  readConsent(read, Promise.resolve(true))
  expect(await settled(read)).toBe(true)
})

test("a consent promise that resolves true after the app chose is dropped: after revoke() nothing is granted, after a partial accept() the denied category stays pending", async () => {
  let late!: (value: boolean) => void
  const revoked = createConsent(true)
  readConsent(revoked, new Promise<boolean>((resolve) => (late = resolve)))
  revoked.revoke()
  late(true)
  expect(await settled(revoked)).toBe(false)

  const partial = createConsent(true)
  readConsent(partial, new Promise<boolean>((resolve) => (late = resolve)))
  partial.accept({ analytics: true, marketing: false })
  late(true)
  expect(await settled(partial.for("analytics"))).toBe(true)
  expect(await settled(partial.for("marketing"))).toBe(false)
})

test("the consent input is shared by every caller and gives way to the app's choice: a later mount's true does not replace accept({ analytics: true }), and its false does not revoke it", async () => {
  const consent = createConsent(true)
  followConsent(consent)(true)
  expect(await settled(consent.for("marketing"))).toBe(true)
  consent.accept({ analytics: true })
  followConsent(consent)(true)
  expect(await settled(consent.for("marketing"))).toBe(false)
  followConsent(consent)(false)
  expect(await settled(consent.for("analytics"))).toBe(true)
  readConsent(consent, Promise.resolve(true))
  expect(await settled(consent.for("marketing"))).toBe(false)

  const shared = createConsent(true)
  followConsent(shared)(true)
  followConsent(shared)(false)
  expect(await settled(shared)).toBe(false)
})

test("Consent Mode v2: default denies the four keys; accept and revoke push the update", () => {
  const window = {} as Window & { dataLayer?: unknown[] }
  Object.assign(globalThis, { window })
  const mode = googleConsentMode()
  mode.default(window)
  const consent = createConsent(true)
  listenConsent(consent, mode)
  consent.accept({ analytics: true, marketing: false })
  consent.accept()
  consent.revoke()
  const denied = {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  }
  expect(window.dataLayer!.every((entry) => Object.prototype.toString.call(entry) === "[object Arguments]")).toBe(true)
  expect(window.dataLayer!.map((entry) => Array.from(entry as ArrayLike<unknown>))).toEqual([
    ["consent", "default", denied],
    [
      "consent",
      "update",
      { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" },
    ],
    [
      "consent",
      "update",
      { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" },
    ],
    ["consent", "update", denied],
  ])
  const existing: unknown[][] = []
  const page = { gtag: (...args: unknown[]) => existing.push(args) } as unknown as Window & { dataLayer?: unknown[] }
  googleConsentMode().default(page)
  expect(existing).toEqual([["consent", "default", denied]])
  expect(page.dataLayer).toEqual([])
  expect(consentModeState({ marketing: true })).toEqual({
    analytics_storage: "denied",
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "granted",
  })
})

test("a listener added once consent is granted is told at once, into its own dataLayer name; its remover stops it", () => {
  const window = {} as Window & { gtmLayer?: unknown[] }
  Object.assign(globalThis, { window })
  const consent = createConsent(true)
  consent.accept({ marketing: true })
  const stop = listenConsent(consent, googleConsentMode("gtmLayer"))
  expect(Object.prototype.toString.call(window.gtmLayer![0])).toBe("[object Arguments]")
  expect(window.gtmLayer!.map((entry) => Array.from(entry as ArrayLike<unknown>))).toEqual([
    [
      "consent",
      "update",
      { analytics_storage: "denied", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" },
    ],
  ])
  stop()
  consent.revoke()
  expect(window.gtmLayer).toHaveLength(1)
})

test("a layer other than dataLayer gets its own gtag shim: GA4 on dataLayer and GTM on gtmLayer each hear their own consent", () => {
  const window = {} as Window & { dataLayer?: unknown[]; gtmLayer?: unknown[]; gtag?: unknown }
  Object.assign(globalThis, { window })
  const ga = googleConsentMode()
  const gtm = googleConsentMode("gtmLayer")
  ga.default(window)
  gtm.default(window)
  const consent = createConsent(true)
  listenConsent(consent, ga)
  listenConsent(consent, gtm)
  consent.accept({ analytics: true, marketing: false })
  const calls = (layer: unknown[] | undefined) =>
    (layer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>)[1])
  expect(calls(window.dataLayer)).toEqual(["default", "update"])
  expect(calls(window.gtmLayer)).toEqual(["default", "update"])
  expect(typeof window.gtag).toBe("function")
  ;(window.gtag as (...args: unknown[]) => void)("event", "x")
  expect(window.dataLayer).toHaveLength(3)
  expect(window.gtmLayer).toHaveLength(2)
})

test("a consent object that useScriptTriggerConsent did not return throws HAMUR_E6325", () => {
  expect(() => followConsent({} as never)).toThrow(expect.objectContaining({ code: "HAMUR_E6325" }))
})
