import { describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

const repo = join(import.meta.dir, "../..")
const read = (path: string) => readFileSync(join(repo, path), "utf8")
const config = Bun.YAML.parse(read("codspeed.yml")) as { benchmarks: { name: string; exec: string }[] }

const run = async (script: string) => {
  const child = Bun.spawn(["bun", join(import.meta.dir, script)], { stdout: "pipe", stderr: "pipe" })
  const [code, err] = await Promise.all([child.exited, new Response(child.stderr).text()])
  return { code, err }
}

describe("the CodSpeed scenarios", () => {
  test("name four scenarios, each a command on a file that exists", () => {
    expect(config.benchmarks.map(({ name }) => name)).toEqual(["build", "render", "router", "payload"])
    for (const { exec } of config.benchmarks) {
      const file = exec.split(" ").find((word) => word.endsWith(".ts"))!
      expect(existsSync(join(repo, file)), exec).toBe(true)
    }
    expect(config.benchmarks[0]!.exec).toContain("--force")
  })

  test("the router scenario answers right", async () => {
    expect(await run("router.ts")).toEqual({ code: 0, err: "" })
  })

  test("the payload scenario answers right", async () => {
    expect(await run("payload.ts")).toEqual({ code: 0, err: "" })
  })

  test("a scenario opens no socket and reads no URL", () => {
    for (const file of ["prepare.ts", "render.ts", "router.ts", "payload.ts"]) {
      expect(read(`bench/codspeed/${file}`), file).not.toMatch(/Bun\.serve|\bfetch\(\s*["'`]https?:|WebSocket/)
    }
  })
})

describe("the CodSpeed workflow", () => {
  const workflow = Bun.YAML.parse(read(".github/workflows/codspeed.yml")) as {
    on: Record<string, { branches?: string[] }>
    permissions: Record<string, string>
    jobs: Record<
      string,
      {
        if: string
        "runs-on": string
        permissions: Record<string, string>
        steps: { uses?: string; run?: string; with?: Record<string, unknown> }[]
      }
    >
  }
  const job = workflow.jobs.codspeed!

  test("measures main and pull requests of this repository on a CodSpeed macro runner", () => {
    expect(Object.keys(workflow.on)).toEqual(["pull_request", "push", "workflow_dispatch"])
    expect(workflow.on.push!.branches).toEqual(["main"])
    expect(job["runs-on"]).toStartWith("codspeed-macro-")
    expect(job.if).toContain("github.event.pull_request.head.repo.full_name == github.repository")
  })

  test("authenticates with OIDC and restores no cache", () => {
    expect(job.permissions).toEqual({ contents: "read", "id-token": "write" })
    const action = job.steps.find(({ uses }) => uses?.startsWith("CodSpeedHQ/action@"))!
    expect(action.uses).toMatch(/@[0-9a-f]{40} # v\d+\.\d+\.\d+$|@[0-9a-f]{40}$/)
    expect(action.with).toEqual({ mode: "walltime", "cache-instruments": "false" })
    const bun = job.steps.find(({ uses }) => uses?.startsWith("oven-sh/setup-bun@"))!
    expect(bun.with?.["no-cache"]).toBe(true)
  })

  test("prepares the scenarios before the action times them", () => {
    const prepare = job.steps.findIndex(({ run }) => run === "bun bench/codspeed/prepare.ts")
    const action = job.steps.findIndex(({ uses }) => uses?.startsWith("CodSpeedHQ/action@"))
    expect(prepare).toBeGreaterThan(-1)
    expect(action).toBeGreaterThan(prepare)
  })
})
