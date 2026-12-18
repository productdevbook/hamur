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
  const lines: string[] = []
  const errors: string[] = []
  const hook = { posts: 0, send }
  const rebuild = createRebuild({
    url: () => url,
    storage: () =>
      ({
        getItem: async (key: string) => kept.get(key) ?? null,
        setItem: async (key: string, value: unknown) => void kept.set(key, value),
        removeItem: async (key: string) => void kept.delete(key),
      }) as never,
    log: () => ({
      warn: (message) => void lines.push(message),
      error: (error, message) => {
        errors.push(Bun.inspect(error))
        lines.push(message)
      },
    }),
    send: async () => {
      hook.posts++
      return hook.send()
    },
  })
  const publish = async () => {
    await rebuild.ask()
    await rebuild.post()
  }
  return { rebuild, publish, hook, kept, lines, errors }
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
  expect(run.kept.size).toBe(0)
  expect(run.lines.slice(0, 3)).toEqual([failed("1 minute"), failed("2 minutes"), failed("4 minutes")])
  const gaveUp = "cms: gave up on the rebuild hook after 24 hours; the next publish posts it again"
  expect(run.lines.filter((line) => line === gaveUp)).toEqual([gaveUp])
  expect(run.lines.at(-1)).toBe(gaveUp)
  expect(run.errors.at(-1)).toContain("hooks.test answered 500")
  await run.publish()
  expect([run.lines.at(-1), run.kept.size]).toEqual([failed("1 minute"), 1])
})

test("publishes while the hook is down owe one post, and one during the wait posts at once", async () => {
  const { rebuild, publish, hook, kept, lines } = rebuildTo(answered(503))
  await publish()
  await publish()
  expect([hook.posts, kept.size, lines]).toEqual([2, 1, [failed("1 minute"), failed("1 minute")]])
  hook.send = answered(200)
  await rebuild.post()
  expect(hook.posts).toBe(2)
  setSystemTime(START + MINUTE)
  await rebuild.post()
  await rebuild.post()
  expect([hook.posts, kept.size]).toEqual([3, 0])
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
    expect([run.lines, run.kept.size]).toEqual([[`cms: the rebuild hook at hooks.test ${line}`], 0])
    expect(await minutesOfPosts(run, 1)).toEqual([])
  }
})

test("a publish while the hook is posted keeps its mark, and a sweep meanwhile posts nothing", async () => {
  for (const status of [200, 303, 500]) {
    const { rebuild, publish, hook, kept } = rebuildTo(async () => {
      await rebuild.post()
      await rebuild.ask()
      return answered(status)()
    })
    await publish()
    expect([hook.posts, kept.size]).toEqual([1, 1])
    hook.send = answered(200)
    await rebuild.post()
    expect([hook.posts, kept.size]).toEqual([2, 0])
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
    storage: () => ({ getItem: down, setItem: down, removeItem: down }) as never,
    log: () => ({ warn: () => {}, error: (_error, message) => void lines.push(message) }),
    send: async () => (posts++, new Response()),
  })
  await rebuild.ask()
  await rebuild.post()
  expect([posts, lines]).toEqual([1, ["cms: the rebuild of the static site could not be asked for"]])
})

test("a publish whose mark an older post clears between its read and its delete is still posted", async () => {
  const { rebuild, publish, hook, kept } = rebuildTo(answered(200))
  const remove = kept.delete.bind(kept)
  kept.delete = (key) => {
    kept.delete = remove
    racing = rebuild.ask().then(() => {
      remove(key)
    })
    return true
  }
  let racing: Promise<void> | undefined
  await publish()
  await racing
  expect([hook.posts, kept.size]).toEqual([1, 0])
  await rebuild.post()
  expect([hook.posts, kept.size]).toEqual([2, 0])
  await rebuild.post()
  expect(hook.posts).toBe(2)
})
