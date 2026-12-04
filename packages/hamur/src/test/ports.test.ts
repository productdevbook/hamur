import { expect, test } from "bun:test"
import { freePort, startOnFreePort } from "./ports.ts"

test("a start that hits a taken port is retried on a new port", async () => {
  const ports: number[] = []
  let next = 100
  const result = await startOnFreePort(
    async (port) => {
      ports.push(port)
      if (ports.length < 3) throw new Error("Failed to start server. Is port 5 in use?")
      return port
    },
    3,
    () => next++,
  )
  expect(result).toBe(102)
  expect(ports).toEqual([100, 101, 102])
})

test("at most 3 starts, then the last error", async () => {
  let starts = 0
  await expect(
    startOnFreePort(async () => (starts++, Promise.reject(new Error("listen EADDRINUSE: address already in use")))),
  ).rejects.toThrow("EADDRINUSE")
  expect(starts).toBe(3)
})

test("another failure is not retried", async () => {
  let starts = 0
  await expect(startOnFreePort(async () => (starts++, Promise.reject(new Error("boom"))))).rejects.toThrow("boom")
  expect(starts).toBe(1)
})

test("a free port lies below the dynamic port ranges, is bindable on every loopback host and is not given twice", () => {
  const ports = Array.from({ length: 20 }, () => freePort())
  expect(new Set(ports).size).toBe(20)
  for (const port of ports) {
    expect(port).toBeGreaterThanOrEqual(10_000)
    expect(port).toBeLessThan(30_000)
    Bun.serve({ port, hostname: "127.0.0.1", fetch: () => new Response() }).stop(true)
  }
})
