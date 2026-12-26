import { describe, expect, test } from "bun:test"
import { createAppContext, type AppContext } from "./app.ts"
import { clearState, createState } from "./state.ts"
import { runMiddleware } from "./middleware.ts"
import { callOnce, onceKeys } from "./once.ts"
import { commitOnceNavigation, restoreOnce } from "./once-context.ts"
import { createHead } from "./head.ts"
import { parse, stringify } from "../shared/serialize.ts"

const appOf = (): AppContext => createAppContext({ state: createState(), config: { public: {} }, head: createHead() })

const route = { name: "r", path: "/", matched: [], meta: {} } as never

async function navigate(app: AppContext, step = async () => {}) {
  const once = {}
  await runMiddleware(
    [{ name: "global", load: async () => ({ default: step }) }],
    [],
    route,
    {} as never,
    { app } as never,
    undefined,
    once,
  )
  commitOnceNavigation(app, once)
  await app.hooks.callHook("page:start", route, { action: "push" })
}

describe("callOnce", () => {
  test("runs once in SSR, is written to payload.once and runs zero times during hydration", async () => {
    let calls = 0
    const server = appOf()
    await callOnce(server, "seed", () => void calls++)
    await callOnce(server, "seed", () => void calls++)
    expect(calls).toBe(1)
    const payload = parse(stringify({ once: onceKeys(server) }, "payload")) as { once: string[] }
    expect(payload.once).toEqual(["seed"])

    const client = appOf()
    restoreOnce(client, payload.once)
    await client.hooks.callHook("page:start", route)
    await callOnce(client, "seed", () => void calls++)
    await client.hooks.callHook("app:mounted", client)
    await callOnce(client, "seed", () => void calls++)
    expect(calls).toBe(1)
  })

  test("a key the server did not run runs on its first client call and is then done", async () => {
    let calls = 0
    const client = appOf()
    restoreOnce(client, ["other"])
    await callOnce(client, "late", () => void calls++)
    await callOnce(client, "late", () => void calls++)
    expect(calls).toBe(1)
  })

  test("two calls with one key in one render run once and share the promise", async () => {
    let calls = 0
    const app = appOf()
    const fn = async () => {
      calls++
      await Bun.sleep(5)
    }
    const a = callOnce(app, "k", fn)
    const b = callOnce(app, "k", fn)
    expect(b).toBe(a)
    await Promise.all([a, b])
    expect(calls).toBe(1)
  })

  test("a rejection is the caller's and leaves the key not done; a synchronous throw rejects too", async () => {
    let calls = 0
    const app = appOf()
    await expect(callOnce(app, "k", async () => (calls++, Promise.reject(new Error("boom"))))).rejects.toThrow("boom")
    expect(onceKeys(app)).toEqual([])
    await expect(
      callOnce(app, "s", () => {
        throw new Error("sync")
      }),
    ).rejects.toThrow("sync")
    await callOnce(app, "k", () => void calls++)
    await callOnce(app, "k", () => void calls++)
    expect(calls).toBe(2)
    expect(onceKeys(app)).toEqual(["k"])
    await callOnce(app, "s", () => void calls++)
    expect(calls).toBe(3)
  })

  test("navigation mode runs once per navigation, not on a refresh, and again after the next navigation", async () => {
    let calls = 0
    const client = appOf()
    restoreOnce(client, [])
    await client.hooks.callHook("page:start", route)
    await callOnce(client, "n", () => void calls++, { mode: "navigation" })
    await callOnce(client, "n", () => void calls++, { mode: "navigation" })
    expect(calls).toBe(1)
    await client.hooks.callHook("page:start", route, { refresh: true })
    await callOnce(client, "n", () => void calls++, { mode: "navigation" })
    expect(calls).toBe(1)
    await navigate(client)
    await callOnce(client, "n", () => void calls++, { mode: "navigation" })
    expect(calls).toBe(2)
  })

  test("navigation mode: the server's run covers hydration and the first navigation runs it again", async () => {
    let calls = 0
    const client = appOf()
    restoreOnce(client, ["n"])
    await client.hooks.callHook("page:start", route)
    await callOnce(client, "n", () => void calls++, { mode: "navigation" })
    await client.hooks.callHook("app:mounted", client)
    expect(calls).toBe(0)
    await navigate(client)
    await callOnce(client, "n", () => void calls++, { mode: "navigation" })
    expect(calls).toBe(1)
  })

  test("a navigation superseded before its page renders runs the key once, for the navigation that renders", async () => {
    let calls = 0
    const client = appOf()
    await navigate(client)
    await navigate(client)
    await callOnce(client, "n", () => void calls++, { mode: "navigation" })
    expect(calls).toBe(1)
  })

  test("once keys are not state: clearState and the state dump never see them", async () => {
    const app = appOf()
    await callOnce(app, "k", () => {})
    expect(app.state.dump()).toEqual({})
    clearState(app)
    expect(onceKeys(app)).toEqual(["k"])
  })

  test("concurrent requests do not share keys", async () => {
    const calls: string[] = []
    const run = async (id: string, delay: number) => {
      const app = appOf()
      await callOnce(app, "k", async () => {
        await Bun.sleep(delay)
        calls.push(id)
      })
      return onceKeys(app)
    }
    const [a, b] = await Promise.all([run("a", 15), run("b", 1)])
    expect(calls.sort()).toEqual(["a", "b"])
    expect(a).toEqual(["k"])
    expect(b).toEqual(["k"])
  })

  test("a payload.once value that is not a list is ignored", async () => {
    let calls = 0
    const client = appOf()
    restoreOnce(client, "k")
    await callOnce(client, "k", () => void calls++)
    expect(calls).toBe(1)
  })
})

test("middleware and page share a navigation key for each destination", async () => {
  const client = appOf()
  const calls: string[] = []
  const run = (source: string) => callOnce(client, "seed", () => void calls.push(source), { mode: "navigation" })
  for (const name of ["first", "second"]) {
    await navigate(client, () => run(name))
    await run("page")
  }
  expect(calls).toEqual(["first", "second"])
})

test("an older navigation neither shares its pending work nor completes the new key", async () => {
  const app = appOf()
  const gate = Promise.withResolvers<void>()
  const mode = { mode: "navigation" } as const
  const first = callOnce(app, "a", () => gate.promise, mode)
  const other = callOnce(app, "b", () => gate.promise, mode)
  await navigate(app)
  const second = callOnce(app, "a", () => {}, mode)
  gate.resolve()
  await Promise.all([first, other, second])
  expect(first).not.toBe(second)
  expect(onceKeys(app)).toEqual(["a"])
})

test("the first call after mount keeps server render keys and starts new navigation keys", async () => {
  const app = appOf()
  restoreOnce(app, ["rendered", "visited"])
  await app.hooks.callHook("app:mounted", app)
  const calls: string[] = []
  await callOnce(app, "rendered", () => void calls.push("render"))
  await callOnce(app, "visited", () => void calls.push("navigation"), { mode: "navigation" })
  expect(calls).toEqual(["navigation"])
})
