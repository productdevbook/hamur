import { expect, spyOn, test } from "bun:test"
import {
  createActionRunner,
  createFormOwner,
  keptRunners,
  linkActionRunner,
  restoredResult,
  runFunctionForm,
  type ActionOptions,
} from "./action-runner.ts"
import { fail } from "./action.ts"
import { createError } from "./error.ts"
import { setFunctionPage } from "./function-page.ts"
import { optimisticSource, pendingRuns } from "./optimistic.ts"
import { redirect } from "./redirect.ts"
import type { Handler } from "./server-function.ts"

interface Call<O> {
  input: unknown
  signal: AbortSignal
  resolve(value: O): void
  reject(error: unknown): void
  onRoutes(committed: Promise<void>): void
}

function control<I, O>() {
  const calls: Call<O>[] = []
  const fn = ((input: I, init?: { signal?: AbortSignal; onRoutes?(committed: Promise<void>): void }) =>
    new Promise<O>((resolve, reject) => {
      calls.push({ input, signal: init!.signal!, resolve, reject, onRoutes: init!.onRoutes! })
      init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason))
    })) as unknown as Handler<I, O>
  return { fn, calls }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

function runnerOf<I, O>(fn: Handler<I, O>, options: ActionOptions<O> = {}) {
  const refreshes: number[] = []
  let refresh = () => Promise.resolve()
  const runner = createActionRunner(fn, {
    options: () => options,
    refresh: () => (refreshes.push(refreshes.length), refresh()),
  })
  return { runner, refreshes, onRefresh: (next: () => Promise<void>) => (refresh = next) }
}

test("a call whose refresh is true starts loading the navigator's refresh as it is sent; refresh: false and a GET handler's call do not", async () => {
  const sent: number[] = []
  const { fn, calls } = control<string, number>()
  setFunctionPage({ loadRefresh: () => void sent.push(calls.length) })
  try {
    const posting = runnerOf(fn).runner.run("a")
    await tick()
    expect(sent).toEqual([0])
    calls[0]!.resolve(1)
    await posting
    const kept = runnerOf(fn, { refresh: false }).runner.run("b")
    await tick()
    calls[1]!.resolve(2)
    await kept
    const get = control<string, number>()
    Object.assign(get.fn, { method: "GET" })
    const reading = runnerOf(get.fn).runner.run("c")
    await tick()
    get.calls[0]!.resolve(3)
    await reading
    expect(sent).toEqual([0])
  } finally {
    setFunctionPage(undefined)
  }
})

test("state starts as initial; pending is true from run until the value arrived and the reads refreshed", async () => {
  const { fn, calls } = control<string, number>()
  const { runner, refreshes, onRefresh } = runnerOf(fn, { initial: 7 })
  let release!: () => void
  onRefresh(() => new Promise<void>((resolve) => (release = resolve)))
  expect(runner.get()).toEqual({ state: 7, pending: false, error: undefined, failure: undefined })
  const done = runner.run("a")
  expect(runner.get().pending).toBe(true)
  await tick()
  calls[0]!.resolve(1)
  await tick()
  expect(runner.get()).toEqual({ state: 1, pending: true, error: undefined, failure: undefined })
  expect(refreshes).toHaveLength(1)
  release()
  expect(await done).toBe(1)
  expect(runner.get()).toEqual({ state: 1, pending: false, error: undefined, failure: undefined })
})

