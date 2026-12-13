import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test"
import { createHooks } from "../hooks/index.ts"
import type { AppContext } from "./app.ts"
import { createAppUpdate } from "./app-update.ts"
import { setClientApp } from "./client-app.ts"
import {
  RELOAD_KEY,
  CHUNK_RETRY_DELAY,
  holdChunks,
  isChunkError,
  loadChunk,
  peekChunk,
  reserveChunkReload,
  setChunkErrors,
  type ChunkErrorInfo,
} from "./chunk.ts"
import type { AppHooks } from "./hooks.ts"
import { observeLazyImport, setLazyChunkReport } from "./lazy-chunk.ts"
import { reportLazyChunk } from "./lazy-chunk-report.ts"
import { createError } from "./error.ts"

const CHROME = "Failed to fetch dynamically imported module: http://localhost/_hamur/about-abc.js"
const chunkError = () => new TypeError(CHROME)

let store: Map<string, string>
let saved: PropertyDescriptor | undefined

function storage(overrides: Partial<Storage> = {}): void {
  Object.defineProperty(globalThis, "sessionStorage", {
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      ...overrides,
    },
    configurable: true,
    writable: true,
  })
}

beforeEach(() => {
  store = new Map()
  saved = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage")
  storage()
})
afterEach(() => {
  jest.useRealTimers()
  if (saved) Object.defineProperty(globalThis, "sessionStorage", saved)
  else delete (globalThis as { sessionStorage?: unknown }).sessionStorage
})

test("isChunkError knows the dynamic-import messages of Chrome, Firefox, Safari and a text/html answer", () => {
  for (const message of [
    CHROME,
    "error loading dynamically imported module: http://localhost/_hamur/about-abc.js",
    "Importing a module script failed.",
    'Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of "text/html".',
  ])
    expect(isChunkError(new TypeError(message))).toBe(true)
  expect(isChunkError(new TypeError("x is not a function"))).toBe(false)
  expect(isChunkError(createError({ status: 500, message: CHROME }))).toBe(false)
  expect(isChunkError(CHROME)).toBe(false)
  expect(isChunkError(undefined)).toBe(false)
})

test("loadChunk calls a loader that succeeds once", async () => {
  let calls = 0
  expect(await loadChunk(async () => ++calls)).toBe(1)
  expect(calls).toBe(1)
})

test("loadChunk calls the loader again after CHUNK_RETRY_DELAY when it fails with a chunk error", async () => {
  jest.useFakeTimers()
  let calls = 0
  const pending = loadChunk(async () => {
    if (++calls === 1) throw chunkError()
    return "ok"
  })
  await Promise.resolve()
  await Promise.resolve()
  expect(calls).toBe(1)
  jest.advanceTimersByTime(CHUNK_RETRY_DELAY - 1)
  await Promise.resolve()
  expect(calls).toBe(1)
  jest.advanceTimersByTime(1)
  expect(await pending).toBe("ok")
  expect(calls).toBe(2)
})

test("loadChunk throws the second chunk error", async () => {
  jest.useFakeTimers()
  const errors = [chunkError(), chunkError()]
  let calls = 0
  const pending = loadChunk(async () => {
    throw errors[calls++]
  })
  const settled = pending.catch((error: unknown) => error)
  await Promise.resolve()
  await Promise.resolve()
  jest.advanceTimersByTime(CHUNK_RETRY_DELAY)
  expect(await settled).toBe(errors[1])
  expect(calls).toBe(2)
})

test("loadChunk does not retry another error, nor a chunk error with retry false", async () => {
  let calls = 0
  await expect(loadChunk(async () => (calls++, Promise.reject(new TypeError("x is not a function"))))).rejects.toThrow(
    "x is not a function",
  )
  expect(calls).toBe(1)
  await expect(loadChunk(async () => (calls++, Promise.reject(chunkError())), false)).rejects.toThrow(CHROME)
  expect(calls).toBe(2)
})

