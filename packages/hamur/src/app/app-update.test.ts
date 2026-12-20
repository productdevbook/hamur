import { expect, test } from "bun:test"
import { createHooks } from "../hooks/index.ts"
import type { AppContext } from "./app.ts"
import {
  APP_UPDATE_OFF,
  BUILD_HEADER,
  buildHeaders,
  createAppUpdate,
  noteBuild,
  noteBuildHeader,
  reloadsOnNavigate,
  VISIBLE_CHECK_AGE,
  type AppUpdateEnvironment,
  type AppUpdateStartOptions,
} from "./app-update.ts"
import { setBuildId } from "./data.ts"
import { fetchPayloadList } from "./navigator/payload-list.ts"
import type { AppHooks } from "./hooks.ts"

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function setup(
  answer: () => Promise<Response> | Response = () => Response.json({ buildId: "new", time: 5 }),
  server = false,
) {
  const hooks = createHooks<AppHooks>()
  const updates: Array<{ buildId: string; time: number }> = []
  hooks.hook("app:update", (info) => void updates.push(info))
  const app = { hooks, ...(server ? { event: {} } : {}) } as unknown as AppContext
  const urls: Array<{ url: string; init: RequestInit }> = []
  let clock = 1000
  let interval: { run: () => void; ms: number } | undefined
  const listeners: Array<() => void> = []
  const doc = {
    visibilityState: "visible",
    addEventListener: (_type: "visibilitychange", listener: () => void) => void listeners.push(listener),
  }
  const env: AppUpdateEnvironment = {
    fetch: async (url, init) => {
      urls.push({ url, init })
      return answer()
    },
    now: () => clock,
    setInterval: (run, ms) => void (interval = { run, ms }),
    document: doc,
  }
  const options: AppUpdateStartOptions = {
    buildId: "old",
    baseURL: "/base/",
    pollInterval: 3600000,
    reloadOnNavigate: true,
  }
  const store = createAppUpdate(app)
  return {
    app,
    store,
    updates,
    urls,
    start: (given: Partial<AppUpdateStartOptions> = {}) => store.start({ ...options, ...given }, env),
    advance: (ms: number) => void (clock += ms),
    show: (state: string) => void (doc.visibilityState = state),
    interval: () => interval,
    visible: () => listeners.forEach((listener) => listener()),
  }
}

test("on the server and before start the store reads off and check resolves false without a request", async () => {
  const server = setup(undefined, true)
  expect(server.store.get()).toBe(APP_UPDATE_OFF)
  expect(await server.store.check()).toBe(false)
  const idle = setup()
  expect(await idle.store.check()).toBe(false)
  expect(idle.urls).toEqual([])
})

test("one store per app", () => {
  const { app, store } = setup()
  expect(createAppUpdate(app)).toBe(store)
})

test("a version file with another build id sets available, notifies once and calls app:update once", async () => {
  const run = setup()
  run.start()
  let notified = 0
  run.store.subscribe(() => notified++)
  expect(await run.store.check()).toBe(true)
  expect(run.urls).toEqual([{ url: "/base/_version.json", init: { cache: "no-cache" } }])
  expect(run.store.get()).toEqual({ available: true, buildId: "new", time: 5 })
  expect(run.updates).toEqual([{ buildId: "new", time: 5 }])
  expect(await run.store.check()).toBe(true)
  expect(run.urls.length).toBe(2)
  expect(notified).toBe(1)
  expect(run.updates.length).toBe(1)
})

/** A started store whose version file names each of `builds` in turn, `undefined` for a failed fetch, with what each check resolved and left. */
async function deploys(builds: Array<string | undefined>, given: Partial<AppUpdateStartOptions> = {}) {
  const left = [...builds]
  const run = setup(() => {
    const buildId = left.shift()
    if (buildId === undefined) throw new TypeError("offline")
    return Response.json({ buildId, time: buildId.charCodeAt(0) })
  })
  run.start(given)
  const seen: string[] = []
  let notified = 0
  run.store.subscribe(() => notified++)
  for (const _ of builds) seen.push(`${await run.store.check()} ${run.store.get().buildId}`)
  return { ...run, seen, notified: () => notified }
}

test("a build that follows the first update is an update too: buildId, time, the subscribers and app:update follow it", async () => {
  const run = await deploys(["b", "c"])
  expect(run.seen).toEqual(["true b", "true c"])
  expect(run.store.get()).toEqual({ available: true, buildId: "c", time: 99 })
  expect(run.updates).toEqual([
    { buildId: "b", time: 98 },
    { buildId: "c", time: 99 },
  ])
  expect(run.notified()).toBe(2)
})