test("runFunctionForm calls the function with the input, refreshes, and lands the value or the error in the linked runners of that function and app only", async () => {
  const app = {}
  const { fn, calls } = control<{ title: string }, string>()
  Object.defineProperty(fn, "id", { value: "a" })
  const { fn: other } = control<void, string>()
  Object.defineProperty(other, "id", { value: "b" })
  const mine = runnerOf(fn).runner
  const twin = runnerOf(fn).runner
  const unrelated = runnerOf(other).runner
  const elsewhere = runnerOf(fn).runner
  const stops = [
    linkActionRunner(app, "a", mine),
    linkActionRunner(app, "a", twin),
    linkActionRunner(app, "b", unrelated),
    linkActionRunner({}, "a", elsewhere),
  ]
  const refreshes: number[] = []
  const first = runFunctionForm(app, fn, { title: "x" }, new FormData(), async () => void refreshes.push(1))
  await tick()
  expect(calls.map((call) => call.input)).toEqual([{ title: "x" }])
  calls[0]!.resolve("saved")
  expect(await first).toBe(true)
  expect([mine.get().state, twin.get().state, unrelated.get().state, elsewhere.get().state]).toEqual([
    "saved",
    "saved",
    undefined,
    undefined,
  ])
  expect(refreshes).toEqual([1])
  const failing = runFunctionForm(app, fn, { title: "y" }, new FormData(), async () => {})
  await tick()
  calls[1]!.reject(createError({ status: 409, message: "Taken" }))
  expect(await failing).toBe(false)
  expect([mine.get().state, mine.get().error?.status]).toEqual(["saved", 409])
  const moved = runFunctionForm(app, fn, { title: "z" }, new FormData(), async () => {})
  await tick()
  calls[2]!.reject(redirect("/next"))
  expect(await moved).toBe(false)
  expect(mine.get().error).toBeUndefined()
  stops[0]!()
  const again = runFunctionForm(app, fn, { title: "w" }, new FormData(), async () => {})
  await tick()
  calls[3]!.resolve("later")
  await again
  expect([mine.get().state, twin.get().state]).toEqual(["saved", "later"])
})

test("a form post clears the last failure and error of its runners when its turn comes, so a redirect leaves neither", async () => {
  const app = {}
  const { fn, calls } = identified("cleared")
  const runner = createActionRunner(fn, { options: () => ({}), refresh: async () => {} })
  linkActionRunner(app, "cleared", runner)
  const post = () => runFunctionForm(app, fn, {}, new FormData(), async () => {})
  const saved = post()
  await tick()
  calls[0]!.resolve("saved")
  await saved
  const refused = post()
  const moved = post()
  await tick()
  calls[1]!.resolve(fail(400, { message: "empty" }) as never)
  await refused
  await tick()
  expect(runner.get()).toEqual({ state: "saved", pending: true, error: undefined, failure: undefined })
  calls[2]!.reject(redirect("/next"))
  expect(await moved).toBe(false)
  expect(runner.get()).toEqual({ state: "saved", pending: false, error: undefined, failure: undefined })
  const last = post()
  await tick()
  calls[3]!.resolve(fail(400, { message: "again" }) as never)
  await last
  expect(runner.get().failure?.data).toEqual({ message: "again" })
})

const identified = (id: string) => {
  const made = control<unknown, string>()
  Object.defineProperty(made.fn, "id", { value: id })
  return made
}

test("a reset() of a useAction while its form post is in flight is not undone by the post's answer", async () => {
  const app = {}
  const { fn, calls } = identified("r1")
  const hook = createActionRunner(fn, { options: () => ({ initial: "init" }), refresh: async () => {} })
  linkActionRunner(app, "r1", hook)
  const posted = runFunctionForm(app, fn, { t: 1 }, new FormData(), async () => {})
  await tick()
  hook.reset()
  calls[0]!.resolve("late")
  await posted
  expect(hook.get().state).toBe("init")
})

test("a post lands in the runners linked when it started: not in one that mounted later, not in one that was unlinked", async () => {
  const app = {}
  const { fn, calls } = identified("r2")
  const first = createActionRunner(fn, { options: () => ({}), refresh: async () => {} })
  const gone = createActionRunner(fn, { options: () => ({}), refresh: async () => {} })
  const next = createActionRunner(fn, { options: () => ({}), refresh: async () => {} })
  linkActionRunner(app, "r2", first)
  const unlink = linkActionRunner(app, "r2", gone)
  const posted = runFunctionForm(app, fn, { t: 1 }, new FormData(), async () => {})
  await tick()
  unlink()
  linkActionRunner(app, "r2", next)
  calls[0]!.reject(createError({ status: 409, message: "Taken" }))
  await posted
  expect([first.get().error?.status, gone.get().error?.status, next.get().error]).toEqual([409, 409, undefined])
})

