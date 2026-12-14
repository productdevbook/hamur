import { afterEach, expect, spyOn, test } from "bun:test"
import { stringify } from "../shared/serialize.ts"
import { can, mergeDecisions, noteCall, notePrincipal, PRINCIPAL_HEADER } from "./authz.ts"
import { $fetch } from "./fetch.ts"
import { serverFunctionStub } from "./server-function-call.ts"

const ada = 'User::"ada"'
const eve = 'User::"eve"'
const doc = (id: string) => ({ type: "Document", id })
const allow = (principal: string | null, id: string, decision: 0 | 1 = 1) => ({
  principal,
  decisions: { [`Document::"${id}"`]: { update: decision } },
})
const acts = (principal: string) =>
  new Response(null, { headers: { [PRINCIPAL_HEADER]: encodeURIComponent(principal) } })

const realFetch = globalThis.fetch
afterEach(() => void (globalThis.fetch = realFetch))

test("can reads the merged decisions, and those of another principal replace them all", () => {
  mergeDecisions(allow(ada, "1"))
  mergeDecisions(allow(ada, "2"))
  expect([can("update", doc("1")), can("update", doc("2"))]).toEqual([true, true])
  mergeDecisions(allow(ada, "2", 0))
  expect([can("update", doc("1")), can("update", doc("2"))]).toEqual([true, false])
  mergeDecisions(allow(eve, "3"))
  expect(["1", "2", "3"].map((id) => can("update", doc(id)))).toEqual([false, false, true])
})

test("an answer that names another principal drops the decisions, and a call sent before it brings none back", () => {
  mergeDecisions(allow(ada, "1"))
  const slow = noteCall()
  notePrincipal(new Response(null), noteCall())
  expect(can("update", doc("1"))).toBe(true)
  notePrincipal(acts(ada), noteCall())
  expect(can("update", doc("1"))).toBe(true)
  notePrincipal(acts(""), noteCall())
  expect(can("update", doc("1"))).toBe(false)
  mergeDecisions(allow(ada, "1"), slow)
  expect(can("update", doc("1"))).toBe(false)
  mergeDecisions(allow(ada, "1"))
  expect(can("update", doc("1"))).toBe(true)
})

test("a slower answer of the same principal does not bring an older decision back", () => {
  const slow = noteCall()
  mergeDecisions(allow(ada, "late", 0))
  mergeDecisions({ principal: ada, decisions: { 'Document::"late"': { update: 1, view: 1 } } }, slow)
  expect([can("update", doc("late")), can("view", doc("late"))]).toEqual([false, true])
})

test("decisions of another principal than the answer's header names are not merged", () => {
  mergeDecisions(allow(ada, "1"))
  const call = noteCall()
  notePrincipal(acts(ada), call)
  mergeDecisions(allow(eve, "1"), call)
  mergeDecisions(allow(ada, "2"), call)
  expect([can("update", doc("1")), can("update", doc("2"))]).toEqual([true, true])
})

test("a logout through $fetch that fails or is redirected drops the decisions, a redirected GET or HEAD does not", async () => {
  globalThis.fetch = (async () =>
    new Response(null, { status: 500, headers: { [PRINCIPAL_HEADER]: "" } })) as unknown as typeof fetch
  mergeDecisions(allow(ada, "1"))
  await expect($fetch("/logout", { method: "POST" })).rejects.toThrow("500")
  expect(can("update", doc("1"))).toBe(false)

  globalThis.fetch = (async () =>
    Object.defineProperty(new Response("home"), "redirected", { value: true })) as unknown as typeof fetch
  mergeDecisions(allow(ada, "1"))
  await $fetch("/")
  await $fetch("/", { method: "HEAD" })
  expect(can("update", doc("1"))).toBe(true)
  await $fetch("/logout", { method: "POST" })
  expect(can("update", doc("1"))).toBe(false)
})

test("the stub merges the decisions of an answer before its call resolves", async () => {
  mergeDecisions({ principal: ada, decisions: {} })
  globalThis.fetch = (async () =>
    new Response(stringify({ value: "x", decisions: allow(ada, "stub") }, "function"), {
      headers: { "x-hamur-fn": "value" },
    })) as unknown as typeof fetch
  const read = serverFunctionStub<void, string>("0123456789abcdef", { method: "GET", url: "/_hamur/fn/x" })
  expect(await read().then((value) => [value, can("update", doc("stub"))])).toEqual(["x", true])
})

test("a missing decision is false and logs once per key", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    for (const id of ["42", "42", "43"]) expect(can("update", doc(id))).toBe(false)
    expect(can("constructor", doc("1"))).toBe(false)
    expect(warn.mock.calls.map(([line]) => line)).toEqual([
      '[hamur] can("update", Document::"42") has no decision from the server; call exposeDecisions(event, ["update"], …) in the handler that loads it',
      '[hamur] can("update", Document::"43") has no decision from the server; call exposeDecisions(event, ["update"], …) in the handler that loads it',
      '[hamur] can("constructor", Document::"1") has no decision from the server; call exposeDecisions(event, ["constructor"], …) in the handler that loads it',
    ])
  } finally {
    warn.mockRestore()
  }
})
