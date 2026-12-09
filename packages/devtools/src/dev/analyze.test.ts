import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { DevAnalyzeReport } from "hamur/kit"
import { AnalyzeError, createAnalyzer, RUN_ID } from "./analyze.ts"
import { createDevtoolsHandler, type DataRoute } from "./handler.ts"

const roots: string[] = []
const tempDir = async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-analyze-test-"))
  roots.push(dir)
  return dir
}
afterEach(async () => {
  for (const dir of roots.splice(0)) await rm(dir, { recursive: true, force: true })
})

const report = (bytes: number): DevAnalyzeReport => ({
  client: {
    bytes,
    gzip: Math.round(bytes / 3),
    chunks: [
      {
        file: "index-aaaaaaaa.js",
        bytes,
        gzip: Math.round(bytes / 3),
        packages: [{ name: "(app)", bytes, modules: [{ path: "app/pages/index.ts", bytes }] }],
      },
    ],
  },
  routes: [
    { path: "/", name: "index", bytes, gzip: Math.round(bytes / 3), files: ["public/_hamur/index-aaaaaaaa.js"] },
  ],
})

const times = (...iso: string[]) => {
  const queue = [...iso]
  return () => new Date(queue.shift()!)
}

test("a run is saved as <dir>/<ISO time with - for :>.json in the stats shape plus the routes, and answers with its treemap", async () => {
  const dir = join(await tempDir(), "analyze")
  const analyzer = createAnalyzer({ dir, build: async () => report(3000), now: times("2026-11-26T10:00:00.000Z") })
  const answer = await analyzer.run()
  expect(answer.id).toBe("2026-11-26T10-00-00.000Z")
  expect(answer.treemap).toStartWith("<svg")
  expect(await readdir(dir)).toEqual(["2026-11-26T10-00-00.000Z.json"])
  expect(JSON.parse(await readFile(join(dir, "2026-11-26T10-00-00.000Z.json"), "utf8"))).toEqual(report(3000))
  expect(await analyzer.read(answer.id)).toEqual(answer)
})

test("the list is newest first and skips a file that is not a report", async () => {
  const dir = await tempDir()
  const ids = ["2026-11-26T09:00:00.000Z", "2026-11-26T11:00:00.000Z", "2026-11-25T23:59:59.999Z"]
  const analyzer = createAnalyzer({ dir, build: async () => report(900), now: times(...ids) })
  for (const _ of ids) await analyzer.run()
  await writeFile(join(dir, "2026-11-27T00-00-00.000Z.json"), "{ not json")
  await writeFile(join(dir, "notes.json"), "{}")
  expect((await analyzer.list()).map((row) => row.id)).toEqual([
    "2026-11-26T11-00-00.000Z",
    "2026-11-26T09-00-00.000Z",
    "2026-11-25T23-59-59.999Z",
  ])
  expect((await analyzer.list())[0]).toEqual({
    id: "2026-11-26T11-00-00.000Z",
    bytes: 900,
    gzip: 300,
    chunks: 1,
    routes: 1,
  })
  expect(await createAnalyzer({ dir: join(dir, "missing"), build: async () => undefined }).list()).toEqual([])
})

test("a run id is a file name inside the analyze dir: separators, .. and anything but an ISO time are refused", async () => {
  const dir = join(await tempDir(), "analyze")
  const analyzer = createAnalyzer({ dir, build: async () => report(1) })
  for (const id of [
    "..",
    "../secret",
    "a/b",
    "..\\secret",
    "2026-11-26T10:00:00.000Z/../../secret",
    "2026-11-26T10:00:00.000Z.json",
    "",
    "%2e%2e",
  ]) {
    const error = await analyzer.read(id).catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(AnalyzeError)
    expect((error as AnalyzeError).status).toBe(400)
  }
  const missing = await analyzer.read("2026-11-26T10-00-00.000Z").catch((reason: unknown) => reason)
  expect((missing as AnalyzeError).status).toBe(404)
  expect((missing as AnalyzeError).message).toBe('No analyze run "2026-11-26T10-00-00.000Z"')
})

test("a run id is the ISO time with - or, as older runs were saved, with :", () => {
  for (const id of ["2026-11-26T10-00-00.000Z", "2026-11-26T10:00:00.000Z"]) expect(RUN_ID.test(id)).toBe(true)
  for (const id of ["2026-11-26T10-00:00.000Z", "2026-11-26T10:00-00.000Z", "2026-11-26 10-00-00.000Z"])
    expect(RUN_ID.test(id)).toBe(false)
})