test("the runners called below a form get its result and the others of the app do not; without one below, the runners outside any form do", async () => {
  const app = {}
  const { fn, calls } = identified("r3")
  const rows = [0, 1].map(() => ({
    owner: createFormOwner(),
    runner: createActionRunner(fn, { options: () => ({}), refresh: async () => {} }),
  }))
  const page = createActionRunner(fn, { options: () => ({}), refresh: async () => {} })
  for (const row of rows) row.owner.link("r3", row.runner)
  linkActionRunner(app, "r3", page)
  const track: Array<Promise<unknown>> = []
  const form = (row: (typeof rows)[number]) => ({
    owner: row.owner,
    track: (done: Promise<unknown>) => void track.push(done),
  })
  const first = runFunctionForm(app, fn, { row: 0 }, new FormData(), async () => {}, form(rows[0]!))
  await tick()
  calls[0]!.reject(createError({ status: 409, message: "Taken" }))
  await first
  expect([rows[0]!.runner.get().error?.status, rows[1]!.runner.get().error, page.get().error]).toEqual([
    409,
    undefined,
    undefined,
  ])
  const bare = runFunctionForm(app, fn, { row: 2 }, new FormData(), async () => {}, {
    owner: createFormOwner(),
    track: () => {},
  })
  await tick()
  calls[1]!.resolve("fine")
  await bare
  expect([page.get().state, rows[0]!.runner.get().state, rows[1]!.runner.get().state]).toEqual([
    "fine",
    undefined,
    undefined,
  ])
  expect(track).toHaveLength(1)
})

test("useAction(fn).pending is true while a Form post of the same function runs, in the runners that post lands in only, until the refresh ends", async () => {
  const app = {}
  const { fn, calls } = identified("r5")
  const rows = [0, 1].map(() => ({
    owner: createFormOwner(),
    runner: createActionRunner(fn, { options: () => ({}), refresh: async () => {} }),
  }))
  const page = createActionRunner(fn, { options: () => ({}), refresh: async () => {} })
  const seen: boolean[] = []
  page.subscribe(() => seen.push(page.get().pending))
  for (const row of rows) row.owner.link("r5", row.runner)
  linkActionRunner(app, "r5", page)
  const form = (row: (typeof rows)[number]) => ({ owner: row.owner, track: () => {} })
  let refreshed!: () => void
  const refresh = () => new Promise<void>((resolve) => (refreshed = resolve))
  const inRow = runFunctionForm(app, fn, { row: 0 }, new FormData(), refresh, form(rows[0]!))
  await tick()
  expect([rows[0]!.runner.get().pending, rows[1]!.runner.get().pending, page.get().pending]).toEqual([
    true,
    false,
    false,
  ])
  calls[0]!.resolve("ok")
  await tick()
  expect(rows[0]!.runner.get().pending).toBe(true)
  refreshed()
  expect(await inRow).toBe(true)
  expect([rows[0]!.runner.get().state, rows[0]!.runner.get().pending]).toEqual(["ok", false])

  const bare = runFunctionForm(app, fn, { row: 2 }, new FormData(), async () => {}, {
    owner: createFormOwner(),
    track: () => {},
  })
  await tick()
  expect([page.get().pending, rows[0]!.runner.get().pending]).toEqual([true, false])
  calls[1]!.reject(createError({ status: 409, message: "Taken" }))
  await bare
  expect([page.get().pending, page.get().error?.status, seen.includes(true), seen.at(-1)]).toEqual([
    false,
    409,
    true,
    false,
  ])
})

test("a hold ends with reset(), is not taken after one, and leaves the pending of the runner's own call alone", async () => {
  const app = {}
  const { fn, calls } = identified("r6")
  const hook = createActionRunner(fn, { options: () => ({}), refresh: async () => {} })
  linkActionRunner(app, "r6", hook)
  const posted = runFunctionForm(app, fn, { t: 1 }, new FormData(), async () => {})
  await tick()
  expect(hook.get().pending).toBe(true)
  hook.reset()
  expect(hook.get().pending).toBe(false)
  calls[0]!.resolve("late")
  await posted
  expect(hook.get().pending).toBe(false)

  const own = hook.run(undefined as never)
  const held = hook.hold()
  await tick()
  calls[1]!.resolve("x")
  await own
  expect(hook.get().pending).toBe(true)
  held()
  expect(hook.get().pending).toBe(false)
  hook.reset()
  expect(hook.hold(0)).toBeInstanceOf(Function)
  expect(hook.get().pending).toBe(false)
})

