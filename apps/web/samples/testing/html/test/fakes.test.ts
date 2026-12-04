import { $fetch, fetch, json, setup, useFakeTime } from "hamur/test"
import { expect, test } from "bun:test"

setup({ storage: "memory" })

test("a note is kept in memory", async () => {
  const added = await fetch("/api/notes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "buy milk" }),
  })
  expect(added.status).toBe(200)
  expect(await json("/api/notes")).toEqual({ count: 1 })
})

test("the app reads the fake clock", async () => {
  const clock = useFakeTime(new Date("2030-01-01T00:00:00Z"))
  try {
    expect(await $fetch("/api/clock")).toEqual({ year: 2030 })
    clock.advance(365 * 24 * 60 * 60 * 1000)
    expect(await $fetch("/api/clock")).toEqual({ year: 2031 })
  } finally {
    clock.restore()
  }
})
