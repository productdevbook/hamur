import { afterEach, beforeEach, expect, setSystemTime, test } from "bun:test"
import { createRebuild } from "./rebuild.ts"

const HOOK = "https://hooks.test/t0ken?key=s3cret"
const START = 1_800_000_000_000
const MINUTE = 60_000
beforeEach(() => void setSystemTime(START))
afterEach(() => void setSystemTime())

const answered = (status: number) => async () => new Response(null, { status, headers: { location: "/t0ken" } })

function rebuildTo(send: () => Promise<Response>, url = HOOK) {
  const kept = new Map<string, unknown>()
  const expires = new Map<string, number>()
  const live = (key: string) => {
    if ((expires.get(key) ?? Infinity) <= Date.now()) {
      kept.delete(key)
      expires.delete(key)
    }
    return kept.get(key)
  }
  const expiring = (key: string, options?: { ttl?: number }) => {
    if (options?.ttl) expires.set(key, Date.now() + options.ttl * 1000)
  }
  const storage = {
    getItem: async (key: string) => live(key),
    setItem: async (key: string, value: unknown, options?: { ttl?: number }) => {
      kept.set(key, value)
      expiring(key, options)
    },
    increment: async (key: string, by = 1, options?: { ttl?: number }) => {
      const before = live(key) as number | undefined
      if (before === undefined) expiring(key, options)
      kept.set(key, (before ?? 0) + by)
      return (before ?? 0) + by
    },
  }
  const lines: string[] = []
  const errors: string[] = []
  const hook = { posts: 0, send }
  const instance = () =>
    createRebuild({
      url: () => url,
      storage: () => storage as never,
      log: () => ({
        warn: (message) => void lines.push(message),
        error: (...args: unknown[]) => {
          if (args.length > 1) errors.push(Bun.inspect(args[0]))
          lines.push(String(args.at(-1)))
        },
      }),
      send: async () => {
        hook.posts++
        return hook.send()
      },
    })
  const rebuild = instance()
  const publish = async () => {
    await rebuild.ask()
    await rebuild.post()
  }
  return { rebuild, instance, publish, hook, storage, lines, errors }
}

const failed = (wait: string) => `cms: the rebuild hook failed; cms:due posts it again in ${wait}`

test("what a failed post logs holds neither the path nor the query of the hook", async () => {
  const { publish, lines, errors } = rebuildTo(async () => {
    throw Object.assign(new Error(`Unable to connect to ${HOOK}`), { code: "ConnectionRefused", path: HOOK })
  })
  await publish()
  expect(lines).toEqual([failed("1 minute")])
  expect(errors[0]).toContain("hooks.test: the request failed (ConnectionRefused)")
  expect(errors[0]).not.toMatch(/t0ken|s3cret/)
})

test("a hook from the environment that is not https is not posted, and its value is not logged", async () => {
  for (const url of ["http://hooks.test/t0ken", "t0ken"]) {
    const { publish, hook, errors } = rebuildTo(answered(200), url)
    await publish()
    expect(hook.posts).toBe(0)
    expect(errors[0]).toContain("cms.rebuildHook must be an https URL")
    expect(errors[0]).not.toContain("t0ken")
  }
})

/** Posts once a minute, as the sweep does, up to `hours` and gives the minute of every post. */
async function minutesOfPosts({ rebuild, hook }: ReturnType<typeof rebuildTo>, hours: number) {
  const minutes: number[] = []
  for (let minute = 1; minute <= hours * 60; minute++) {
    setSystemTime(START + minute * MINUTE)
    const before = hook.posts
    await rebuild.post()
    if (hook.posts > before) minutes.push(minute)
  }
  return minutes
}