test('runFunctionForm resolves true for a value, "invalid" for a fail() or an error with issues, and false for a redirect or any other error', async () => {
  const app = {}
  const { fn, calls } = identified("r7")
  const post = async (finish: (call: Call<unknown>) => void) => {
    const posted = runFunctionForm(app, fn, { t: 1 }, new FormData(), async () => {})
    await tick()
    finish(calls.at(-1)!)
    return posted
  }
  expect(await post((call) => call.resolve("ok"))).toBe(true)
  expect(await post((call) => call.resolve(fail(422, { issues: [{ path: ["email"], message: "bad" }] })))).toBe(
    "invalid",
  )
  expect(await post((call) => call.resolve(fail(422, { errors: { title: "required" } })))).toBe(false)
  expect(
    await post((call) =>
      call.reject(
        createError({ status: 400, message: "Invalid", data: { issues: [{ path: ["email"], message: "bad" }] } }),
      ),
    ),
  ).toBe("invalid")
  expect(await post((call) => call.reject(createError({ status: 500, message: "boom" })))).toBe(false)
  expect(await post((call) => call.reject(redirect("/next")))).toBe(false)
})

test("two form posts of one function reach it one after another", async () => {
  const app = {}
  const { fn, calls } = control<string, string>()
  Object.defineProperty(fn, "id", { value: "c" })
  const one = runFunctionForm(app, fn, "1", new FormData(), async () => {})
  const two = runFunctionForm(app, fn, "2", new FormData(), async () => {})
  await tick()
  expect(calls.map((call) => call.input)).toEqual(["1"])
  calls[0]!.resolve("a")
  await one
  await tick()
  expect(calls.map((call) => call.input)).toEqual(["1", "2"])
  calls[1]!.resolve("b")
  expect(await two).toBe(true)
})

test("two forms of one function keep their own refresh and refresh option, whichever post waits behind the other", async () => {
  const app = {}
  const { fn, calls } = handlerOf<string, string>("two-forms")
  const refreshed: string[] = []
  const post = (name: string, refresh?: boolean) =>
    runFunctionForm(app, fn, name, new FormData(), async () => void refreshed.push(name), undefined, {
      ...(refresh === undefined ? {} : { refresh }),
    })
  const first = post("first")
  await tick()
  const silent = post("silent", false)
  const last = post("last")
  expect(calls.map((call) => call.input)).toEqual(["first"])
  calls[0]!.resolve("a")
  expect(await first).toBe(true)
  expect(refreshed).toEqual(["first"])
  await tick()
  expect(calls.map((call) => call.input)).toEqual(["first", "silent"])
  calls[1]!.resolve("b")
  expect(await silent).toBe(true)
  expect(refreshed).toEqual(["first"])
  await tick()
  expect(calls.map((call) => call.input)).toEqual(["first", "silent", "last"])
  calls[2]!.resolve("c")
  expect(await last).toBe(true)
  expect(refreshed).toEqual(["first", "last"])
})

test("nothing is kept of a function and instance once its last post ended and its last runner was unlinked", async () => {
  const app = {}
  const { fn, calls } = handlerOf<string, string>("kept")
  const refresh = () => Promise.resolve()
  const post = (input: string, instance: number) =>
    runFunctionForm(app, fn, input, new FormData(), refresh, undefined, { instance })
  const one = post("a", 1)
  const two = post("b", 1)
  const other = post("c", 2)
  await tick()
  expect(keptRunners(app).posting).toBe(2)
  calls[0]!.resolve("done")
  await one
  await tick()
  expect(keptRunners(app).posting).toBe(2)
  calls[1]!.reject(createError({ status: 409, message: "Taken" }))
  expect(await other).toBe(false)
  expect(keptRunners(app).posting).toBe(1)
  calls[2]!.resolve("done")
  expect(await two).toBe(true)
  expect(keptRunners(app).posting).toBe(0)

  const link = () => linkActionRunner(app, "kept", createActionRunner(fn, { options: () => ({}), refresh }), 1)
  const [stop, stopOther] = [link(), link()]
  stop()
  expect(keptRunners(app).linked).toBe(1)
  stopOther()
  expect(keptRunners(app).linked).toBe(0)
  const again = link()
  stopOther()
  expect(keptRunners(app).linked).toBe(1)
  again()
  expect(keptRunners(app).linked).toBe(0)
})

