import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test"

interface Calls {
  registered: Array<[string, { scope: string }]>
  looked: string[]
  unregistered: number
}

const saved = new Map<string, PropertyDescriptor | undefined>()
let loads: Array<() => void> = []
let calls: Calls

function install(options: {
  readyState: string
  payload?: string
  worker?: boolean
  register?: () => Promise<unknown>
  registration?: boolean
}): void {
  calls = { registered: [], looked: [], unregistered: 0 }
  const worker = {
    register: (url: string, init: { scope: string }) => {
      calls.registered.push([url, init])
      return options.register ? options.register() : Promise.resolve({})
    },
    getRegistration: (scope: string) => {
      calls.looked.push(scope)
      return Promise.resolve(
        options.registration === false ? undefined : { unregister: () => void (calls.unregistered += 1) },
      )
    },
  }
  const fakes: Record<string, unknown> = {
    navigator: options.worker === false ? {} : { serviceWorker: worker },
    document: {
      readyState: options.readyState,
      getElementById: (id: string) =>
        id === "__hamur_payload" && options.payload !== undefined ? { textContent: options.payload } : null,
    },
    addEventListener: (type: string, listener: () => void) => void (type === "load" && loads.push(listener)),
  }
  for (const [key, value] of Object.entries(fakes)) {
    if (!saved.has(key)) saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
  }
}

const run = async (mode = "register", base = "/") => {
  mock.module("#hamur/config", () => ({ app: { baseURL: base }, serviceWorker: mode }))
  await import(`./register-sw.ts?case=${crypto.randomUUID()}`)
  await Bun.sleep(0)
}

beforeEach(() => {
  loads = []
})

afterEach(() => {
  for (const [key, descriptor] of saved) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete (globalThis as Record<string, unknown>)[key]
  }
  saved.clear()
})

test("registers <baseURL>sw.js with the scope <baseURL> once the document's load event fired, and not before", async () => {
  install({ readyState: "loading" })
  await run("register", "/app/")
  expect(calls.registered).toEqual([])
  expect(loads).toHaveLength(1)
  loads[0]!()
  expect(calls.registered).toEqual([["/app/sw.js", { scope: "/app/" }]])
})

test("registers at once when the document is complete, and waits for no load event", async () => {
  install({ readyState: "complete" })
  await run()
  expect(calls.registered).toEqual([["/sw.js", { scope: "/" }]])
  expect(loads).toHaveLength(0)
})

test("takes the base from the payload before app.baseURL", async () => {
  install({ readyState: "complete", payload: '{"route":"x","baseURL":"/moved"}' })
  await run("register", "/app/")
  expect(calls.registered).toEqual([["/moved/sw.js", { scope: "/moved/" }]])
})

test("uses app.baseURL when the payload is missing, unreadable or has no base", async () => {
  for (const payload of [undefined, "not json", '{"route":"x"}']) {
    install({ readyState: "complete", ...(payload === undefined ? {} : { payload }) })
    await run("register", "/app/")
    expect(calls.registered, String(payload)).toEqual([["/app/sw.js", { scope: "/app/" }]])
  }
})

test('removes the registration of <baseURL> under "unregister" and registers nothing', async () => {
  install({ readyState: "complete" })
  await run("unregister", "/app/")
  expect(calls.registered).toEqual([])
  expect(calls.looked).toEqual(["/app/"])
  expect(calls.unregistered).toBe(1)
})

test('under "unregister" with no registration there is nothing to remove', async () => {
  install({ readyState: "complete", registration: false })
  await run("unregister")
  expect(calls.unregistered).toBe(0)
})

test("logs a rejection once, with its message", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    install({ readyState: "complete", register: () => Promise.reject(new Error("blocked")) })
    await run()
    expect(warn.mock.calls).toEqual([["[hamur] the service worker did not register: blocked"]])
  } finally {
    warn.mockRestore()
  }
})

test("does nothing without navigator.serviceWorker", async () => {
  install({ readyState: "complete", worker: false })
  await run()
  expect(calls.registered).toEqual([])
  install({ readyState: "complete", worker: false })
  await run("unregister")
  expect(calls.looked).toEqual([])
})
