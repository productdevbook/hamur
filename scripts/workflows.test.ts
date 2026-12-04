import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { delimiter, join } from "node:path"

interface Step {
  id?: string
  name?: string
  uses?: string
  run?: string
  if?: string
  with?: Record<string, unknown>
  env?: Record<string, unknown>
}
type Permissions = string | Record<string, string>
interface Job {
  "runs-on": string | string[]
  needs?: string | string[]
  if?: string
  env?: Record<string, unknown>
  permissions?: Permissions
  steps: Step[]
}
interface Workflow {
  on: Record<string, unknown> | string[] | string
  env?: Record<string, unknown>
  permissions?: Permissions
  concurrency?: unknown
  jobs: Record<string, Job>
}

const DIR = join(import.meta.dir, "../.github/workflows")
const workflows = readdirSync(DIR)
  .filter((file) => /\.ya?ml$/.test(file))
  .sort()
  .map((file) => ({ file, workflow: Bun.YAML.parse(readFileSync(join(DIR, file), "utf8")) as Workflow }))
const jobs = workflows.flatMap(({ file, workflow }) =>
  Object.entries(workflow.jobs).map(([name, job]) => ({ at: `${file} ${name}`, workflow, job })),
)
const steps = jobs.flatMap(({ at, job }) =>
  job.steps.map((step, index) => ({ at: `${at} ${step.name ?? step.uses ?? `step ${index + 1}`}`, step })),
)

const readsSecret = (value: unknown) =>
  /\bsecrets\b/.test((JSON.stringify(value) ?? "").replaceAll("secrets.GITHUB_TOKEN", ""))
const writes = (permissions: Permissions | undefined) =>
  typeof permissions === "object" ? Object.values(permissions).includes("write") : permissions !== "read-all"
const privileged = ({ workflow, job }: (typeof jobs)[number]) =>
  readsSecret(job) || readsSecret(workflow.env) || writes(job.permissions ?? workflow.permissions)
const labels = (job: Job) => [job["runs-on"]].flat()

describe("a pull request from a fork", () => {
  test("no workflow runs its code with the base repository's secrets", () => {
    const risky = workflows.filter(({ workflow }) => {
      const events =
        typeof workflow.on === "object" && !Array.isArray(workflow.on) ? Object.keys(workflow.on) : workflow.on
      return [events].flat().some((event) => event === "pull_request_target" || event === "workflow_run")
    })
    expect(risky.map(({ file }) => file)).toEqual([])
  })

  test("a job that reads a secret or can write mounts and restores no cache", () => {
    const found = jobs.filter(privileged)
    for (const at of [
      "cloudflare-smoke.yml cloudflare-deploy",
      "docs.yml deploy",
      "netlify-smoke.yml netlify-deploy",
      "release.yml release",
      "vercel.yml vercel-deploy",
    ])
      expect(found.map((entry) => entry.at)).toContain(at)
    for (const { at, job } of found) {
      expect(
        labels(job).filter((label) => /cache|git-mirror/.test(label)),
        at,
      ).toEqual([])
      for (const step of job.steps) {
        expect(step.uses ?? "", at).not.toMatch(/cache/)
        if (step.uses?.startsWith("oven-sh/setup-bun@")) expect(step.with?.["no-cache"], at).toBe(true)
      }
    }
  })

  test("every other cached job shares one volume, which only main writes", () => {
    for (const { at, job } of jobs) {
      if (!labels(job).some((label) => label.includes("cache"))) continue
      expect(
        labels(job).filter((label) => /^nscloud-cache-(?:tag|allow)/.test(label)),
        at,
      ).toEqual(["nscloud-cache-tag-hamur-public", "nscloud-cache-allow-commit-from-main"])
    }
  })

  test("a smoke workflow runs nothing after its notice without the provider's secrets", () => {
    for (const [file, provider] of [
      ["cloudflare-smoke.yml", "CLOUDFLARE"],
      ["netlify-smoke.yml", "NETLIFY"],
      ["vercel.yml", "VERCEL"],
    ] as const) {
      const { workflow } = workflows.find((entry) => entry.file === file)!
      for (const job of Object.values(workflow.jobs)) {
        const [notice, ...rest] = job.steps
        expect(notice!.if, file).toBe(`env.HAS_${provider} != 'true'`)
        expect(rest.length, file).toBeGreaterThan(0)
        for (const step of rest)
          expect(step.if?.split(" && "), `${file} ${step.name}`).toContain(`env.HAS_${provider} == 'true'`)
      }
    }
  })
})