test("a hook that fails is posted again after 1, 2, 4 and so on up to 60 minutes, and given up after 24 hours; a publish starts over", async () => {
  const run = rebuildTo(answered(500))
  await run.publish()
  const minutes = await minutesOfPosts(run, 30)
  expect(minutes.slice(0, 8)).toEqual([1, 3, 7, 15, 31, 63, 123, 183])
  expect(minutes.at(-1)).toBeLessThan(24 * 60)
  expect(run.lines.slice(0, 3)).toEqual([failed("1 minute"), failed("2 minutes"), failed("4 minutes")])
  const gaveUp = "cms: gave up on the rebuild hook after 24 hours; the next publish posts it again"
  expect(run.lines.filter((line) => line === gaveUp)).toEqual([gaveUp])
  expect(run.lines.at(-1)).toBe(gaveUp)
  expect(run.errors.at(-1)).toContain("hooks.test answered 500")
  await run.publish()
  expect(run.lines.at(-1)).toBe(failed("1 minute"))
  const posts = run.hook.posts
  setSystemTime(Date.now() + MINUTE)
  await run.rebuild.post()
  expect(run.hook.posts).toBe(posts + 1)
})

test("publishes while the hook is down owe one post, and one during the wait posts at once", async () => {
  const { rebuild, publish, hook, lines } = rebuildTo(answered(503))
  await publish()
  await publish()
  expect([hook.posts, lines]).toEqual([2, [failed("1 minute"), failed("1 minute")]])
  hook.send = answered(200)
  await rebuild.post()
  expect(hook.posts).toBe(2)
  setSystemTime(START + MINUTE)
  await rebuild.post()
  await rebuild.post()
  setSystemTime(START + 61 * MINUTE)
  await rebuild.post()
  expect(hook.posts).toBe(3)
})

test("a hook that redirects, and one that does not answer in time, are logged and not posted again", async () => {
  const late = Object.assign(new Error("The operation timed out."), { name: "TimeoutError" })
  for (const [send, line] of [
    [
      answered(303),
      "answered 303, a redirect, which is not followed; set cms.rebuildHook to the URL that starts the build",
    ],
    [
      () => Promise.reject(late),
      "did not answer in 10 s; the build has most likely started, so it is not posted again",
    ],
  ] as Array<[() => Promise<Response>, string]>) {
    const run = rebuildTo(send)
    await run.publish()
    expect(run.lines).toEqual([`cms: the rebuild hook at hooks.test ${line}`])
    expect(await minutesOfPosts(run, 2)).toEqual([])
  }
})

test("a publish while the hook is posted keeps its mark, and a sweep meanwhile posts nothing", async () => {
  for (const status of [200, 303, 500]) {
    const { rebuild, publish, hook } = rebuildTo(async () => {
      await rebuild.post()
      await rebuild.ask()
      return answered(status)()
    })
    await publish()
    expect(hook.posts).toBe(1)
    hook.send = answered(200)
    await rebuild.post()
    setSystemTime(Date.now() + 61 * MINUTE)
    await rebuild.post()
    expect(hook.posts).toBe(2)
  }
})

test("storage that does not keep the mark is logged, and the publish still posts once", async () => {
  const lines: string[] = []
  let posts = 0
  const down = async () => {
    throw new Error("the storage is down")
  }
  const rebuild = createRebuild({
    url: () => HOOK,
    storage: () => ({ getItem: down, setItem: down, increment: down }) as never,
    log: () => ({ warn: () => {}, error: (...args: unknown[]) => void lines.push(String(args.at(-1))) }),
    send: async () => (posts++, new Response()),
  })
  await rebuild.ask()
  await rebuild.post()
  expect([posts, lines]).toEqual([1, ["cms: the rebuild of the static site could not be asked for"]])
})

test("of two instances one posts a mark, whichever of them the publish or the sweep runs on", async () => {
  const { rebuild, instance, hook } = rebuildTo(answered(200))
  const other = instance()
  await rebuild.ask()
  await other.ask()
  await other.post()
  for (let minute = 0; minute < 3; minute++) {
    await Promise.all([rebuild.post(), other.post()])
    setSystemTime(Date.now() + MINUTE)
  }
  expect(hook.posts).toBe(1)
})

