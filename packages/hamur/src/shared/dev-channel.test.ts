import { expect, test } from "bun:test"
import { devEventMessage, devEventNameProblem } from "./dev-channel.ts"

test("names are <module>:<event>, and hamur:, bun: and vite: are reserved", () => {
  expect(devEventNameProblem("content:update")).toBeUndefined()
  expect(devEventNameProblem("my-mod:a-b:c")).toBeUndefined()
  expect(devEventNameProblem("update")).toBe('dev event "update" must be named "<module>:<event>"')
  expect(devEventNameProblem("Content:update")).toBe('dev event "Content:update" must be named "<module>:<event>"')
  for (const event of ["hamur:reload", "bun:beforeUpdate", "vite:error"])
    expect(devEventNameProblem(event)).toBe(`dev event "${event}" is reserved`)
})

test("data must survive JSON.stringify", () => {
  expect(devEventMessage("a:b", { x: [1, null] })).toEqual({
    text: '{"type":"custom","event":"a:b","data":{"x":[1,null]}}',
  })
  const loop: Record<string, unknown> = {}
  loop.self = loop
  expect(devEventMessage("a:b", loop)).toMatchObject({ problem: "circular structure" })
  expect(devEventMessage("a:b", 1n)).toMatchObject({ problem: expect.stringContaining("BigInt") })
  expect(devEventMessage("a:b", undefined)).toEqual({ problem: "undefined is not JSON" })
})