test("refresh: false and a failed call leave the reads alone", async () => {
  const { fn, calls } = control<void, number>()
  const { runner, refreshes } = runnerOf(fn, { refresh: false })
  const first = runner.run()
  await tick()
  calls[0]!.resolve(1)
  await first
  const failing = control<void, number>()
  const other = runnerOf(failing.fn)
  const second = other.runner.run()
  await tick()
  failing.calls[0]!.reject(createError({ status: 409, message: "Taken" }))
  await expect(second).rejects.toMatchObject({ status: 409 })
  expect(refreshes).toHaveLength(0)
  expect(other.refreshes).toHaveLength(0)
})

test("calls of one runner reach the function one after another, in order", async () => {
  const { fn, calls } = control<string, string>()
  const { runner } = runnerOf(fn)
  const results = [runner.run("a"), runner.run("b"), runner.run("c")]
  await tick()
  expect(calls.map((call) => call.input)).toEqual(["a"])
  calls[0]!.resolve("A")
  await tick()
  expect(calls.map((call) => call.input)).toEqual(["a", "b"])
  expect(runner.get().pending).toBe(true)
  calls[1]!.reject(new Error("boom"))
  await expect(results[1]).rejects.toMatchObject({ status: 500 })
  await tick()
  expect(calls.map((call) => call.input)).toEqual(["a", "b", "c"])
  expect(runner.get()).toEqual({ state: "A", pending: true, error: undefined, failure: undefined })
  calls[2]!.resolve("C")
  expect(await Promise.all([results[0], results[2]])).toEqual(["A", "C"])
  expect(runner.get()).toEqual({ state: "C", pending: false, error: undefined, failure: undefined })
})

test("an error sets error and calls onError once and keeps the last state; the next success clears it", async () => {
  const { fn, calls } = control<void, number>()
  const seen: unknown[] = []
  const { runner } = runnerOf(fn, {
    onError: (error) => void seen.push(error.status),
    onSuccess: (value) => void seen.push(value),
  })
  const first = runner.run()
  await tick()
  calls[0]!.resolve(1)
  await first
  const failed = runner.run()
  await tick()
  calls[1]!.reject(createError({ status: 422, message: "No" }))
  await expect(failed).rejects.toMatchObject({ status: 422 })
  expect(runner.get()).toMatchObject({ state: 1, pending: false, error: expect.objectContaining({ status: 422 }) })
  const again = runner.run()
  await tick()
  expect(runner.get().error).toBeUndefined()
  calls[2]!.resolve(3)
  await again
  expect(seen).toEqual([1, 422, 3])
})

test("a redirect is not an error: no error, no onError, the call rejects with the redirect", async () => {
  const { fn, calls } = control<void, number>()
  const seen: unknown[] = []
  const { runner } = runnerOf(fn, { onError: () => void seen.push("error") })
  const done = runner.run()
  await tick()
  const target = redirect("/done")
  calls[0]!.reject(target)
  await expect(done).rejects.toBe(target)
  expect(runner.get()).toEqual({ state: undefined, pending: false, error: undefined, failure: undefined })
  expect(seen).toEqual([])
})

test("reset during a call aborts it: its result never commits, onSuccess and the refresh never run, pending ends", async () => {
  const { fn, calls } = control<string, string>()
  const seen: string[] = []
  const { runner, refreshes } = runnerOf(fn, { initial: "start", onSuccess: (value) => void seen.push(value) })
  const running = runner.run("a")
  const queued = runner.run("b")
  const caught = [running, queued].map((promise) =>
    promise.then(
      () => "ok",
      (error) => (error as Error).name,
    ),
  )
  await tick()
  runner.reset()
  expect(calls[0]!.signal.aborted).toBe(true)
  expect(runner.get()).toEqual({ state: "start", pending: false, error: undefined, failure: undefined })
  expect(await Promise.all(caught)).toEqual(["AbortError", "AbortError"])
  expect(calls).toHaveLength(1)
  expect(seen).toEqual([])
  expect(refreshes).toHaveLength(0)
  expect(runner.get()).toEqual({ state: "start", pending: false, error: undefined, failure: undefined })
})

