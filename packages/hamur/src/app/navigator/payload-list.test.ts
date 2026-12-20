import { expect, test } from "bun:test"
import { setBuildId } from "../data.ts"
import { EMPTY_PAYLOAD, fetchPayloadList, type PayloadList } from "./payload-list.ts"

test("fetchPayloadList returns the paths and the empty keys of the tab's build, and both empty and unread for any other answer", async () => {
  setBuildId("b1")
  try {
    const list = (body: unknown, init: ResponseInit = {}) =>
      fetchPayloadList("/_payloads.json?_b=b1", async () => Response.json(body, init))
    expect(await list({ buildId: "b1", paths: ["/a", 3], empty: ["/", "/b"] })).toEqual({
      paths: new Set(["/a"]),
      empty: new Set(["/", "/b"]),
    })
    expect(await list({ buildId: "b1", paths: ["/a"] })).toEqual({ paths: new Set(["/a"]), empty: new Set() })
    const none: PayloadList = { paths: new Set(), empty: new Set(), unread: true }
    expect(await list({ buildId: "b2", paths: ["/a"], empty: ["/"] })).toEqual(none)
    expect(await list({ buildId: "b1", empty: ["/"] })).toEqual(none)
    expect(await list({ buildId: "b1", paths: [], empty: ["/"] }, { status: 404 })).toEqual(none)
    expect(await fetchPayloadList("/_payloads.json", async () => new Response("<html>"))).toEqual(none)
    expect(
      await fetchPayloadList("/_payloads.json", async () => {
        throw new TypeError("offline")
      }),
    ).toEqual(none)
  } finally {
    setBuildId(undefined)
  }
})

test("EMPTY_PAYLOAD is a frozen answer with no data, state or async entry", () => {
  expect(EMPTY_PAYLOAD).toEqual({ type: "data", data: {}, state: {}, async: {} })
  expect(Object.isFrozen(EMPTY_PAYLOAD)).toBe(true)
  expect(Object.isFrozen(EMPTY_PAYLOAD.data)).toBe(true)
})