test("a publish while an older mark is about to be posted again waits 1 minute from its own failed post", async () => {
  const run = rebuildTo(answered(500))
  const { publish, instance, hook, storage } = run
  await publish()
  expect((await minutesOfPosts(run, 2)).at(-1)).toBe(63)
  setSystemTime(START + 123 * MINUTE)
  const sweeping = instance()
  const { getItem } = storage
  storage.getItem = async (key) => {
    const value = await getItem(key)
    if (key === "cms:rebuild") {
      storage.getItem = getItem
      await publish()
    }
    return value
  }
  await sweeping.post()
  const posts = hook.posts
  setSystemTime(START + 124 * MINUTE)
  await sweeping.post()
  expect(hook.posts).toBe(posts + 1)
})

test("two instances that try one mark at once post it once, and a mark that is done is not posted again", async () => {
  for (const status of [200, 303]) {
    const { rebuild, instance, hook } = rebuildTo(answered(status))
    const other = instance()
    await rebuild.ask()
    await Promise.all([rebuild.post(), other.post()])
    expect(hook.posts).toBe(1)
    for (const minutes of [1, 61, 24 * 60]) {
      setSystemTime(START + minutes * MINUTE)
      await Promise.all([rebuild.post(), other.post()])
    }
    expect(hook.posts).toBe(1)
    setSystemTime(START)
  }
})

test("a newer mark whose post failed is posted again when the older post ends after it, whatever that came to", async () => {
  for (const status of [200, 303, 500]) {
    const { rebuild, instance, publish, hook } = rebuildTo(answered(503))
    const answer = Promise.withResolvers<Response>()
    const reached = Promise.withResolvers<void>()
    const other = instance()
    hook.send = () => {
      reached.resolve()
      return answer.promise
    }
    await other.ask()
    const older = other.post()
    await reached.promise
    hook.send = answered(503)
    await publish()
    expect(hook.posts).toBe(2)
    answer.resolve(await answered(status)())
    await older
    hook.send = answered(200)
    await other.post()
    expect(hook.posts).toBe(2)
    setSystemTime(START + MINUTE)
    await other.post()
    await rebuild.post()
    expect(hook.posts).toBe(3)
    setSystemTime(START)
  }
})

test("a mark that failed and is due again past its 24 hours is given up without a post, and a new publish posts at once", async () => {
  const { rebuild, publish, hook, lines } = rebuildTo(answered(500))
  await publish()
  setSystemTime(START + (24 * 60 + 30) * MINUTE)
  await rebuild.post()
  await rebuild.post()
  const gaveUp = "cms: gave up on the rebuild hook after 24 hours; the next publish posts it again"
  expect([hook.posts, lines]).toEqual([1, [failed("1 minute"), gaveUp]])
  await publish()
  expect(hook.posts).toBe(2)
})

test("a mark that was never posted is given up past its 24 hours, also when they end as its post begins", async () => {
  const gaveUp = "cms: gave up on the rebuild hook after 24 hours; the next publish posts it again"
  for (const late of [false, true]) {
    setSystemTime(START)
    const { rebuild, publish, hook, storage, lines } = rebuildTo(answered(200))
    await rebuild.ask()
    setSystemTime(START + (24 * 60 + (late ? -1 : 30)) * MINUTE)
    const { increment } = storage
    storage.increment = async (...args) => {
      const count = await increment(...args)
      if (late) setSystemTime(Date.now() + 2 * MINUTE)
      return count
    }
    await rebuild.post()
    await rebuild.post()
    expect([late, hook.posts, lines]).toEqual([late, 0, [gaveUp]])
    storage.increment = increment
    await publish()
    expect(hook.posts).toBe(1)
  }
})

test("a mark that is kept after one that was not is posted once", async () => {
  const { rebuild, hook, storage } = rebuildTo(answered(200))
  const { setItem } = storage
  storage.setItem = () => Promise.reject(new Error("the storage is down"))
  await rebuild.ask()
  storage.setItem = setItem
  await rebuild.ask()
  await rebuild.post()
  await rebuild.post()
  expect(hook.posts).toBe(1)
})