test("a call after reset runs and commits, and the aborted one before it does not overwrite it", async () => {
  const { fn, calls } = control<string, string>()
  const { runner } = runnerOf(fn)
  const old = runner.run("old").catch(() => undefined)
  await tick()
  runner.reset()
  const next = runner.run("new")
  await old
  await tick()
  expect(calls.map((call) => call.input)).toEqual(["old", "new"])
  calls[1]!.resolve("NEW")
  expect(await next).toBe("NEW")
  calls[0]!.resolve("OLD")
  await tick()
  expect(runner.get()).toEqual({ state: "NEW", pending: false, error: undefined, failure: undefined })
})

test("a function that ignores the abort and resolves after reset does not commit", async () => {
  const resolvers: Array<(value: string) => void> = []
  const fn = ((_input: unknown) => new Promise<string>((resolve) => resolvers.push(resolve))) as unknown as Handler<
    void,
    string
  >
  const seen: string[] = []
  const { runner, refreshes } = runnerOf(fn, { onSuccess: (value) => void seen.push(value) })
  const running = runner.run()
  await tick()
  runner.reset()
  resolvers[0]!("late")
  expect(await running).toBe("late")
  expect(runner.get()).toEqual({ state: undefined, pending: false, error: undefined, failure: undefined })
  expect(seen).toEqual([])
  expect(refreshes).toHaveLength(0)
})

test("subscribers hear every change, an unsubscribed one nothing; get() is stable between changes", async () => {
  const { fn, calls } = control<void, number>()
  const { runner } = runnerOf(fn)
  let heard = 0
  const stop = runner.subscribe(() => void heard++)
  const snapshot = runner.get()
  expect(runner.get()).toBe(snapshot)
  const done = runner.run()
  await tick()
  calls[0]!.resolve(1)
  await done
  expect(heard).toBe(3)
  stop()
  runner.reset()
  expect(heard).toBe(3)
})

test("a throwing callback is logged and does not fail the call or skip the refresh", async () => {
  const { fn, calls } = control<void, number>()
  const logged = spyOn(console, "error").mockImplementation(() => {})
  try {
    const { runner, refreshes } = runnerOf(fn, {
      onSuccess() {
        throw new Error("callback")
      },
    })
    const done = runner.run()
    await tick()
    calls[0]!.resolve(5)
    expect(await done).toBe(5)
    expect(refreshes).toHaveLength(1)
    expect(runner.get()).toEqual({ state: 5, pending: false, error: undefined, failure: undefined })
    expect(logged).toHaveBeenCalledTimes(1)
  } finally {
    logged.mockRestore()
  }
})

test("a refresh that rejects is logged; the call still resolves and pending ends", async () => {
  const { fn, calls } = control<void, number>()
  const logged = spyOn(console, "error").mockImplementation(() => {})
  try {
    const { runner, onRefresh } = runnerOf(fn)
    onRefresh(() => Promise.reject(new Error("refresh")))
    const done = runner.run()
    await tick()
    calls[0]!.resolve(2)
    expect(await done).toBe(2)
    expect(runner.get().pending).toBe(false)
  } finally {
    logged.mockRestore()
  }
})

test("a runner starts from the restored value or error, and reset goes back to initial, not to the restored result", async () => {
  const { fn } = control<void, number>()
  const withValue = createActionRunner(fn, {
    options: () => ({ initial: 0 }),
    refresh: () => Promise.resolve(),
    restored: { state: 7 },
  })
  expect(withValue.get()).toEqual({ state: 7, pending: false, error: undefined, failure: undefined })
  withValue.reset()
  expect(withValue.get().state).toBe(0)
  const error = createError({ status: 422, message: "No" })
  const withError = createActionRunner(fn, {
    options: () => ({ initial: 1 }),
    refresh: () => Promise.resolve(),
    restored: { error },
  })
  expect(withError.get()).toEqual({ state: 1, pending: false, error, failure: undefined })
})

