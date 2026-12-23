import { afterAll, beforeAll, expect, test } from "bun:test"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { buildFixture, serveOutput, type Fixture } from "../../utils/app.ts"
import { posix } from "../../utils/paths.ts"

const fixtures: Partial<Record<"bun" | "node", Fixture>> = {}

beforeAll(async () => {
  ;[fixtures.bun, fixtures.node] = await Promise.all([
    buildFixture("tasks", { serve: "bun" }),
    buildFixture("tasks", { preset: "node", serve: "node" }),
  ])
})

afterAll(() => Promise.all([fixtures.bun?.close(), fixtures.node?.close()]))

for (const runtime of ["bun", "node"] as const) {
  test(`the built ${runtime} server runs a task from a server route and joins a pending run of the same payload`, async () => {
    const fixture = fixtures[runtime]!
    expect(await fixture.json("/api/echo?a=1")).toEqual({ a: 1 })
    const { runs } = await fixture.json<{ runs: Array<{ task: string; count: number; run: number }> }>("/api/seed")
    expect(runs.map(({ task, count }) => [task, count])).toEqual([
      ["db:seed", 10],
      ["db:seed", 10],
      ["db:seed", 2],
    ])
    expect(runs[0]!.run).toBe(runs[1]!.run)
    expect(runs[2]!.run).not.toBe(runs[0]!.run)
  })

  test.skipIf(process.platform === "win32")(
    `the built ${runtime} server signals a task before waiting for its HTTP request to finish (skipped on Windows: no SIGTERM to drain on)`,
    async () => {
      const token = "t".repeat(40)
      const served = await serveOutput(fixtures[runtime]!.root, runtime, { TASKS_TOKEN: token })
      try {
        const answer = fetch(new URL("/_hamur/tasks/wait", served.origin), {
          method: "POST",
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: "{}",
        })
        const deadline = performance.now() + 5000
        while (!served.output().includes("waiting for drain") && performance.now() < deadline) await Bun.sleep(20)
        expect(served.output()).toContain("waiting for drain")
        served.kill("SIGTERM")
        expect(await (await answer).json()).toEqual({ result: "draining" })
        expect(await served.exited).toBe(0)
      } finally {
        await served.stop()
      }
    },
    20000,
  )

  test.skipIf(process.platform === "win32")(
    `the built ${runtime} server starts its schedules after it listens and still drains on SIGTERM with exit 0 (skipped on Windows: no SIGTERM to drain on)`,
    async () => {
      const served = await serveOutput(fixtures[runtime]!.root, runtime)
      try {
        expect((await fetch(new URL("/api/echo?a=2", served.origin))).status).toBe(200)
        served.kill("SIGTERM")
        expect(await served.exited).toBe(0)
        expect(served.output()).not.toContain("rror")
      } finally {
        await served.stop()
      }
    },
  )

  test(`the built ${runtime} server runs tasks.runOnStart at start, and tasks.http runs a task with the token TASKS_TOKEN sets`, async () => {
    const token = "k".repeat(40)
    const served = await serveOutput(fixtures[runtime]!.root, runtime, { TASKS_TOKEN: token })
    try {
      const deadline = performance.now() + 5_000
      while (performance.now() < deadline && !served.output().includes('"msg":"boot"')) await Bun.sleep(50)
      expect(served.output()).toContain('"task":"boot"')
      const url = new URL("/_hamur/tasks/echo", served.origin)
      const init = (authorization?: string): RequestInit => ({
        method: "POST",
        headers: { "content-type": "application/json", ...(authorization ? { authorization } : {}) },
        body: JSON.stringify({ payload: { a: 3 } }),
      })
      const ok = await fetch(url, init(`Bearer ${token}`))
      expect([ok.status, await ok.json()]).toEqual([200, { result: { a: 3 } }])
      expect((await fetch(url, init())).status).toBe(401)
      expect((await fetch(new URL("/_hamur/tasks/nope", served.origin), init())).status).toBe(401)
      expect((await fetch(new URL("/_hamur/tasks/nope", served.origin), init(`Bearer ${token}`))).status).toBe(404)
      expect(
        (await fetch(new URL("/_hamur/tasks", served.origin), { headers: { accept: "application/json" } })).status,
      ).toBe(404)
    } finally {
      await served.stop()
    }
  })

  test(`the built ${runtime} server runs a scheduled task at the minute boundary with ctx.scheduledTime and ctx.cron (clock 3 s before a boundary)`, async () => {
    const preload = join(import.meta.dir, "near-minute.mjs")
    const served = await serveOutput(
      fixtures[runtime]!.root,
      runtime,
      runtime === "bun"
        ? { BUN_OPTIONS: `--preload ${posix(preload)}` }
        : { NODE_OPTIONS: `--import ${pathToFileURL(preload).href}` },
    )
    try {
      const deadline = performance.now() + 10_000
      while (performance.now() < deadline && !served.output().includes('"msg":"tick"')) await Bun.sleep(50)
      const tick = served
        .output()
        .split("\n")
        .filter((line) => line.includes('"msg":"tick"'))
        .map((line) => JSON.parse(line) as { task: string; cron: string; scheduledTime: number })
      expect(tick.map(({ task, cron }) => [task, cron])).toEqual([["tick", "* * * * *"]])
      expect(tick[0]!.scheduledTime % 60_000).toBe(0)
    } finally {
      await served.stop()
    }
  }, 20_000)
}
