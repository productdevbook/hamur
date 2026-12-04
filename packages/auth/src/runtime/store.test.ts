import { afterEach, expect, spyOn, test } from "bun:test"
import { createAppContext, type AppContext } from "../../../hamur/src/app/app.ts"
import { createHead } from "../../../hamur/src/app/head.ts"
import { createState } from "../../../hamur/src/app/state.ts"
import { authStore } from "./store.ts"

const appWith = (modulePayload: Record<string, unknown>): AppContext =>
  createAppContext({ state: createState(), config: { public: {} }, head: createHead(), modulePayload })

const answer = (status: number, body?: unknown) => async () =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })

afterEach(() => {
  ;(globalThis.fetch as { mockRestore?: () => void }).mockRestore?.()
})

test("a fetch() that answers 500 after a logged-in state keeps that state and rejects", async () => {
  const store = authStore(appWith({ auth: { session: { user: { name: "ada" } } } }))
  const before = store.get()
  expect(before).toMatchObject({ ready: true, loggedIn: true, user: { name: "ada" } })
  spyOn(globalThis, "fetch").mockImplementation(answer(500, { message: "Server Error" }) as never)
  await expect(store.fetch()).rejects.toThrow()
  expect(store.get()).toBe(before)
})

test("a store that was not ready stays not ready when fetch() fails, and becomes ready when it answers", async () => {
  const store = authStore(appWith({}))
  spyOn(globalThis, "fetch").mockImplementation((() => Promise.reject(new TypeError("Failed to fetch"))) as never)
  await expect(store.fetch()).rejects.toThrow()
  expect(store.get()).toMatchObject({ ready: false, loggedIn: false, user: null })
  ;(globalThis.fetch as unknown as { mockImplementation(fn: unknown): void }).mockImplementation(
    answer(200, { user: { name: "ada" } }),
  )
  await store.fetch()
  expect(store.get()).toMatchObject({ ready: true, loggedIn: true, user: { name: "ada" } })
})
