import { describe, expect, test } from "bun:test"
import { clearState, createState, defineState, stateArguments } from "./state.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

describe("createState", () => {
  test("same key returns the same value and init runs once", () => {
    const state = createState()
    let calls = 0
    const a = state.use("user", () => (calls++, { name: "ada" }))
    const b = state.use("user", () => (calls++, { name: "other" }))
    expect(b).toBe(a)
    expect(calls).toBe(1)
    expect(state.use("n", 3)).toBe(3)
  })

  test("set notifies only on change and unsubscribe stops it", () => {
    const state = createState()
    const seen: unknown[] = []
    const off = state.subscribe("n", (v) => seen.push(v))
    state.set("n", 1)
    state.set("n", 1)
    state.set("n", 2)
    off()
    state.set("n", 3)
    expect(seen).toEqual([1, 2])
    expect(state.get("n")).toBe(3)
  })

  test("dump round-trips through the payload serializer into a restored store", () => {
    const server = createState()
    server.set("when", new Date(0))
    server.set("tags", new Set(["a"]))
    server.set("missing", undefined)
    const client = createState(parse(stringify(server.dump(), "state")) as Record<string, unknown>)
    expect(client.get("when")).toEqual(new Date(0))
    expect(client.get("tags")).toEqual(new Set(["a"]))
    expect(client.has("missing")).toBe(true)
    expect(client.use("when", () => new Date(1))).toEqual(new Date(0))
  })

  test("a __proto__ key stays an own key", () => {
    const state = createState(JSON.parse('{"__proto__":1}'))
    expect(Object.keys(state.dump())).toEqual(["__proto__"])
  })

  test("parallel requests do not see each other's state", async () => {
    const render = async (id: string, delay: number) => {
      const state = createState()
      state.use("who", id)
      await Bun.sleep(delay)
      state.set("seen", state.get("who"))
      return state.dump()
    }
    const [a, b] = await Promise.all([render("a", 20), render("b", 1)])
    expect(a).toEqual({ who: "a", seen: "a" })
    expect(b).toEqual({ who: "b", seen: "b" })
  })

  test("clearState puts a key back to its init value and notifies", () => {
    const app = { state: createState() }
    app.state.use("count", () => 0)
    app.state.set("count", 5)
    const seen: unknown[] = []
    app.state.subscribe("count", (v) => seen.push(v))
    clearState(app, "count")
    expect(app.state.use("count", () => 0)).toBe(0)
    expect(seen).toEqual([0])
  })

  test("a function init runs again on reset and a value init is restored", () => {
    const app = { state: createState() }
    let calls = 0
    app.state.use("list", () => [++calls])
    app.state.use("n", 7)
    app.state.set("n", 1)
    clearState(app)
    expect(app.state.get("list")).toEqual([2])
    expect(app.state.get("n")).toBe(7)
  })

  test("reset false reads undefined and a predicate matches only its keys", () => {
    const app = { state: createState() }
    app.state.use("a", 1)
    app.state.use("b", 2)
    app.state.use("user:1", 3)
    clearState(app, "a", { reset: false })
    expect(app.state.get("a")).toBeUndefined()
    app.state.set("b", 20)
    app.state.set("user:1", 30)
    clearState(app, (key) => key.startsWith("user:"))
    expect(app.state.get("b")).toBe(20)
    expect(app.state.get("user:1")).toBe(3)
  })

  test("a key restored from the payload resets to the init the first use gave", () => {
    const app = { state: createState({ count: 9 }) }
    app.state.use("count", () => 0)
    clearState(app, ["count"])
    expect(app.state.get("count")).toBe(0)
  })

  test("a missing key stays missing and a key without init resets to undefined", () => {
    const app = { state: createState({ seed: 1 }) }
    clearState(app, "absent")
    expect(app.state.has("absent")).toBe(false)
    clearState(app, "seed")
    expect(app.state.get("seed")).toBeUndefined()
  })

  test("clearState on one request's state leaves a concurrent request alone", async () => {
    const make = (id: string) => {
      const app = { state: createState() }
      app.state.use("who", id)
      return app
    }
    const a = make("a")
    const b = make("b")
    a.state.set("who", "changed")
    b.state.set("who", "changed")
    await Promise.all([Bun.sleep(5).then(() => clearState(a, "who")), Bun.sleep(1)])
    expect(a.state.get("who")).toBe("a")
    expect(b.state.get("who")).toBe("changed")
  })
})

test("a defineState key's init runs once, for the first reader; clearState resets to it", () => {
  let calls = 0
  const user = defineState<{ name: string } | null>("user", () => (calls++, null))
  const state = createState()
  for (let reader = 0; reader < 2; reader++) {
    const { key, init } = stateArguments([user])
    state.use(key, init)
  }
  expect(calls).toBe(1)
  expect(Object.keys(state.dump())).toEqual(["user"])
  state.set("user", { name: "Ada" })
  clearState({ state }, "user")
  expect(state.get("user")).toBeNull()
  expect(Object.isFrozen(user)).toBe(true)
})

test("clearState takes a defineState key, alone or in a list with strings", () => {
  const user = defineState("user", () => "init")
  const state = createState({ user: "Ada", other: 1, kept: 2 })
  state.use("user", user.init)
  clearState({ state }, user)
  expect(state.get("user")).toBe("init")
  state.set("user", "Ada")
  clearState({ state }, [user, "other"], { reset: false })
  expect(state.dump()).toEqual({ user: undefined, other: undefined, kept: 2 })
})

describe("stateArguments", () => {
  test("the key is the string the call gives, with the second argument as init", () => {
    expect(stateArguments(["name", "Ada"])).toEqual({ key: "name", init: "Ada" })
    expect(stateArguments(["hello"])).toEqual({ key: "hello", init: undefined })
  })

  test("a defineState key is the key and its init, and a second argument is not read", () => {
    const init = () => null
    const user = defineState("user", init)
    expect(stateArguments([user])).toEqual({ key: "user", init })
    expect(stateArguments([user, () => 1])).toEqual({ key: "user", init })
    expect(stateArguments([defineState("count")])).toEqual({ key: "count", init: undefined })
  })

  test("a call without a key throws and names both keyed forms", () => {
    const message = diagnostic(
      "HAMUR_E3070",
      'useState() needs a key: useState("name", init) or useState(defineState("name", init))',
    )
    expect(() => stateArguments([() => 1])).toThrow(message)
    expect(() => stateArguments([0])).toThrow(message)
    expect(() => stateArguments([])).toThrow(message)
    expect(() => stateArguments([{ [Symbol.for("hamur.key")]: "$s00000000" }])).toThrow(message)
  })
})