describe("held chunks", () => {
  beforeEach(() => holdChunks(true))
  afterEach(() => holdChunks(false))

  test("a loader that resolved is not called again and peekChunk reads its module", async () => {
    let calls = 0
    const module = { default: "page" }
    const load = async () => (calls++, module)
    expect(peekChunk(load)).toBeUndefined()
    expect(await loadChunk(load)).toBe(module)
    expect(peekChunk(load)).toBe(module)
    expect(await loadChunk(load, false)).toBe(module)
    expect(calls).toBe(1)
    const other = async () => module
    expect(peekChunk(other)).toBeUndefined()
  })

  test("a rejection is not held, so the next call loads again", async () => {
    let calls = 0
    const load = async () => {
      if (++calls === 1) throw new TypeError("x is not a function")
      return { default: "page" }
    }
    await expect(loadChunk(load)).rejects.toThrow("x is not a function")
    expect(peekChunk(load)).toBeUndefined()
    expect(await loadChunk(load)).toEqual({ default: "page" })
    expect(calls).toBe(2)
  })

  test("a module its check throws on is not held, so the next call loads again", async () => {
    let calls = 0
    const load = async () => ({ default: ++calls === 1 ? undefined : "page" })
    const check = (module: { default?: string }) => {
      if (module.default === undefined) throw new Error("no default export")
    }
    await expect(loadChunk(load, true, check)).rejects.toThrow("no default export")
    expect(peekChunk(load)).toBeUndefined()
    expect(await loadChunk(load, true, check)).toEqual({ default: "page" })
    expect(await loadChunk(load, true, check)).toEqual({ default: "page" })
    expect(calls).toBe(2)
  })

  test("a chunk error is retried once and the module it then resolved to is held", async () => {
    jest.useFakeTimers()
    let calls = 0
    const load = async () => {
      if (++calls === 1) throw chunkError()
      return { default: "page" }
    }
    const pending = loadChunk(load)
    await Promise.resolve()
    await Promise.resolve()
    jest.advanceTimersByTime(CHUNK_RETRY_DELAY)
    expect(await pending).toEqual({ default: "page" })
    expect(await loadChunk(load)).toEqual({ default: "page" })
    expect(calls).toBe(2)
  })

  test("without holding, as in hamur dev and unit tests, every call loads", async () => {
    holdChunks(false)
    let calls = 0
    const load = async () => (calls++, { default: "page" })
    await loadChunk(load)
    await loadChunk(load)
    expect(calls).toBe(2)
    expect(peekChunk(load)).toBeUndefined()
  })
})

test("reserveChunkReload allows one reload per URL and 10 s, ignoring the hash", () => {
  const at = 1_000_000
  expect(reserveChunkReload("http://localhost/about", { now: at })).toBe(true)
  expect(JSON.parse(store.get(RELOAD_KEY)!)).toEqual({ url: "http://localhost/about", at })
  expect(reserveChunkReload("http://localhost/about", { now: at + 9_999 })).toBe(false)
  expect(reserveChunkReload("http://localhost/about#top", { now: at + 9_999 })).toBe(false)
  expect(JSON.parse(store.get(RELOAD_KEY)!)).toEqual({ url: "http://localhost/about", at })
  expect(reserveChunkReload("http://localhost/about", { now: at + 10_000 })).toBe(true)
  expect(reserveChunkReload("http://localhost/other", { now: at + 10_001 })).toBe(true)
  expect(JSON.parse(store.get(RELOAD_KEY)!)).toEqual({ url: "http://localhost/other", at: at + 10_001 })
})

test("reserveChunkReload counts a corrupt stamp as none and a stamp from the future as recent", () => {
  store.set(RELOAD_KEY, "{not json")
  expect(reserveChunkReload("http://localhost/about", { now: 5 })).toBe(true)
  store.set(RELOAD_KEY, JSON.stringify({ url: "http://localhost/about", at: 50_000 }))
  expect(reserveChunkReload("http://localhost/about", { now: 10 })).toBe(false)
})

test("reserveChunkReload does not reload when the stamp cannot be written, and reads a throwing getItem as no stamp", () => {
  storage({
    setItem: () => {
      throw new DOMException("quota", "QuotaExceededError")
    },
  })
  expect(reserveChunkReload("http://localhost/about")).toBe(false)
  storage({
    getItem: () => {
      throw new DOMException("denied", "SecurityError")
    },
  })
  expect(reserveChunkReload("http://localhost/about")).toBe(true)
  expect(store.has(RELOAD_KEY)).toBe(true)
})