describe("the preview packages", () => {
  const { workflow } = workflows.find(({ file }) => file === "preview.yml")!
  const { preview } = workflow.jobs

  test("are built for every pull request and every push to main, in the public repository only", () => {
    expect(workflow.on).toEqual({ push: { branches: ["main"] }, pull_request: null })
    expect(Object.keys(workflow.jobs)).toEqual(["preview"])
    expect(preview!.if).toBe("github.repository == 'productdevbook/hamur'")
  })

  test("come from a job without a secret, a write permission or a cache", () => {
    expect(workflow.permissions).toEqual({ contents: "read" })
    expect(preview!.permissions).toBeUndefined()
    expect(/secrets|github\.token/.test(JSON.stringify(workflow))).toBe(false)
    expect(labels(preview!).filter((label) => label.includes("cache"))).toEqual([])
    for (const { uses, with: input } of preview!.steps) {
      expect(uses ?? "").not.toContain("cache")
      if (uses?.startsWith("oven-sh/setup-bun@")) expect(input?.["no-cache"]).toBe(true)
      if (uses?.startsWith("actions/setup-node@")) expect(input).toEqual({ "node-version": 24 })
    }
  })

  test("are of the pull request's head commit, and a newer push cancels the older run", () => {
    expect(preview!.env).toEqual({ SHA: "${{ github.event.pull_request.head.sha || github.sha }}" })
    const checkout = preview!.steps.find(({ uses }) => uses?.startsWith("actions/checkout@"))!
    expect(checkout.with?.ref).toBe("${{ env.SHA }}")
    expect(workflow.concurrency).toEqual({
      group: "preview-${{ github.event.pull_request.number || github.sha }}",
      "cancel-in-progress": "${{ github.event_name == 'pull_request' }}",
    })
  })

  test("are published by one command, with the tool the lockfile pins", () => {
    const runs = preview!.steps.flatMap(({ run }) => run ?? [])
    expect(runs.slice(0, 2)).toEqual(["bun install --frozen-lockfile", 'bun scripts/release.ts --preview="$SHA"'])
    expect(runs).toHaveLength(3)
    expect(runs[2]).toStartWith("bun run pkg-pr-new publish --bun --peerDeps ")
    expect(runs[2]).toEndWith(" './dist-publish/*'")
    const root = JSON.parse(readFileSync(join(import.meta.dir, "../package.json"), "utf8"))
    expect(root.devDependencies["pkg-pr-new"]).toMatch(/^\d+\.\d+\.\d+$/)
    for (const { at, step } of steps) expect(step.run ?? "", at).not.toMatch(/(?:bunx|npx) pkg-pr-new/)
  })
})

describe("the release", () => {
  const { workflow } = workflows.find(({ file }) => file === "release.yml")!

  test("only the publish step reads the npm token, in a job that runs nothing of the repository", () => {
    const readers = steps.filter(({ step }) => JSON.stringify(step).includes("secrets.NPM_TOKEN"))
    expect(readers.map(({ at }) => at)).toEqual(["release.yml publish Publish"])
    const { publish } = workflow.jobs
    expect(publish!.permissions).toEqual({ "id-token": "write" })
    expect(publish!.steps.flatMap(({ uses }) => uses?.split("@")[0] ?? [])).toEqual([
      "actions/download-artifact",
      "actions/setup-node",
    ])
    expect(publish!.steps.flatMap(({ run }) => run ?? []).join("\n")).not.toMatch(/\bbun\b|npm (?:ci|install)/)
  })
})

describe("what a step can reach", () => {
  test("every action is pinned to a commit", () => {
    for (const { at, step } of steps) if (step.uses) expect(step.uses, at).toMatch(/^[\w-]+\/[\w./-]+@[0-9a-f]{40}$/)
  })

  test("no expression is written into a script", () => {
    for (const { at, step } of steps) expect(step.run ?? "", at).not.toContain("${{")
  })

  test("a secret reaches only the steps that name it, and the token is not left in the checkout", () => {
    for (const { at, workflow, job } of jobs) {
      for (const [name, value] of Object.entries({ ...workflow.env, ...job.env }))
        if (readsSecret(value)) expect(name, at).toStartWith("HAS_")
    }
    for (const { at, step } of steps)
      if (step.uses?.startsWith("actions/checkout@")) expect(step.with?.["persist-credentials"], at).toBe(false)
  })
})

