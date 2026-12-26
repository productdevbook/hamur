import { expect, spyOn, test } from "bun:test"
import { HamurError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import {
  MAX_PRESENCE_TEXT,
  presence,
  PRESENCE_ANSWER,
  PRESENCE_EXPIRY,
  PRESENCE_REFRESH,
  presenceMembers,
  PresenceTopics,
  readPresence,
  type PresenceDelay,
  type PresenceMember,
} from "./presence.ts"

const FULL = 'presence("room:1") has 1000 members, its limit; the join is refused'
const ids = (list: PresenceMember[] | undefined) => list?.map((member) => member.id)

const IDLE = Symbol("idle")

/** Reads `lists`; `idle()` says no list waits, and keeps the read it started for the next `next()`. */
function watch(stop: AbortController, lists: AsyncIterator<PresenceMember[]>) {
  let started: Promise<IteratorResult<PresenceMember[]>> | undefined
  const take = () => {
    const result = started ?? lists.next()
    started = undefined
    return result
  }
  return {
    stop,
    result: take,
    next: async () => ids((await take()).value),
    idle: async () => {
      started ??= lists.next()
      return (await Promise.race([started, Bun.sleep(5).then(() => IDLE)])) === IDLE
    },
  }
}

function join(topic: string, member: PresenceMember) {
  const stop = new AbortController()
  return watch(stop, presence(topic, member, { signal: stop.signal })[Symbol.asyncIterator]())
}

test("the list is sorted by id and yielded at once; two tabs of one user count once and the user leaves with the last tab", async () => {
  const bob = join("room:a", { id: "bob" })
  expect(await bob.next()).toEqual(["bob"])
  const ada = join("room:a", { id: "ada", data: { tab: 1 } })
  expect(await ada.next()).toEqual(["ada", "bob"])
  expect(await bob.next()).toEqual(["ada", "bob"])
  const adaAgain = join("room:a", { id: "ada", data: { tab: 1 } })
  expect(await adaAgain.next()).toEqual(["ada", "bob"])
  expect(await bob.idle()).toBe(true)
  adaAgain.stop.abort()
  expect(await adaAgain.result()).toEqual({ done: true, value: undefined })
  ada.stop.abort()
  expect(await bob.next()).toEqual(["bob"])
  bob.stop.abort()
  expect(await bob.result()).toEqual({ done: true, value: undefined })
})

test("a second tab with other data shows its data while it is held; a for await that breaks leaves", async () => {
  const watcher = join("room:b", { id: "zed" })
  expect(await watcher.next()).toEqual(["zed"])
  const first = join("room:b", { id: "ada", data: "first" })
  const second: PresenceMember = { id: "ada", data: "second" }
  const lists = presence("room:b", second, { signal: new AbortController().signal })
  for await (const list of lists) {
    expect(list).toEqual([{ id: "ada", data: "second" }, { id: "zed" }])
    break
  }
  const after: PresenceMember[] | undefined = (await watcher.result()).value
  expect(after?.find((member) => member.id === "ada")).toEqual({ id: "ada", data: "first" })
  first.stop.abort()
  expect(await watcher.next()).toEqual(["zed"])
  watcher.stop.abort()
})

test("a slow reader gets the latest list, never a backlog; a signal aborted before the call joins nothing", async () => {
  const slow = join("room:c", { id: "a" })
  const others = ["b", "c", "d"].map((id) => join("room:c", { id }))
  expect(await slow.next()).toEqual(["a", "b", "c", "d"])
  expect(await slow.idle()).toBe(true)
  const gone = presence("room:c", { id: "x" }, { signal: AbortSignal.abort() })[Symbol.asyncIterator]()
  expect(await gone.next()).toEqual({ done: true, value: undefined })
  expect(await slow.idle()).toBe(true)
  for (const other of others) other.stop.abort()
  expect(await slow.next()).toEqual(["a", "c", "d"])
  expect(await slow.next()).toEqual(["a"])
  slow.stop.abort()
})

test("a topic holds 1000 members; one more id is refused with a 503, a held id still joins, and a leave makes room", async () => {
  const members = Array.from({ length: 1000 }, (_, i) => join("room:1", { id: `m${String(i).padStart(4, "0")}` }))
  let error: unknown
  try {
    presence("room:1", { id: "late" }, { signal: new AbortController().signal })
  } catch (thrown) {
    error = thrown
  }
  expect(error).toBeInstanceOf(HamurError)
  expect((error as HamurError).status).toBe(503)
  expect((error as HamurError).message).toBe(FULL)
  const again = join("room:1", { id: "m0000" })
  expect((await again.next())?.length).toBe(1000)
  again.stop.abort()
  members[0]!.stop.abort()
  const late = join("room:1", { id: "late" })
  const list = await late.next()
  expect(list?.length).toBe(1000)
  expect(list).toContain("late")
  late.stop.abort()
  for (const member of members) member.stop.abort()
})

test("a join whose member would make the members here more than 16 MiB of JSON, or is not JSON, is refused at the call", async () => {
  const TOO_LARGE = `presence("room:big") members must encode as JSON of at most ${MAX_PRESENCE_TEXT} characters; the join is refused`
  const signal = new AbortController().signal
  expect(() => presence("room:big", { id: "a", data: "x".repeat(MAX_PRESENCE_TEXT) }, { signal })).toThrow(
    new TypeError(TOO_LARGE),
  )
  const big = join("room:big", { id: "a", data: "x".repeat(MAX_PRESENCE_TEXT - 100) })
  expect(await big.next()).toEqual(["a"])
  expect(() => presence("room:big", { id: "b", data: "x".repeat(200) }, { signal })).toThrow(new TypeError(TOO_LARGE))
  expect(() => presence("room:big", { id: "b", data: 1n }, { signal })).toThrow(new TypeError(TOO_LARGE))
  const small = join("room:big", { id: "b" })
  expect(await small.next()).toEqual(["a", "b"])
  small.stop.abort()
  big.stop.abort()
})

test("a leave that throws still ends the waiting reads", async () => {
  const lists = readPresence(new AbortController().signal, () => () => {
    throw new Error("the request is over")
  })
  const waiting = lists.next()
  expect(() => lists.return!()).toThrow("the request is over")
  expect(await waiting).toEqual({ done: true, value: undefined })
})

test("the topic rule throws at the call", () => {
  expect(() => presence("", { id: "a" }, { signal: new AbortController().signal })).toThrow(
    new DiagnosticError("HAMUR_E2365", "WebSocket topic must be a non-empty string of at most 256 characters"),
  )
})

/** A clock that runs the timers `delay` set when `advance` passes their time. */
function fakeClock() {
  let now = 0
  let timers: Array<{ at: number; run: () => void }> = []
  const delay: PresenceDelay = (ms, run) => {
    const timer = { at: now + ms, run }
    timers.push(timer)
    return () => void (timers = timers.filter((one) => one !== timer))
  }
  const advance = (ms: number) => {
    const until = now + ms
    for (;;) {
      const due = timers.filter((timer) => timer.at <= until).sort((a, b) => a.at - b.at)[0]
      if (!due) break
      timers = timers.filter((timer) => timer !== due)
      now = due.at
      due.run()
    }
    now = until
  }
  return { delay, advance }
}

/** Instances linked as `server.pubsub` links them: each one's messages reach every other live instance that listens, in order. */
function cluster(names: string[], delay: PresenceDelay) {
  const listening = new Set<string>()
  const dead = new Set<string>()
  const sent: Array<[from: string, topic: string, members: string[], sync: boolean]> = []
  const instances = new Map(names.map((name) => [name, new PresenceTopics(delay)]))
  for (const [name, topics] of instances)
    topics.setRelay({
      send(topic, members, sync) {
        if (dead.has(name)) return undefined
        sent.push([name, topic, members.map((member) => member.id), sync])
        for (const [other, peer] of instances)
          if (other !== name && !dead.has(other)) peer.receive(name, topic, members, sync)
        return Promise.resolve(names.filter((other) => other !== name && listening.has(`${other} ${topic}`)).length)
      },
      use(topic, used) {
        if (!used) return void listening.delete(`${name} ${topic}`)
        listening.add(`${name} ${topic}`)
        topics.ready(topic)
      },
    })
  return { instances, dead, sent }
}

function member(topics: PresenceTopics, topic: string, id: string) {
  const stop = new AbortController()
  return watch(
    stop,
    readPresence(stop.signal, (push) => topics.join(topic, { id }, push)),
  )
}

test("across instances the lists merge once per id; a joining instance asks the others, who answer at once", async () => {
  const clock = fakeClock()
  const { instances, sent } = cluster(["a", "b"], clock.delay)
  const ada = member(instances.get("a")!, "room", "ada")
  expect(await ada.next()).toEqual(["ada"])
  const bob = member(instances.get("b")!, "room", "bob")
  const adaOnB = member(instances.get("b")!, "room", "ada")
  expect(await bob.next()).toEqual(["ada", "bob"])
  expect(await adaOnB.next()).toEqual(["ada", "bob"])
  expect(await ada.next()).toEqual(["ada", "bob"])
  expect(sent.slice(0, 3)).toEqual([
    ["a", "room", ["ada"], true],
    ["b", "room", ["bob"], true],
    ["a", "room", ["ada"], false],
  ])
  bob.stop.abort()
  expect(await ada.next()).toEqual(["ada"])
  adaOnB.stop.abort()
  expect(await ada.idle()).toBe(true)
  expect(sent.at(-1)).toEqual(["b", "room", [], false])
  ada.stop.abort()
})

test("every 15 s each instance refreshes its members; a killed instance's members leave 45 s after its last refresh (fake clock)", async () => {
  const clock = fakeClock()
  const { instances, dead, sent } = cluster(["a", "b"], clock.delay)
  const ada = member(instances.get("a")!, "room", "ada")
  const bob = member(instances.get("b")!, "room", "bob")
  expect(await ada.next()).toEqual(["ada", "bob"])
  expect(await bob.next()).toEqual(["ada", "bob"])
  const before = sent.length
  clock.advance(PRESENCE_REFRESH)
  expect(sent.slice(before).map(([from, , members]) => [from, members])).toEqual([
    ["a", ["ada"]],
    ["b", ["bob"]],
  ])
  clock.advance(PRESENCE_EXPIRY)
  expect(await ada.idle()).toBe(true)
  dead.add("b")
  clock.advance(PRESENCE_EXPIRY - 1)
  expect(await ada.idle()).toBe(true)
  clock.advance(1)
  expect(await ada.next()).toEqual(["ada"])
  ada.stop.abort()
  bob.stop.abort()
})

test("a relay removed drops the other instances' members; leaving the last member stops the refresh", async () => {
  const clock = fakeClock()
  const { instances, sent } = cluster(["a", "b"], clock.delay)
  const ada = member(instances.get("a")!, "room", "ada")
  const bob = member(instances.get("b")!, "room", "bob")
  expect(await ada.next()).toEqual(["ada", "bob"])
  instances.get("a")!.setRelay(undefined)
  expect(await ada.next()).toEqual(["ada"])
  ada.stop.abort()
  bob.stop.abort()
  expect(instances.get("a")!.size).toBe(0)
  expect(instances.get("b")!.size).toBe(0)
  const before = sent.length
  clock.advance(PRESENCE_REFRESH * 4)
  expect(sent.length).toBe(before)
})

test("presenceMembers reads the list without joining it", async () => {
  expect(await presenceMembers("room:read")).toEqual([])
  const ada = join("room:read", { id: "ada", data: { field: "title" } })
  expect(await ada.next()).toEqual(["ada"])
  expect(await presenceMembers("room:read")).toEqual([{ id: "ada", data: { field: "title" } }])
  expect(await ada.idle()).toBe(true)
  ada.stop.abort()
  expect(await presenceMembers("room:read")).toEqual([])
  await expect(presenceMembers("")).rejects.toThrow(
    "WebSocket topic must be a non-empty string of at most 256 characters",
  )
})

test("a reader with no member here asks the other instances, shows in no list and stops listening", async () => {
  const clock = fakeClock()
  const { instances, sent } = cluster(["a", "b"], clock.delay)
  const [a, b] = [instances.get("a")!, instances.get("b")!]
  expect(await b.members("room")).toEqual([])
  const ada = member(a, "room", "ada")
  expect(await ada.next()).toEqual(["ada"])
  expect(ids(await b.members("room"))).toEqual(["ada"])
  expect(await ada.idle()).toBe(true)
  expect(b.size).toBe(0)
  const before = sent.length
  expect(ids(await a.members("room"))).toEqual(["ada"])
  expect(sent.length).toBe(before)
  ada.stop.abort()
})

test("a reader waits for an instance that does not answer 500 ms at most (fake clock)", async () => {
  const clock = fakeClock()
  const { instances, dead } = cluster(["a", "b", "c"], clock.delay)
  const ada = member(instances.get("a")!, "room", "ada")
  const eve = member(instances.get("c")!, "room", "eve")
  expect(await ada.next()).toEqual(["ada", "eve"])
  dead.add("c")
  let read: PresenceMember[] | undefined
  const reading = instances
    .get("b")!
    .members("room")
    .then((list) => (read = list))
  clock.advance(PRESENCE_ANSWER - 1)
  await Bun.sleep(1)
  expect(read).toBeUndefined()
  clock.advance(1)
  expect(ids(await reading)).toEqual(["ada"])
  ada.stop.abort()
  eve.stop.abort()
})

function syncingRoom() {
  const clock = fakeClock()
  const topics = new PresenceTopics(clock.delay)
  const count = Promise.withResolvers<number | undefined>()
  topics.setRelay({ use: () => {}, send: () => count.promise })
  const leave = topics.join("room", { id: "ada" }, () => {})
  topics.ready("room")
  const recorded = (instance: string, members: PresenceMember[] = []) => {
    const add = spyOn(Set.prototype, "add")
    try {
      topics.receive(instance, "room", members, false)
      return add.mock.calls.some(([id]) => id === instance)
    } finally {
      add.mockRestore()
    }
  }
  return { clock, topics, count, recorded, leave }
}

test("a joined topic records instance ids only while counting distinct answers to a sync", async () => {
  const { topics, count, recorded, leave } = syncingRoom()
  topics.receive("a", "room", [], false)
  topics.receive("a", "room", [], false)
  count.resolve(2)
  await count.promise
  expect(recorded("b")).toBe(true)
  expect(recorded("c")).toBe(false)
  leave()
})

test("without a relay count the reader waits for its timeout but the topic keeps no reply ids", async () => {
  const { clock, topics, count, recorded, leave } = syncingRoom()
  count.resolve(undefined)
  await count.promise
  const reading = topics.members("room")
  expect(await Promise.race([reading, IDLE])).toBe(IDLE)
  expect(recorded("a", [{ id: "bob" }])).toBe(false)
  clock.advance(PRESENCE_ANSWER)
  expect(ids(await reading)).toEqual(["ada", "bob"])
  leave()
})

test("a late relay count cannot make readers wait again after a timeout", async () => {
  const { clock, topics, count, leave } = syncingRoom()
  const first = topics.members("room")
  clock.advance(PRESENCE_ANSWER)
  expect(ids(await first)).toEqual(["ada"])
  count.resolve(1)
  await count.promise
  expect(await Promise.race([topics.members("room"), IDLE])).toEqual([{ id: "ada" }])
  leave()
})

test("a refresh keeps an instance's place, so an id two others hold keeps its data", () => {
  const topics = new PresenceTopics(fakeClock().delay)
  const lists: PresenceMember[][] = []
  const leave = topics.join("room", { id: "bob" }, (list) => void lists.push(list))
  topics.receive("b", "room", [{ id: "ada", data: "b" }], false)
  topics.receive("c", "room", [{ id: "ada", data: "c" }], false)
  topics.receive("b", "room", [{ id: "ada", data: "b" }], false)
  expect(lists.at(-1)).toEqual([{ id: "ada", data: "b" }, { id: "bob" }])
  expect(lists).toHaveLength(2)
  leave()
})
