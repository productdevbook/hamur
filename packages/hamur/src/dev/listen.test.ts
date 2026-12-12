import { afterEach, expect, test } from "bun:test"
import { inUse, ListenError, serveOnPort } from "./listen.ts"

const held: Bun.Server<undefined>[] = []
afterEach(() => {
  for (const server of held.splice(0)) server.stop(true)
})

const serve = (port: number) => {
  const server = Bun.serve({ port, hostname: "127.0.0.1", reusePort: false, fetch: () => new Response() })
  held.push(server)
  return server
}

async function holdEleven(): Promise<number> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const base = 20_000 + Math.floor(Math.random() * 10_000)
    const range = Array.from({ length: 11 }, (_, i) => base + i)
    if (range.some(inUse)) continue
    range.forEach(serve)
    return base
  }
  throw new Error("no run of eleven free ports")
}

test("a default port and its ten fallbacks taken: the twelfth server takes the OS port and says so", async () => {
  const base = await holdEleven()
  const lines: string[] = []
  const server = serveOnPort(serve, {
    port: base,
    explicit: false,
    hostname: "127.0.0.1",
    log: (line) => lines.push(line),
  })
  expect(server.port).toBeGreaterThan(0)
  expect(server.port! < base || server.port! > base + 10).toBe(true)
  expect(lines).toEqual([`Ports ${base} – ${base + 10} are in use; using ${server.port}.`])
})

test("an explicit busy port still fails", async () => {
  const base = await holdEleven()
  expect(() => serveOnPort(serve, { port: base, explicit: true, hostname: "127.0.0.1", log: () => {} })).toThrow(
    new ListenError(`Port ${base} is in use; pick another with --port`),
  )
})

test("a busy default port moves to the next free one", async () => {
  const base = await holdEleven()
  held.pop()!.stop(true)
  held.pop()!.stop(true)
  const lines: string[] = []
  const server = serveOnPort(serve, {
    port: base + 9,
    explicit: false,
    hostname: "127.0.0.1",
    log: (line) => lines.push(line),
  })
  expect(server.port).toBe(base + 9)
  expect(lines).toEqual([])
})