describe("the required check", () => {
  const check = workflows.find(({ file }) => file === "check.yml")!.workflow
  const script = (job: string, id: string) => check.jobs[job]!.steps.find((step) => step.id === id)!.run!

  async function runStep(run: string, env: Record<string, string>, artifacts: unknown[] = []) {
    const dir = await mkdtemp(join(tmpdir(), "hamur-workflow-"))
    try {
      await writeFile(join(dir, "out"), "")
      await writeFile(join(dir, "commit.json"), JSON.stringify({ tree: { sha: "abc" } }))
      await writeFile(join(dir, "artifacts.json"), JSON.stringify({ artifacts }))
      await writeFile(
        join(dir, "gh"),
        `#!/usr/bin/env bash
case "$2" in
  */git/commits/*) file=commit ;;
  *name=tested-tree-abc*) file=artifacts ;;
  *) exit 1 ;;
esac
jq -r "$4" "${dir}/$file.json"
`,
      )
      await chmod(join(dir, "gh"), 0o755)
      const proc = Bun.spawn(["bash", "-e", "-c", run], {
        cwd: dir,
        env: {
          ...process.env,
          ...env,
          REPO: "o/r",
          SHA: "def",
          GITHUB_OUTPUT: join(dir, "out"),
          PATH: `${dir}${delimiter}${process.env.PATH}`,
        },
        stdout: "pipe",
        stderr: "ignore",
      })
      const [log, code] = await Promise.all([new Response(proc.stdout).text(), proc.exited])
      return { code, log, output: await readFile(join(dir, "out"), "utf8") }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }

  test("check.yml has no paths filter, and `tested` waits for every job a pull request must pass", () => {
    for (const event of Object.values(check.on)) {
      expect(event ?? {}).not.toHaveProperty("paths")
      expect(event ?? {}).not.toHaveProperty("paths-ignore")
    }
    const tested = check.jobs.tested!
    expect(tested.if).toBe("${{ always() && github.event_name == 'pull_request' }}")
    const others = ["tested", "metrics", "metrics-comment", "check-macos", "check-windows", "check-node-latest"]
    const required = Object.keys(check.jobs).filter((name) => !others.includes(name))
    expect([tested.needs!].flat().sort()).toEqual(required.sort())
  })

  test("`tested` fails unless every job succeeded", async () => {
    const run = (result: string, changed?: string) =>
      runStep(script("tested", "tree"), {
        NEEDS: JSON.stringify({
          gate: { result: "success", outputs: { changed } },
          static: { result, outputs: {} },
        }),
      })
    const passed = await run("success")
    expect([passed.code, passed.output]).toEqual([0, "tree=abc\n"])
    for (const result of ["failure", "cancelled", "skipped"]) {
      const failed = await run(result)
      expect([failed.code, failed.output]).toEqual([1, ""])
      expect(failed.log).toContain(`::error::not successful: static (${result})`)
    }
    const unchanged = await run("skipped", "false")
    expect([unchanged.code, unchanged.output]).toEqual([0, ""])
  })

  test("`gate` counts only a tested tree that a run of this repository's own branch uploaded", async () => {
    const find = async (...runs: unknown[]) => {
      const artifacts = runs.map((workflow_run) => ({ workflow_run }))
      return (await runStep(script("gate", "find"), {}, artifacts)).output
    }
    const own = { repository_id: 1, head_repository_id: 1 }
    const fork = { repository_id: 1, head_repository_id: 2 }
    expect(await find()).toBe("tested=false\n")
    expect(await find(fork, null, {})).toBe("tested=false\n")
    expect(await find(fork, own)).toBe("tested=true\n")
  })

  test("`gate` skips the checks only when every changed path is in UNCHECKED_PATHS", async () => {
    const diff = async (change: string, before = "") => {
      const commit = "git -c user.name=t -c user.email=t@example.com -c commit.gpgsign=false commit -q"
      const setup = `git init -q repo
cd repo
mkdir notes
echo 1 > notes/a
echo 1 > code
git add notes/a code
${commit} -m 1
${change}
${commit} -m 2
`
      const env = { UNCHECKED_PATHS: ":!notes", BEFORE: before }
      return (await runStep(setup + script("gate", "diff"), env)).output
    }
    expect(await diff("echo 2 > notes/a; git add notes/a")).toBe("changed=false\n")
    expect(await diff("echo 2 > notes/a; echo 2 > code; git add notes/a code")).toBe("changed=true\n")
    expect(await diff("git mv code notes/code")).toBe("changed=true\n")
    expect(await diff("echo 2 > notes/a; git add notes/a", "0000000")).toBe("changed=true\n")
  })
})