test("a deploy rolled back to a build the tab knows is the state again, and app:update runs once per build", async () => {
  const run = await deploys(["b", "c", "b"])
  expect(run.seen).toEqual(["true b", "true c", "true b"])
  expect(run.store.get()).toEqual({ available: true, buildId: "b", time: 98 })
  expect(run.updates.map(({ buildId }) => buildId)).toEqual(["b", "c"])
  expect(run.notified()).toBe(3)
})

test("a deploy rolled back to the tab's own build is no update any more, and the navigator stops reloading", async () => {
  const run = await deploys(["b", "old", "old"])
  expect(run.seen).toEqual(["true b", "false undefined", "false undefined"])
  expect(run.store.get()).toBe(APP_UPDATE_OFF)
  expect(reloadsOnNavigate(run.app)).toBe(false)
  expect(run.updates).toEqual([{ buildId: "b", time: 98 }])
  expect(run.notified()).toBe(2)
  const again = await deploys(["b", "old", "b"])
  expect(again.seen).toEqual(["true b", "false undefined", "true b"])
  expect(again.updates).toHaveLength(1)
})

test("after an update a failed fetch changes nothing, and check still resolves true", async () => {
  const run = await deploys(["b", undefined])
  expect(run.seen).toEqual(["true b", "true b"])
  expect(run.notified()).toBe(1)
})

test("an app:update handler that never settles holds neither check nor the next build", async () => {
  const builds = ["b", "c"]
  const run = setup(() => Response.json({ buildId: builds.shift(), time: 1 }))
  run.app.hooks.hook("app:update", () => new Promise<void>(() => undefined))
  run.start()
  expect(await run.store.check()).toBe(true)
  expect(await run.store.check()).toBe(true)
  expect(run.store.get().buildId).toBe("c")
  expect(run.updates.map(({ buildId }) => buildId)).toEqual(["b", "c"])
})

test("a hint that arrives during a check starts one after it, unless that check found the build", async () => {
  for (const [second, requests] of [
    ["c", 2],
    ["b", 1],
  ] as const) {
    const answers: Array<(response: Response) => void> = []
    const run = setup(() => new Promise<Response>((resolve) => void answers.push(resolve)))
    run.start({ pollInterval: false })
    const first = run.store.check()
    await tick()
    noteBuild(second)
    answers[0]!(Response.json({ buildId: "b", time: 1 }))
    await first
    await tick()
    expect(run.urls.length).toBe(requests)
    answers[1]?.(Response.json({ buildId: "c", time: 2 }))
    await tick()
    expect(run.store.get().buildId).toBe(second)
  }
})

test("the interval and a hint still check after an update was found", async () => {
  const run = await deploys(["b"])
  run.interval()!.run()
  await tick()
  expect(run.urls.length).toBe(2)
  noteBuild("c")
  await tick()
  expect(run.urls.length).toBe(3)
})

test("the navigator reloads after each update, and never with reloadOnNavigate false", async () => {
  for (const reloadOnNavigate of [true, false])
    for (const builds of [["b"], ["b", "c"]])
      expect(reloadsOnNavigate((await deploys(builds, { reloadOnNavigate })).app)).toBe(reloadOnNavigate)
})

test("the tab's own build id, a non-200, a body without a buildId and a failed fetch are no update and never reject", async () => {
  for (const answer of [
    () => Response.json({ buildId: "old", time: 1 }),
    () => new Response("{}", { status: 404 }),
    () => Response.json({ time: 1 }),
    () => Response.json({ buildId: 3 }),
    () => new Response("<html>", { status: 200 }),
    () => Promise.reject(new TypeError("offline")),
  ]) {
    const run = setup(answer)
    run.start()
    expect(await run.store.check()).toBe(false)
    expect(run.store.get()).toBe(APP_UPDATE_OFF)
    expect(run.updates).toEqual([])
  }
})

test("a throw in an app:update hook is logged and check still resolves true", async () => {
  const run = setup()
  run.app.hooks.hook("app:update", () => {
    throw new Error("hook failed")
  })
  const logged: unknown[] = []
  const original = console.error
  console.error = (value: unknown) => void logged.push(value)
  try {
    run.start()
    expect(await run.store.check()).toBe(true)
    await tick()
  } finally {
    console.error = original
  }
  expect(logged.length).toBe(1)
})

