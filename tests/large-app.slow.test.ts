import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { editor, PAGE } from "../bench/large-app/util.ts"
import { routeCheck } from "../bench/large-app/measure.ts"
import { planLargeApp, type LargeAppPlan } from "../bench/large-app/plan.ts"
import { writeLargeApp } from "../bench/large-app/write.ts"
import { startProcess, type Server } from "../bench/lib.ts"
import { linkPackages } from "./utils/app.ts"
import { freePort } from "./utils/ports.ts"

const CHECK_SIZE = 600
const REPO = join(import.meta.dir, "..")
const HAMUR = join(REPO, "packages/hamur/bin/hamur.ts")
const PHASES = ["scan", "checks", "cache", "client", "server", "store", "prerender", "trim", "output"]
const TIMEOUT = 300_000

interface Report {
  phases: Record<string, { start: number; ms: number }>
  cache: "off" | "miss" | "hit"
}

async function build(root: string): Promise<Report> {
  const child = Bun.spawn([process.execPath, HAMUR, "build", ".", "--preset", "bun", "--set", "build.cache=true"], {
    cwd: root,
    env: { ...process.env, NODE_ENV: "production" },
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  if (code !== 0) throw new Error(`hamur build exited with ${code}:\n${out}\n${err}`)
  return (await Bun.file(join(root, ".output/report.json")).json()) as Report
}

async function serve(root: string, plan: LargeAppPlan): Promise<Server> {
  const home = plan.routes.find((route) => route.kind === "page" && route.path === "/")!
  return startProcess(root, [process.execPath, ".output/server/index.mjs"], freePort(), async (origin) => {
    const response = await fetch(`${origin}/`, PAGE).catch(() => undefined)
    return response?.status === 200 && (await response.text()).includes(home.marker)
  })
}

for (const framework of ["react", "vue"] as const) {
  describe(`the large app, ${framework}, ${CHECK_SIZE} files`, () => {
    const plan = planLargeApp(CHECK_SIZE, 1, framework)
    let root = ""

    beforeAll(async () => {
      root = await mkdtemp(join(tmpdir(), `hamur-large-app-${framework}-`))
      await writeLargeApp(root, plan)
      await linkPackages(root)
      await symlink(join(REPO, "node_modules/graphql"), join(root, "node_modules/graphql"))
    }, TIMEOUT)
    afterAll(() => rm(root, { recursive: true, force: true }))

    test(
      "a build with the cache on lists the planned pages, reports every phase as a miss and serves every route",
      async () => {
        const report = await build(root)
        expect(Object.keys(report.phases).sort()).toEqual([...PHASES].sort())
        expect(report.cache).toBe("miss")

        const info = (await Bun.file(join(root, ".output/hamur.json")).json()) as { routes: string[] }
        const planned = new Set(plan.routes.filter((route) => route.kind === "page").map((route) => route.pattern))
        const listed = new Set(info.routes)
        expect([...planned].filter((pattern) => !listed.has(pattern))).toEqual([])
        const parents = [...listed].filter((pattern) => !planned.has(pattern))
        for (const parent of parents)
          expect(
            [...planned].some((pattern) => pattern.startsWith(`${parent}/`)),
            parent,
          ).toBe(true)

        const server = await serve(root, plan)
        try {
          const check = await routeCheck(plan.routes, (path) => fetch(`${server.origin}${path}`, PAGE))
          expect(check.failure).toBeUndefined()
          expect(check.answered).toBe(plan.routes.length)
          expect((await fetch(`${server.origin}/not-a-planned-page/x`, PAGE)).status).toBe(404)
        } finally {
          await server.stop()
        }
      },
      TIMEOUT,
    )

    test(
      "the same build again is a hit that builds nothing",
      async () => {
        const report = await build(root)
        expect(report.cache).toBe("hit")
        for (const phase of ["client", "server", "store"]) expect(report.phases[phase]!.ms, phase).toBe(0)
      },
      TIMEOUT,
    )

    for (const kind of ["leaf", "util", "layout"] as const)
      test(
        `an edit of the ${kind} file is a miss, and the rebuilt server answers its page with the edit`,
        async () => {
          const edit = plan.edits[kind]
          const change = await editor(root, edit.file)
          await change.apply(1)
          let server: Server | undefined
          try {
            const report = await build(root)
            expect(report.cache).toBe("miss")
            server = await serve(root, plan)
            const response = await fetch(`${server.origin}${edit.route}`, PAGE)
            expect(response.status).toBe(200)
            expect(await response.text()).toContain("LA-EDIT:1")
          } finally {
            await server?.stop()
            await change.restore()
          }
        },
        TIMEOUT,
      )
  })
}