test.skipIf(process.platform === "win32")(
  "a run saved with the ISO time's colons is read and listed by its time among the rest (skipped on Windows: a file name cannot hold a colon)",
  async () => {
    const dir = await tempDir()
    const analyzer = createAnalyzer({
      dir,
      build: async () => report(700),
      now: times("2026-11-26T10:00:00.000Z", "2026-11-26T10:45:00.000Z"),
    })
    await analyzer.run()
    await analyzer.run()
    await writeFile(join(dir, "2026-11-26T10:15:00.000Z.json"), JSON.stringify(report(800)))
    expect((await analyzer.list()).map((row) => row.id)).toEqual([
      "2026-11-26T10-45-00.000Z",
      "2026-11-26T10:15:00.000Z",
      "2026-11-26T10-00-00.000Z",
    ])
    expect((await analyzer.read("2026-11-26T10:15:00.000Z")).client.bytes).toBe(800)
  },
)

test("a run asked for while one builds joins it: one build, one saved file, the same answer", async () => {
  const dir = await tempDir()
  let builds = 0
  let finish!: () => void
  const gate = new Promise<void>((done) => (finish = done))
  const analyzer = createAnalyzer({
    dir,
    build: async () => {
      builds++
      await gate
      return report(500)
    },
    now: times("2026-11-26T10:00:00.000Z", "2026-11-26T10:00:01.000Z"),
  })
  const first = analyzer.run()
  const second = analyzer.run()
  finish()
  const [a, b] = await Promise.all([first, second])
  expect(builds).toBe(1)
  expect(b).toBe(a)
  expect(await readdir(dir)).toHaveLength(1)
  const third = await analyzer.run()
  expect(builds).toBe(2)
  expect(third.id).toBe("2026-11-26T10-00-01.000Z")
})

test("a failed build rejects every joined request and the next run builds again", async () => {
  const dir = await tempDir()
  let attempt = 0
  const analyzer = createAnalyzer({
    dir,
    build: async () => {
      if (++attempt === 1) throw new Error("boom")
      return report(1)
    },
  })
  const both = await Promise.allSettled([analyzer.run(), analyzer.run()])
  expect(both.map((entry) => entry.status)).toEqual(["rejected", "rejected"])
  expect((await analyzer.run()).client.bytes).toBe(1)
  expect(await readdir(dir)).toHaveLength(1)
})

test("api/analyze answers the list, a POST run and one run by id; a bad id is 400 and a missing one 404", async () => {
  const dir = await tempDir()
  const analyzer = createAnalyzer({ dir, build: async () => report(1200), now: times("2026-11-26T10:00:00.000Z") })
  const route: DataRoute = {
    method: ["GET", "POST"],
    param: true,
    async answer(request, id) {
      try {
        if (id !== undefined) return await analyzer.read(id)
        return request.method === "POST" ? await analyzer.run() : await analyzer.list()
      } catch (error) {
        return Response.json(
          { error: (error as Error).message },
          { status: error instanceof AnalyzeError ? error.status : 500 },
        )
      }
    },
  }
  const handler = createDevtoolsHandler({
    config: { baseURL: "/", shortcut: "shift+alt+d", placement: "bottom-center" },
    bundle: { build: async () => ({ files: new Map() }), drop: () => false },
    routes: { analyze: route },
    rpc: new Map(),
    log: () => {},
  })
  const ask = async (path: string, method = "GET") =>
    (await handler(new Request(`http://localhost:3000/_hamur/devtools/api/${path}`, { method })))!
  expect(await (await ask("analyze")).json()).toEqual([])
  const run = (await (await ask("analyze", "POST")).json()) as { id: string }
  expect(run.id).toBe("2026-11-26T10-00-00.000Z")
  expect(await (await ask("analyze")).json()).toEqual([{ id: run.id, bytes: 1200, gzip: 400, chunks: 1, routes: 1 }])
  const one = await ask(`analyze/${encodeURIComponent(run.id)}`)
  expect(one.status).toBe(200)
  expect(((await one.json()) as { routes: unknown[] }).routes).toHaveLength(1)
  expect((await ask("analyze/..%2Fsecret")).status).toBe(400)
  expect((await ask("analyze/2026-01-01T00%3A00%3A00.000Z")).status).toBe(404)
  expect(await handler(new Request("http://localhost:3000/_hamur/devtools/api/other/x"))).toBeUndefined()
})
