import { afterAll, beforeEach, expect, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { exportSite } from "./export-command.ts"

const NAME = "2026-12-18T10-00-00-000Z.tar.gz"
const calls: string[] = []
let listings: object[] = []
let refusal: Response | undefined
let stalls = false

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const { pathname, search } = new URL(request.url)
    calls.push(`${request.method} ${pathname}${search} ${request.headers.get("authorization")}`)
    if (refusal) return refusal.clone()
    if (stalls && request.method === "GET")
      return new Response(
        new ReadableStream({ start: (controller) => controller.enqueue(new TextEncoder().encode("{")) }),
      )
    if (request.method === "POST") return Response.json({ name: NAME }, { status: 202 })
    if (pathname.endsWith("/exports")) return Response.json(listings.length > 1 ? listings.shift() : listings[0])
    return new Response("the archive")
  },
})
const dir = await mkdtemp(join(tmpdir(), "cms-export-"))
afterAll(async () => {
  await server.stop(true)
  await rm(dir, { recursive: true, force: true })
})
beforeEach(() => {
  calls.length = 0
  refusal = undefined
  stalls = false
})

const origin = `http://localhost:${server.port}`
const to = join(dir, "site.tar.gz")
const lines: string[] = []
const run = (more: Parameters<typeof exportSite>[0] = { out: () => {} }, patienceMs?: number) =>
  exportSite(
    { to, site: `${origin}/blog/`, token: "t-1", ...more, out: (line) => void lines.push(line) },
    "/admin",
    1,
    patienceMs,
  )

test("asks for an archive with the token, waits for it and writes the bytes of its link, which gets no token", async () => {
  const url = `/blog/admin/api/exports/a/${NAME}?expires=1&signature=s`
  listings = [{ items: [], pending: NAME }, { items: [{ name: NAME, bytes: 11, createdAt: "", url }] }]
  expect(await run()).toBe(0)
  expect(await Bun.file(to).text()).toBe("the archive")
  expect(lines).toEqual([`Wrote ${to}`])
  expect(calls).toEqual([
    "POST /blog/admin/api/exports Bearer t-1",
    "GET /blog/admin/api/exports Bearer t-1",
    "GET /blog/admin/api/exports Bearer t-1",
    `GET ${url} null`,
  ])
})

test("a download that breaks off leaves the last file as it was, and nothing beside it", async () => {
  await Bun.write(to, "the last one")
  const url = `/blog/admin/api/exports/a/${NAME}`
  listings = [{ items: [{ name: NAME, bytes: 20, createdAt: "", url }] }]
  await expect(run()).rejects.toThrow(`${origin} broke off the download after 11 of 20 bytes`)
  expect(await Bun.file(to).text()).toBe("the last one")
  expect(await readdir(dir)).toEqual(["site.tar.gz"])
})

test("says what the site answered, that the export failed, and which options it needs", async () => {
  listings = [{ items: [], failed: NAME }]
  await expect(run()).rejects.toThrow(`${origin} could not make the export; its server's log says why`)
  refusal = Response.json({ message: "This site is suspended; the admin is read-only." }, { status: 403 })
  await expect(run()).rejects.toThrow(`${origin} answered 403: This site is suspended; the admin is read-only.`)
  calls.length = 0
  const needs = "hamur cms export needs --to <file>, --site <site URL> and --token <access token>"
  for (const given of [{ to: "" }, { token: "" }, { site: "example.com" }, { site: "ftp://example.com" }])
    await expect(run({ ...given, out: () => {} })).rejects.toThrow(needs)
  expect(calls).toEqual([])
})

test("sends no token over plain http but to this machine, and names the address it refused", async () => {
  const fetched: string[] = []
  const real = globalThis.fetch
  globalThis.fetch = (async (input: string) => {
    fetched.push(input)
    return Response.json({ message: "here" }, { status: 418 })
  }) as unknown as typeof fetch
  try {
    for (const site of ["http://cms.example.com/blog", "http://127.0.0.1.example.com", "http://192.168.0.2:3000"])
      await expect(run({ site, out: () => {} })).rejects.toThrow(
        `hamur cms export: ${new URL(site).origin} is not https; an access token is sent over plain http only to localhost, 127.0.0.1 and [::1]`,
      )
    expect(fetched).toEqual([])
    for (const site of ["http://localhost:1", "http://127.0.0.1:1", "http://[::1]:1", "https://cms.example.com"])
      await expect(run({ site, out: () => {} })).rejects.toThrow("answered 418: here")
    expect(fetched).toHaveLength(4)
  } finally {
    globalThis.fetch = real
  }
})

test("an answer that never ends does not outlast the time the command waits", async () => {
  stalls = true
  await expect(run({ out: () => {} }, 200)).rejects.toThrow(`${origin} did not finish the export in an hour`)
})