test("options are read on each call, so a new callback needs no new runner", async () => {
  const { fn, calls } = control<void, number>()
  const seen: string[] = []
  let options: ActionOptions<number> = { onSuccess: () => void seen.push("one") }
  const runner = createActionRunner(fn, { options: () => options, refresh: () => Promise.resolve() })
  const first = runner.run()
  await tick()
  options = { onSuccess: () => void seen.push("two") }
  calls[0]!.resolve(1)
  await first
  expect(seen).toEqual(["two"])
})

test("a GET handler refreshes nothing unless refresh is set; a POST handler refreshes unless it is false", async () => {
  const handler = (method: "GET" | "POST") => Object.assign(async () => "v", { id: "f", url: "/f", method }) as never
  const run = async (method: "GET" | "POST", options: { refresh?: boolean }) => {
    let refreshed = 0
    const runner = createActionRunner<undefined, string>(handler(method), {
      options: () => options,
      refresh: async () => void refreshed++,
    })
    await runner.run()
    return refreshed
  }
  expect([
    await run("GET", {}),
    await run("GET", { refresh: true }),
    await run("POST", {}),
    await run("POST", { refresh: false }),
  ]).toEqual([0, 1, 1, 0])
})

test("pending stays true until the refresh ended", async () => {
  let release!: () => void
  const refresh = () => new Promise<void>((resolve) => (release = resolve))
  const runner = createActionRunner<undefined, string>(
    Object.assign(async () => "v", { id: "f", url: "/f", method: "POST" }) as never,
    { options: () => ({}), refresh },
  )
  const done = runner.run()
  await Bun.sleep(0)
  expect([runner.get().state, runner.get().pending]).toEqual(["v", true])
  release()
  await done
  expect(runner.get().pending).toBe(false)
})

test("runFunctionForm honours the form's refresh", async () => {
  const app = {}
  let refreshed = 0
  const fn = Object.assign(async () => "v", { id: "form-refresh", url: "/f", method: "POST" }) as never
  await runFunctionForm(app, fn, undefined as never, new FormData(), async () => void refreshed++, undefined, {
    refresh: false,
  })
  expect(refreshed).toBe(0)
  await runFunctionForm(app, fn, undefined as never, new FormData(), async () => void refreshed++)
  expect(refreshed).toBe(1)
})

test("runFunctionForm keys a post by (id, instance): only that instance's runners get it, below a form and outside any, and restoring matches", async () => {
  const { fn: bare, calls } = control<string, string>()
  const fn = Object.assign(bare, { id: "x" }) as Handler<string, string>
  const app = {}
  const refresh = () => Promise.resolve()
  const outside = {
    row: createActionRunner(fn, { options: () => ({}), refresh }),
    other: createActionRunner(fn, { options: () => ({}), refresh }),
    plain: createActionRunner(fn, { options: () => ({}), refresh }),
  }
  linkActionRunner(app, "x", outside.row, 1)
  linkActionRunner(app, "x", outside.other, "2")
  linkActionRunner(app, "x", outside.plain)
  const first = runFunctionForm(app, fn, "a", new FormData(), refresh, undefined, { instance: 1 })
  const second = runFunctionForm(app, fn, "b", new FormData(), refresh, undefined, { instance: "2" })
  await tick()
  expect(calls.map(({ input }) => input)).toEqual(["a", "b"])
  calls[0]!.resolve("one")
  await first
  expect([outside.row.get().state, outside.other.get().state, outside.plain.get().state]).toEqual([
    "one",
    undefined,
    undefined,
  ])
  calls[1]!.resolve("two")
  await second
  expect([outside.row.get().state, outside.other.get().state, outside.plain.get().state]).toEqual([
    "one",
    "two",
    undefined,
  ])

  const owner = createFormOwner()
  const own = {
    row: createActionRunner(fn, { options: () => ({}), refresh }),
    other: createActionRunner(fn, { options: () => ({}), refresh }),
  }
  owner.link("x", own.row, "1")
  owner.link("x", own.other, 2)
  expect([owner.runners("x", 1), owner.runners("x", "2"), owner.runners("x")]).toEqual([[own.row], [own.other], []])
  const below = runFunctionForm(app, fn, "c", new FormData(), refresh, { owner, track() {} }, { instance: 1 })
  await tick()
  calls[2]!.resolve("three")
  await below
  expect([own.row.get().state, own.other.get().state, outside.row.get().state]).toEqual(["three", undefined, "one"])

  const state = { id: "x", instance: "1", value: "kept" }
  expect([restoredResult(state, "x", 1)?.state, restoredResult(state, "x", 2), restoredResult(state, "x")]).toEqual([
    "kept",
    undefined,
    undefined,
  ])
})