describe("a lazy chunk error, by app.chunkErrors", () => {
  const href = "http://localhost/page"
  let infos: ChunkErrorInfo[]
  let reloads: number
  let checks: number
  let savedLocation: PropertyDescriptor | undefined

  beforeEach(() => {
    infos = []
    reloads = 0
    checks = 0
    const hooks = createHooks<AppHooks>()
    hooks.hook("app:chunkError", (info) => void infos.push(info))
    const app = { hooks } as unknown as AppContext
    createAppUpdate(app).start(
      { buildId: "old", baseURL: "/", pollInterval: false, reloadOnNavigate: true },
      {
        fetch: async () => (checks++, Response.json({ buildId: "old" })),
        now: () => 0,
        setInterval: () => undefined,
        document: { visibilityState: "visible", addEventListener: () => undefined },
      },
    )
    setClientApp(app)
    setLazyChunkReport(reportLazyChunk)
    savedLocation = Object.getOwnPropertyDescriptor(globalThis, "location")
    Object.defineProperty(globalThis, "location", {
      value: { href, reload: () => void reloads++, assign: () => undefined },
      configurable: true,
      writable: true,
    })
  })
  afterEach(() => {
    setClientApp(undefined)
    setLazyChunkReport(undefined)
    setChunkErrors("reload")
    if (savedLocation) Object.defineProperty(globalThis, "location", savedLocation)
    else delete (globalThis as { location?: unknown }).location
  })

  const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

  test('"reload": the caller gets the error, the hook runs once with reload false, an update check runs and nothing reloads', async () => {
    const error = chunkError()
    await expect(observeLazyImport(Promise.reject(error))).rejects.toBe(error)
    await settle()
    expect(infos).toEqual([{ error, url: href, stage: "lazy", reload: false }])
    expect(checks).toBe(1)
    expect(reloads).toBe(0)
    expect(store.has(RELOAD_KEY)).toBe(false)
  })

  test('"reload-immediate": the current URL reloads once and the stamp stops a second reload; the caller gets the error', async () => {
    setChunkErrors("reload-immediate")
    const error = chunkError()
    await expect(observeLazyImport(Promise.reject(error))).rejects.toBe(error)
    await settle()
    expect(infos.map(({ stage, reload }) => ({ stage, reload }))).toEqual([{ stage: "lazy", reload: true }])
    expect(reloads).toBe(1)
    expect(JSON.parse(store.get(RELOAD_KEY)!)).toMatchObject({ url: href })
    await expect(observeLazyImport(Promise.reject(chunkError()))).rejects.toThrow(CHROME)
    await settle()
    expect(infos.map(({ reload }) => reload)).toEqual([true, false])
    expect(reloads).toBe(1)
    expect(checks).toBe(0)
  })

  test('"manual": the hook runs with reload false, and nothing reloads or checks', async () => {
    setChunkErrors("manual")
    await expect(observeLazyImport(Promise.reject(chunkError()))).rejects.toThrow(CHROME)
    await settle()
    expect(infos.map(({ stage, reload }) => ({ stage, reload }))).toEqual([{ stage: "lazy", reload: false }])
    expect(reloads).toBe(0)
    expect(checks).toBe(0)
    expect(store.has(RELOAD_KEY)).toBe(false)
  })

  test("an error that is not a chunk error is thrown and not reported", async () => {
    await expect(observeLazyImport(Promise.reject(new TypeError("x is not a function")))).rejects.toThrow(
      "x is not a function",
    )
    await settle()
    expect(infos).toEqual([])
    expect(checks).toBe(0)
  })

  test("an import() that loadChunk runs is not reported as lazy, the retry and the navigation report it", async () => {
    jest.useFakeTimers()
    const load = () => observeLazyImport(Promise.reject(chunkError()))
    const settled = loadChunk(load).catch((error: unknown) => error)
    await Promise.resolve()
    await Promise.resolve()
    jest.advanceTimersByTime(CHUNK_RETRY_DELAY)
    expect((await settled) as Error).toBeInstanceOf(TypeError)
    jest.useRealTimers()
    await settle()
    expect(infos).toEqual([])
  })
})