test("calls that overlap share one request", async () => {
  const run = setup()
  run.start()
  const [a, b] = await Promise.all([run.store.check(), run.store.check()])
  expect([a, b, run.urls.length]).toEqual([true, true, 1])
})

test("the interval checks while the tab is visible and not while it is hidden", async () => {
  const run = setup(() => Response.json({ buildId: "old", time: 1 }))
  run.start()
  expect(run.interval()?.ms).toBe(3600000)
  run.interval()!.run()
  await tick()
  expect(run.urls.length).toBe(1)
  run.show("hidden")
  run.interval()!.run()
  await tick()
  expect(run.urls.length).toBe(1)
})

test("pollInterval false turns off the interval and the visibility check", async () => {
  const run = setup()
  run.start({ pollInterval: false })
  expect(run.interval()).toBeUndefined()
  run.advance(VISIBLE_CHECK_AGE * 2)
  run.visible()
  await tick()
  expect(run.urls).toEqual([])
})

test("becoming visible checks when the last check is 60 s old, not before", async () => {
  const run = setup(() => Response.json({ buildId: "old", time: 1 }))
  run.start()
  run.advance(VISIBLE_CHECK_AGE - 1)
  run.visible()
  await tick()
  expect(run.urls.length).toBe(0)
  run.advance(1)
  run.visible()
  await tick()
  expect(run.urls.length).toBe(1)
  run.advance(VISIBLE_CHECK_AGE - 1)
  run.visible()
  await tick()
  expect(run.urls.length).toBe(1)
  run.show("hidden")
  run.advance(VISIBLE_CHECK_AGE)
  run.visible()
  await tick()
  expect(run.urls.length).toBe(1)
})

test("an answer with another x-hamur-build starts one check per value; the tab's own value starts none", async () => {
  const run = setup(() => Response.json({ buildId: "old", time: 1 }))
  run.start()
  const answered = (build: string) => noteBuildHeader(new Response("", { headers: { [BUILD_HEADER]: build } }))
  answered("old")
  noteBuildHeader(new Response(""))
  await tick()
  expect(run.urls.length).toBe(0)
  answered("other")
  answered("other")
  await tick()
  expect(run.urls.length).toBe(1)
  answered("third")
  await tick()
  expect(run.urls.length).toBe(2)
})

test("noteBuild starts one check per build id that is not the tab's", async () => {
  const run = setup(() => Response.json({ buildId: "old", time: 1 }))
  run.start()
  noteBuild("old")
  await tick()
  expect(run.urls.length).toBe(0)
  noteBuild("other")
  noteBuild("other")
  await tick()
  expect(run.urls.length).toBe(1)
})

test("a payload list of another build starts one version check, once per build id", async () => {
  const run = setup()
  run.start()
  setBuildId("old")
  try {
    const list = (buildId: string) =>
      fetchPayloadList("/base/_payloads.json?_b=old", async () => Response.json({ buildId, paths: [], empty: ["/"] }))
    expect((await list("old")).empty).toEqual(new Set(["/"]))
    await tick()
    expect(run.urls.length).toBe(0)
    expect((await list("new")).empty).toEqual(new Set())
    await list("new")
    await tick()
    expect(run.urls.map(({ url }) => url)).toEqual(["/base/_version.json"])
    expect(run.store.get().available).toBe(true)
  } finally {
    setBuildId(undefined)
  }
})

test("a hint starts a check even with pollInterval false", async () => {
  const run = setup()
  run.start({ pollInterval: false })
  noteBuildHeader(new Response("", { headers: { [BUILD_HEADER]: "other" } }))
  await tick()
  expect(run.store.get().available).toBe(true)
})

test("the navigator reloads only with an update known and reloadOnNavigate on", async () => {
  const on = setup()
  on.start()
  expect(on.store.reloads()).toBe(false)
  expect(reloadsOnNavigate(on.app)).toBe(false)
  await on.store.check()
  expect(reloadsOnNavigate(on.app)).toBe(true)
  const off = setup()
  off.start({ reloadOnNavigate: false })
  await off.store.check()
  expect(off.store.get().available).toBe(true)
  expect(reloadsOnNavigate(off.app)).toBe(false)
  expect(reloadsOnNavigate({} as AppContext)).toBe(false)
})

test("buildHeaders carries the tab's build id, and nothing without one", () => {
  setBuildId("abc")
  expect(buildHeaders()).toEqual({ [BUILD_HEADER]: "abc" })
  setBuildId(undefined)
  expect(buildHeaders()).toEqual({})
})