const handlerOf = <I, O>(id = "save") => {
  const { fn, calls } = control<I, O>()
  return { fn: Object.assign(fn, { id, url: `/_hamur/fn/${id}`, method: "POST" as const }), calls }
}

test("pendingRuns lists useAction and Form runs, oldest first, a queued one too, each with its input and FormData", async () => {
  const app = {}
  const { fn, calls } = handlerOf<{ title: string }, string>()
  const row = createActionRunner(fn, {
    app,
    instance: 7,
    options: () => ({ refresh: false }),
    refresh: () => Promise.resolve(),
  })
  expect(pendingRuns(app)).toEqual([])
  const before = pendingRuns(app)
  void row.run({ title: "one" })
  expect(pendingRuns(app)).not.toBe(before)
  void row.run({ title: "two" })
  const formData = new FormData()
  void runFunctionForm(app, fn, { title: "three" }, formData, () => Promise.resolve())
  expect(pendingRuns(app)).toEqual([
    { fn, instance: 7, input: { title: "one" } },
    { fn, instance: 7, input: { title: "two" } },
    { fn, input: { title: "three" }, formData },
  ])
  await tick()
  expect(calls).toHaveLength(2)
})

test("a run stays through its refresh, and leaves at once on a failure or an error", async () => {
  const app = {}
  const { fn, calls } = handlerOf<string, unknown>()
  let refreshed!: () => void
  const runner = createActionRunner(fn, {
    app,
    options: () => ({}),
    refresh: () => new Promise<void>((resolve) => (refreshed = resolve)),
  })

  const ok = runner.run("a")
  await tick()
  calls[0]!.resolve("value")
  await tick()
  expect(pendingRuns(app)).toHaveLength(1)
  refreshed()
  await ok
  await tick()
  expect(pendingRuns(app)).toEqual([])

  const failed = runner.run("b")
  await tick()
  calls[1]!.resolve(fail(422, { reason: "no" }))
  await failed
  await tick()
  expect(pendingRuns(app)).toEqual([])

  const thrown = runner.run("c")
  await tick()
  calls[2]!.reject(createError({ status: 500, message: "boom" }))
  await thrown.catch(() => {})
  await tick()
  expect(pendingRuns(app)).toEqual([])
})

test("reset() ends the running and the waiting runs at once; a redirect ends its run", async () => {
  const app = {}
  const { fn, calls } = handlerOf<string, string>()
  const runner = createActionRunner(fn, { app, options: () => ({}), refresh: () => Promise.resolve() })
  void runner.run("a").catch(() => {})
  void runner.run("b").catch(() => {})
  expect(pendingRuns(app)).toHaveLength(2)
  runner.reset()
  expect(pendingRuns(app)).toEqual([])
  await tick()
  const moved = runner.run("c")
  await tick()
  calls.at(-1)!.reject(redirect("/x"))
  await moved.catch(() => {})
  await tick()
  expect(pendingRuns(app)).toEqual([])
})

test("optimisticSource keeps the runs oldest first, the same array until they change, and tells on a change", async () => {
  const app = {}
  const { fn } = handlerOf<string, string>()
  const runner = createActionRunner(fn, { app, options: () => ({}), refresh: () => Promise.resolve() })
  const heard: string[] = []
  const source = optimisticSource(app)
  const stop = source.subscribe(() => heard.push("change"))
  const empty = source.get()
  expect(empty).toEqual([])
  expect(source.get()).toBe(empty)

  void runner.run("a").catch(() => {})
  const list = source.get()
  expect(list.map((entry) => entry.input)).toEqual(["a"])
  expect(source.get()).toBe(list)
  expect(heard).toEqual(["change"])
  stop()
  runner.reset()
  expect(heard).toHaveLength(1)
  expect(optimisticSource(null).get()).toEqual([])
})
