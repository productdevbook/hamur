import { afterEach, expect, jest, test } from "bun:test"
import { CHUNK_RETRY_DELAY } from "./chunk.ts"
import {
  asksKeepAlive,
  asksTransition,
  asksViewTransition,
  featureOf,
  keepAliveOf,
  type ClientFeatures,
} from "./features.ts"
import * as keepAlive from "./keepalive.ts"

const chunkError = () =>
  new TypeError("Failed to fetch dynamically imported module: http://localhost/_hamur/chunk-abc.js")

afterEach(() => void jest.useRealTimers())

test("featureOf returns the installed feature and never calls load", async () => {
  let calls = 0
  const features: ClientFeatures = { keepAlive }
  expect(await featureOf(features, "keepAlive", async () => (calls++, keepAlive))).toBe(keepAlive)
  expect(calls).toBe(0)
})

test("featureOf loads a missing feature once, installs it, and shares the load between callers", async () => {
  let calls = 0
  const features: ClientFeatures = {}
  const load = async () => (calls++, keepAlive)
  const [first, second] = await Promise.all([
    featureOf(features, "keepAlive", load),
    featureOf(features, "keepAlive", load),
  ])
  expect([first, second]).toEqual([keepAlive, keepAlive])
  expect(features.keepAlive).toBe(keepAlive)
  expect(await featureOf(features, "keepAlive", load)).toBe(keepAlive)
  expect(calls).toBe(1)
})

test("featureOf calls a load that fails with a chunk error again after CHUNK_RETRY_DELAY, as loadChunk does for a route chunk", async () => {
  jest.useFakeTimers()
  let calls = 0
  const features: ClientFeatures = {}
  const pending = featureOf(features, "keepAlive", async () => {
    if (++calls === 1) throw chunkError()
    return keepAlive
  })
  await Promise.resolve()
  await Promise.resolve()
  expect(calls).toBe(1)
  jest.advanceTimersByTime(CHUNK_RETRY_DELAY)
  expect(await pending).toBe(keepAlive)
  expect(calls).toBe(2)
  expect(features.keepAlive).toBe(keepAlive)
})

test("featureOf rejects with the second chunk error, installs nothing, and loads again on the next call", async () => {
  let calls = 0
  const features: ClientFeatures = {}
  const failing = async (): Promise<typeof keepAlive> => {
    calls++
    throw chunkError()
  }
  const error = await featureOf(features, "keepAlive", failing).catch((reason: unknown) => reason)
  expect(error).toBeInstanceOf(TypeError)
  expect((error as Error).message).toContain("Failed to fetch dynamically imported module")
  expect(calls).toBe(2)
  expect(features.keepAlive).toBeUndefined()
  expect(await featureOf(features, "keepAlive", async () => keepAlive)).toBe(keepAlive)
})

test("featureOf does not retry an error that is not a chunk error", async () => {
  let calls = 0
  const failing = async (): Promise<typeof keepAlive> => {
    calls++
    throw new TypeError("x is not a function")
  }
  await expect(featureOf({}, "keepAlive", failing)).rejects.toThrow("x is not a function")
  expect(calls).toBe(1)
})

test("asksTransition: the config or a meta value that is not a boolean asks; true and false alone do not", () => {
  expect(asksTransition({}, {})).toBe(false)
  expect(
    asksTransition(
      { pageTransition: false, layoutTransition: false },
      { pageTransition: true, layoutTransition: false },
    ),
  ).toBe(false)
  expect(asksTransition({ pageTransition: { name: "page" } }, {})).toBe(true)
  expect(asksTransition({ layoutTransition: { name: "layout" } }, { pageTransition: false })).toBe(true)
  expect(asksTransition({}, { pageTransition: { name: "slide" } })).toBe(true)
  expect(asksTransition({}, { layoutTransition: { mode: "out-in" } })).toBe(true)
  expect(asksTransition({}, { pageTransition: "fast" })).toBe(true)
})

test("asksViewTransition: the call, else meta, else app turns it on; a false call or meta turns it off; a meta value of the wrong type asks", () => {
  expect(asksViewTransition(false, undefined, undefined)).toBe(false)
  expect(asksViewTransition(true, undefined, undefined)).toBe(true)
  expect(asksViewTransition("always", undefined, undefined)).toBe(true)
  expect(asksViewTransition({ types: ["slide"] }, undefined, undefined)).toBe(true)
  expect(asksViewTransition({ enabled: false }, undefined, undefined)).toBe(false)
  expect(asksViewTransition(false, true, undefined)).toBe(true)
  expect(asksViewTransition(false, { types: ["a"] }, undefined)).toBe(true)
  expect(asksViewTransition(true, false, undefined)).toBe(false)
  expect(asksViewTransition(false, undefined, true)).toBe(true)
  expect(asksViewTransition(false, false, { types: ["a"] })).toBe(true)
  expect(asksViewTransition(true, true, false)).toBe(false)
  expect(asksViewTransition(false, "yes", undefined)).toBe(true)
})

test("asksKeepAlive: meta.keepalive, unset the app's", () => {
  expect(asksKeepAlive({}, undefined)).toBe(false)
  expect(asksKeepAlive({}, false)).toBe(false)
  expect(asksKeepAlive({}, true)).toBe(true)
  expect(asksKeepAlive({}, { max: 3 })).toBe(true)
  expect(asksKeepAlive({ keepalive: true }, false)).toBe(true)
  expect(asksKeepAlive({ keepalive: false }, true)).toBe(false)
})

test("keepAliveOf hands the adapter its outlet once, loaded with the core's feature, and loads nothing when the entry imported both", async () => {
  const outlet = { outlet: true }
  const installed: object[] = []
  const adapter = { installKeepAlive: (module: object) => void installed.push(module) }
  let loads = 0
  const load = async () => (loads++, outlet)

  const features: ClientFeatures = {}
  const [first, second] = await Promise.all([
    keepAliveOf(features, adapter, load),
    keepAliveOf(features, adapter, load),
  ])
  expect([first, second]).toEqual([keepAlive, keepAlive])
  expect(loads).toBe(1)
  expect(features.keepAliveOutlet).toBe(outlet)
  expect(installed).toEqual([outlet, outlet])

  installed.length = 0
  const imported: ClientFeatures = { keepAlive, keepAliveOutlet: outlet }
  expect(keepAliveOf(imported, adapter, load)).toBe(keepAlive)
  expect(installed).toEqual([outlet])
  expect(loads).toBe(1)
})

test("keepAliveOf loads no outlet for an adapter without installKeepAlive", async () => {
  let loads = 0
  expect(await keepAliveOf({}, {}, async () => (loads++, {}))).toBe(keepAlive)
  expect(loads).toBe(0)
})
