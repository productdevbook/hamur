import { expect, test } from "bun:test"
import { createFormStatus, IDLE_FORM_STATUS } from "./form-status.ts"

test("idle until a post is tracked; then pending with the data the form handed over and the action", async () => {
  const status = createFormStatus()
  const data = new FormData()
  expect(status.get()).toBe(IDLE_FORM_STATUS)
  status.submitted(data)
  expect(status.get()).toBe(IDLE_FORM_STATUS)
  const done = Promise.resolve()
  status.track(done, "/todos")
  expect(status.get()).toEqual({ pending: true, data, action: "/todos" })
  const same = status.get()
  expect(status.get()).toBe(same)
  await done
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(status.get()).toBe(IDLE_FORM_STATUS)
})

test("a tracked form post (Form action={fn}) is pending with the form's data and the function's url until it settles, failure included, and subscribers hear both changes", async () => {
  const status = createFormStatus()
  const data = new FormData()
  status.submitted(data)
  let heard = 0
  status.subscribe(() => void heard++)
  let settle!: (ok: boolean) => void
  const done = new Promise<boolean>((resolve) => (settle = resolve))
  status.track(done, "/_hamur/fn/abc")
  expect(status.get()).toEqual({ pending: true, data, action: "/_hamur/fn/abc" })
  const second = Promise.reject(new Error("x"))
  status.track(second, "/_hamur/fn/abc")
  await second.catch(() => {})
  await Promise.resolve()
  expect(status.get().pending).toBe(true)
  settle(true)
  await done
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(status.get()).toBe(IDLE_FORM_STATUS)
  expect(heard).toBe(4)
})

test("the store drops the FormData when the last running post settles", async () => {
  const status = createFormStatus()
  status.submitted(new FormData())
  const done = Promise.resolve()
  status.track(done, "/todos")
  await done
  await new Promise((resolve) => setTimeout(resolve, 0))
  status.track(new Promise(() => {}), "/todos")
  expect(status.get().data).toBeNull()
})

test("subscribe stops when unsubscribed", () => {
  const status = createFormStatus()
  let heard = 0
  const stop = status.subscribe(() => void heard++)
  status.track(new Promise(() => {}), "/a")
  stop()
  status.track(new Promise(() => {}), "/b")
  expect(heard).toBe(1)
})
