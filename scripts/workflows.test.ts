import { describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { delimiter, join } from "node:path"
import { atLeast, MIN_BUN } from "../packages/hamur/src/shared/runtimes.ts"
import { SHARDS } from "./select-checks.ts"
import { testFiles } from "./shard-tests.ts"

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

  test("are built in the public repository only, when the selection does not leave them out", () => {
    expect(workflow.on).toEqual({ push: { branches: ["main"] }, pull_request: null })
    expect(Object.keys(workflow.jobs)).toEqual(["select", "preview"])
    expect(workflow.jobs.select!.if).toBe("github.repository == 'productdevbook/hamur'")
    expect(preview!.needs).toBe("select")
    expect(preview!.if).toBe("${{ !contains(fromJSON(needs.select.outputs.skip || '[]'), 'preview') }}")
  })

  test("come from a job without a secret, a write permission or a cache", () => {
    expect(workflow.permissions).toEqual({ contents: "read" })
    expect(/secrets|github\.token/.test(JSON.stringify(workflow))).toBe(false)
    for (const job of Object.values(workflow.jobs)) {
      expect(job.permissions).toBeUndefined()
      expect(labels(job).filter((label) => label.includes("cache"))).toEqual([])
    }
    for (const { uses, with: input } of Object.values(workflow.jobs).flatMap((job) => job.steps)) {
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
  const check = workflows.find(({ file }) => file === "check.yml")!.workflow

  test("publishes without a token, in a job that runs nothing of the repository", () => {
    expect(JSON.stringify(workflow)).not.toMatch(/NPM_TOKEN|_authToken/)
    const { publish } = workflow.jobs
    expect(publish!.permissions).toEqual({ "id-token": "write" })
    expect(publish!.steps.flatMap(({ uses }) => uses?.split("@")[0] ?? [])).toEqual([
      "actions/download-artifact",
      "actions/setup-node",
    ])
    expect(publish!.steps.flatMap(({ run }) => run ?? []).join("\n")).not.toMatch(/\bbun\b|npm (?:ci|install)/)
  })

  test("builds the tag's packages on a tag, rehearses the next patch by hand, and has npm before it", () => {
    const { steps } = workflow.jobs.build!
    const at = steps.findIndex(({ name }) => name === "Build the publish copies")
    const node = steps.findIndex(({ uses }) => uses?.startsWith("actions/setup-node@"))
    expect(node).toBeGreaterThan(-1)
    expect(node).toBeLessThan(at)
    const script = steps[at]!.run!
    expect(script).toContain('bun scripts/release.ts --tag="$GITHUB_REF_NAME"')
    expect(script).toMatch(/bun scripts\/release\.ts "[^"]+" --dry-run --skip-git --skip-checks/)
    expect(script).toContain('if [ "$GITHUB_REF_TYPE" = tag ]; then')
  })

  test("the rehearsal by hand names the next patch of hamur's version", async () => {
    const script = workflow.jobs.build!.steps.find(({ name }) => name === "Build the publish copies")!.run!
    const dir = await mkdtemp(join(tmpdir(), "hamur-workflow-"))
    try {
      await writeFile(join(dir, "bun"), '#!/usr/bin/env bash\necho "$@"\n')
      await chmod(join(dir, "bun"), 0o755)
      await Bun.write(join(dir, "packages/hamur/package.json"), JSON.stringify({ version: "0.0.9" }))
      const proc = Bun.spawn(["bash", "-e", "-c", script], {
        cwd: dir,
        env: { ...process.env, GITHUB_REF_TYPE: "branch", PATH: `${dir}${delimiter}${process.env.PATH}` },
        stdout: "pipe",
      })
      expect(await new Response(proc.stdout).text()).toBe(
        "scripts/release.ts 0.0.10 --dry-run --skip-git --skip-checks\n",
      )
      expect(await proc.exited).toBe(0)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("check rehearses a release commit's own release, and the next patch on any other commit", () => {
    const { steps: packed } = check.jobs.packed!
    const names = packed.map(({ name }) => name)
    const build = packed.find(({ name }) => name === "Build and pack the packages")!.run!
    expect(build.split("\n")[0]).toBe("bun scripts/release.ts --rehearse")
    expect(build).not.toMatch(/--dry-run|version=/)
    const dryRun = packed.find(({ name }) => name === "Rehearse the publish")!.run!
    expect(dryRun).toContain("npm publish")
    expect(dryRun).toContain("--dry-run")
    expect(names.indexOf("Build and pack the packages")).toBeLessThan(names.indexOf("Rehearse the publish"))
    expect(names.indexOf("Rehearse the publish")).toBeLessThan(names.indexOf("Try them in new apps"))
  })

  test("every other step that builds publish copies rehearses the next patch as the release does by hand", () => {
    const rehearsal =
      /^ *version=\$\(jq -r \.version packages\/hamur\/package\.json\)\n *bun scripts\/release\.ts "\$\{version%\.\*\}\.\$\(\(\$\{version##\*\.\} \+ 1\)\)" --dry-run --skip-git --skip-checks$/m
    const builds = steps.filter(({ step }) => step.run?.includes("scripts/release.ts"))
    expect(builds.map(({ at }) => at)).toEqual([
      "check.yml packed Build and pack the packages",
      "preview.yml preview Build the preview packages",
      "release.yml build Build the publish copies",
    ])
    for (const { at, step } of builds) {
      const calls = step.run!.split("\n").filter((line) => line.includes("scripts/release.ts"))
      for (const call of calls)
        expect(`${at}: ${call.trim()}`).toMatch(
          /--preview="\$SHA"$|--tag="\$GITHUB_REF_NAME"$|--rehearse$|--dry-run --skip-git --skip-checks$/,
        )
      if (at.startsWith("release.yml")) expect(step.run!, at).toMatch(rehearsal)
    }
  })

  test("publishes only tarballs that new apps of every library ran with", () => {
    const { build, publish } = workflow.jobs
    expect(publish!.needs).toBe("build")
    const tried = build!.steps.findIndex(({ run }) => run === "bun scripts/packed-apps.ts tarballs")
    const uploaded = build!.steps.findIndex(({ uses }) => uses?.startsWith("actions/upload-artifact@"))
    expect(tried).toBeGreaterThan(0)
    expect(tried).toBeLessThan(uploaded)
    expect(build!.steps[tried]!.if).toBeUndefined()
  })
})

describe("the large app", () => {
  const { workflow } = workflows.find(({ file }) => file === "large-app.yml")!
  const check = workflows.find(({ file }) => file === "check.yml")!.workflow
  const job = workflow.jobs["large-app"]! as Job & { "timeout-minutes": number }

  test("runs by hand and on Sundays, never for a pull request or a push", () => {
    const on = workflow.on as Record<string, unknown>
    expect(Object.keys(on).sort()).toEqual(["schedule", "workflow_dispatch"])
    expect(on.schedule).toEqual([{ cron: "0 4 * * 0" }])
    expect(Object.keys((on.workflow_dispatch as { inputs: object }).inputs)).toEqual([
      "size",
      "framework",
      "rows",
      "profile",
      "runs",
    ])
  })

  test("reads the repository and nothing else, in one job on one runner that waits for the last run", () => {
    expect(workflow.permissions).toEqual({ contents: "read" })
    expect(Object.keys(workflow.jobs)).toEqual(["large-app"])
    expect(job.permissions).toBeUndefined()
    expect(labels(job)).toEqual(["nscloud-ubuntu-24.04-amd64-8x16"])
    expect(job["timeout-minutes"]).toBe(150)
    expect(workflow.concurrency).toEqual({ group: "large-app", "cancel-in-progress": false })
    expect(readsSecret(workflow)).toBe(false)
  })

  test("uses the actions that check.yml pins", () => {
    const pinned = (steps: Step[], name: string) =>
      steps.flatMap(({ uses }) => (uses?.startsWith(`${name}@`) ? uses : []))
    const own = job.steps.flatMap(({ uses }) => uses ?? [])
    expect(own.length).toBe(3)
    for (const name of ["actions/checkout", "oven-sh/setup-bun", "actions/upload-artifact"])
      expect(pinned(job.steps, name), name).toEqual([pinned(check.jobs.browser!.steps, name)[0]!])
  })

  test("installs, runs the scenario for each library asked for, and keeps the numbers whatever the result", () => {
    const runs = job.steps.flatMap(({ run }) => run ?? [])
    expect(runs.slice(0, 2)).toEqual(["bun install --frozen-lockfile", "bun install"])
    expect(job.steps[3]!["working-directory" as keyof Step]).toBe("bench")
    expect(runs.join("\n")).toContain('bun bench/run.ts large-app "${args[@]}"')
    expect(runs.join("\n")).toContain("args=(--readme")
    expect(job.env!.BENCH_MACHINE).toBe("Namespace 8 vCPU / 16 GB, Linux x64")
    expect(runs.join("\n")).toContain("$GITHUB_STEP_SUMMARY")
    const upload = job.steps.find(({ uses }) => uses?.startsWith("actions/upload-artifact@"))!
    expect(upload.if).toBe("always()")
    expect(upload.with).toMatchObject({ name: "large-app-${{ github.run_id }}", "retention-days": 7 })
    expect(String(upload.with!.path)).toContain("bench/README.md")
    expect(String(upload.with!.path)).toContain("bench/.work/large-app/*/kept/")
  })
})

describe("the fuzz run", () => {
  const { workflow } = workflows.find(({ file }) => file === "fuzz.yml")!
  const check = workflows.find(({ file }) => file === "check.yml")!.workflow
  const job = workflow.jobs.fuzz! as Job & { "timeout-minutes": number }

  test("runs by hand and on Sundays, never for a pull request or a push", () => {
    const on = workflow.on as Record<string, unknown>
    expect(Object.keys(on).sort()).toEqual(["schedule", "workflow_dispatch"])
    expect(on.schedule).toEqual([{ cron: "0 5 * * 0" }])
    expect(Object.keys((on.workflow_dispatch as { inputs: object }).inputs)).toEqual(["runs", "seed"])
  })

  test("reads the repository and nothing else, and runs 100,000 inputs per target from a seed of its own", () => {
    expect(workflow.permissions).toEqual({ contents: "read" })
    expect(Object.keys(workflow.jobs)).toEqual(["fuzz"])
    expect(readsSecret(workflow)).toBe(false)
    expect(job.env).toEqual({
      HAMUR_FUZZ_RUNS: "${{ inputs.runs || '100000' }}",
      HAMUR_FUZZ_SEED: "${{ inputs.seed || github.run_id }}",
    })
    expect(job.steps.flatMap(({ run }) => run ?? [])).toEqual([
      "bun install --frozen-lockfile",
      "bun test --parallel=4 tests/fuzz",
    ])
  })

  test("uses the actions that check.yml pins, and keeps the corpus of a run that failed or was cut off", () => {
    const pinned = (steps: Step[], name: string) =>
      steps.flatMap(({ uses }) => (uses?.startsWith(`${name}@`) ? uses : []))
    for (const name of ["actions/checkout", "oven-sh/setup-bun", "actions/upload-artifact"])
      expect(pinned(job.steps, name), name).toEqual([pinned(check.jobs.browser!.steps, name)[0]!])
    const upload = job.steps.find(({ uses }) => uses?.startsWith("actions/upload-artifact@"))!
    expect(upload.if).toBe("failure() || cancelled()")
    expect(upload.with).toMatchObject({ path: "tests/fuzz/corpus/", "include-hidden-files": true })
  })
})

describe("the benchmark README", () => {
  const { workflow } = workflows.find(({ file }) => file === "bench-readme.yml")!
  const check = workflows.find(({ file }) => file === "check.yml")!.workflow
  const run = workflow.jobs.run! as Job & { "timeout-minutes": number }
  const pr = workflow.jobs.pr!

  test("runs by hand only, one at a time, with the scenarios of the bench as its choice", () => {
    const on = workflow.on as Record<string, { inputs: Record<string, { options: string[]; default: string }> }>
    expect(Object.keys(on)).toEqual(["workflow_dispatch"])
    expect(Object.keys(on.workflow_dispatch!.inputs)).toEqual(["scenario"])
    expect(on.workflow_dispatch!.inputs.scenario!.options).toEqual([
      "all",
      "frameworks",
      "graphql",
      "observability",
      "react-rounds",
      "i18n",
      "asynccontext",
      "build-scale",
      "client-bytes",
      "large-app",
    ])
    expect(on.workflow_dispatch!.inputs.scenario!.default).toBe("all")
    expect(workflow.concurrency).toEqual({ group: "bench-readme", "cancel-in-progress": false })
  })

  test("measures with read access on a 16-core runner, and says so in the machine line", () => {
    expect(Object.keys(workflow.jobs)).toEqual(["run", "pr"])
    expect(workflow.permissions).toEqual({ contents: "read" })
    expect(run.permissions).toEqual({ contents: "read" })
    expect(labels(run)).toEqual(["nscloud-ubuntu-24.04-amd64-16x32"])
    expect(run["timeout-minutes"]).toBe(360)
    expect(run.env!.BENCH_MACHINE).toBe("Namespace 16 vCPU / 32 GB, Linux x64")
    expect(pr.env!.BENCH_MACHINE).toBe(run.env!.BENCH_MACHINE)
    expect(readsSecret(workflow)).toBe(false)
  })

  test("opens the pull request from the measured commit, in a job that waits for a green run and runs no repository code", () => {
    expect(pr.needs).toBe("run")
    expect(pr.permissions).toEqual({ contents: "write", "pull-requests": "write" })
    expect(labels(pr)).toEqual(["nscloud-ubuntu-24.04-amd64-2x4"])
    expect(pr.steps.flatMap(({ uses }) => uses?.split("@")[0] ?? [])).toEqual([
      "actions/checkout",
      "actions/download-artifact",
    ])
    expect(pr.steps[0]!.with).toMatchObject({ ref: "${{ github.sha }}", "persist-credentials": false })
    expect(pr.steps.flatMap(({ run }) => run ?? []).join("\n")).not.toMatch(/\bbun\b|\bnpm\b/)
    expect(run.steps.flatMap(({ run }) => run ?? [])).toContain('bun bench/run.ts "$SCENARIO" --readme')
  })

  test("uploads the file the job writes and the pull request job downloads that artifact", () => {
    const upload = run.steps.find(({ uses }) => uses?.startsWith("actions/upload-artifact@"))!
    const download = pr.steps.find(({ uses }) => uses?.startsWith("actions/download-artifact@"))!
    expect(upload.with).toMatchObject({ name: "bench-readme-${{ github.run_id }}", path: "bench/README.md" })
    expect(download.with!.name).toBe(upload.with!.name)
    const formatted = run.steps.findIndex(({ run }) => run === "bun fmt bench/README.md")
    expect(formatted).toBeGreaterThan(run.steps.findIndex(({ run }) => run?.startsWith("bun bench/run.ts")))
    expect(formatted).toBeLessThan(run.steps.indexOf(upload))
    expect(run.steps[formatted]!.if).toBe("always()")
  })

  test("prints the compare URL when the repository refuses a pull request from Actions", () => {
    const script = pr.steps.find(({ run }) => run?.includes("gh pr create"))!.run!
    expect(script).toContain("if ! gh pr create")
    expect(script).toContain("/compare/$GITHUB_REF_NAME...$branch")
    expect(script).toContain("::notice")
  })

  test("uses the actions that check.yml pins, and the runner label names the machine line", () => {
    const pinned = (name: string) =>
      check.jobs.browser!.steps.flatMap(({ uses }) => (uses?.startsWith(`${name}@`) ? uses : []))[0]
    for (const name of ["actions/checkout", "oven-sh/setup-bun", "actions/upload-artifact"])
      expect(
        run.steps
          .flatMap(({ uses }) => (uses?.startsWith(`${name}@`) ? uses : []))
          .every((uses) => uses === pinned(name)),
      ).toBe(true)
    const [, cores, memory] = /(\d+)x(\d+)$/.exec(labels(run)[0]!)!
    expect(run.env!.BENCH_MACHINE).toBe(`Namespace ${cores} vCPU / ${memory} GB, Linux x64`)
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

  async function runStep(run: string, env: Record<string, string>, artifacts: unknown[] = [], green = "") {
    const dir = await mkdtemp(join(tmpdir(), "hamur-workflow-"))
    try {
      await writeFile(join(dir, "out"), "")
      await writeFile(join(dir, "commit.json"), JSON.stringify({ tree: { sha: "abc" } }))
      await writeFile(join(dir, "artifacts.json"), JSON.stringify({ artifacts }))
      await writeFile(join(dir, "runs.json"), JSON.stringify({ workflow_runs: green ? [{ head_sha: green }] : [] }))
      await writeFile(
        join(dir, "gh"),
        `#!/usr/bin/env bash
case "$2" in
  */git/commits/*) file=commit ;;
  *name=tested-tree-abc*) file=artifacts ;;
  *check.yml/runs*branch=main*event=push*status=success*) file=runs ;;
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
    const others = ["tested", "metrics", "metrics-comment", "check-windows", "check-node-latest"]
    const required = Object.keys(check.jobs).filter((name) => !others.includes(name))
    expect([tested.needs!].flat().sort()).toEqual(required.sort())
  })

  test("every job runs one Bun, and `minimum-bun` the MIN_BUN of the sources while that is an older one", async () => {
    const versions = (entries: typeof steps) =>
      entries.flatMap(({ step }) => (step.uses?.startsWith("oven-sh/setup-bun@") ? step.with?.["bun-version"] : []))
    const minimum = check.jobs["minimum-bun"]
    const own = new Set<unknown>(versions(steps.filter(({ at }) => !at.startsWith("check.yml minimum-bun "))))
    expect(own.size).toBe(1)
    const [ci] = [...own] as [string]
    expect(atLeast(ci, MIN_BUN)).toBe(true)
    expect(minimum !== undefined).toBe(ci !== MIN_BUN)
    if (!minimum) return
    expect(versions(minimum.steps.map((step) => ({ at: "", step })))).toEqual(["${{ steps.minimum.outputs.version }}"])
    const root = join(import.meta.dir, "..")
    const read = await runStep(`cd ${JSON.stringify(root)}\n${script("minimum-bun", "minimum")}`, {})
    expect([read.code, read.output]).toEqual([0, `version=${MIN_BUN}\n`])
  })

  test("every job runs unless the selection names that job", () => {
    const always = ["gate", "tested", "metrics-comment", "check-windows", "check-node-latest"]
    for (const [name, job] of Object.entries(check.jobs)) {
      if (always.includes(name)) continue
      expect([job.needs].flat(), name).toContain("gate")
      expect(job.if, name).toContain(`!contains(fromJSON(needs.gate.outputs.skip || '[]'), '${name}') }}`)
    }
  })

  test("`workerd` runs every test file that looks for workerd, and fails without it", async () => {
    const root = join(import.meta.dir, "..")
    const needing = (await testFiles(root)).filter((file) =>
      /\bfindWorkerd\(/.test(readFileSync(join(root, file), "utf8")),
    )
    expect(needing).toContain("tests/workerd.test.ts")
    const { env, steps } = check.jobs.workerd!
    const command = steps
      .flatMap(({ run }) => (run?.startsWith("bun scripts/published.ts bun test ") ? run.trim() : []))
      .join(" ")
    const files = command.split(/\s+/).filter((word) => word.startsWith("./"))
    expect(files.sort()).toEqual(needing.map((file) => `./${file}`).sort())
    expect(env!.HAMUR_TEST_WORKERD).toBe(1)
  })

  test("`check` has the shards of the selection, also in a run without one", () => {
    const { matrix } = (check.jobs.check as unknown as { strategy: { matrix: { shard: string } } }).strategy
    expect(matrix.shard).toBe(`\${{ fromJSON(needs.gate.outputs.shards || '${JSON.stringify(SHARDS)}') }}`)
  })

  test("`tested` fails unless every job succeeded or was left out by the selection", async () => {
    const run = (result: string, outputs: Record<string, string> = {}, gate = "success") =>
      runStep(script("tested", "tree"), {
        NEEDS: JSON.stringify({ gate: { result: gate, outputs }, static: { result, outputs: {} } }),
      })
    const passed = await run("success")
    expect([passed.code, passed.output]).toEqual([0, "tree=abc\n"])
    for (const result of ["failure", "cancelled", "skipped"]) {
      const failed = await run(result)
      expect([failed.code, failed.output]).toEqual([1, ""])
      expect(failed.log).toContain(`::error::not successful: static (${result})`)
    }
    const selected = await run("skipped", { skip: '["browser","static"]', tests: "apps/web" })
    expect([selected.code, selected.output]).toEqual([0, ""])
    for (const result of ["failure", "cancelled"])
      expect((await run(result, { skip: '["static"]', tests: "" })).code, result).toBe(1)
    expect((await run("skipped", { skip: '["browser"]', tests: "" })).code).toBe(1)
    expect((await run("success", {}, "failure")).code).toBe(1)
  })

  test("`tested` marks a tree as tested only after a run of everything", async () => {
    const run = (outputs: Record<string, string>) =>
      runStep(script("tested", "tree"), {
        NEEDS: JSON.stringify({ gate: { result: "success", outputs }, static: { result: "success", outputs: {} } }),
      })
    expect(await run({ skip: '["preview"]', tests: "" })).toMatchObject({ code: 0, output: "tree=abc\n" })
    expect(await run({ skip: "[]", tests: "apps/web" })).toMatchObject({ code: 0, output: "" })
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

  test("`gate` compares main with its last green commit, and with nothing when there is none", async () => {
    const commit = "git -c user.name=t -c user.email=t@example.com -c commit.gpgsign=false commit -q --allow-empty"
    const find = async (green: string) => {
      const setup = `git init -q origin
${commit.replace("git", "git -C origin")} -m 1
git clone -q origin repo
cd repo
`
      return (await runStep(setup + script("gate", "green"), {}, [], green)).output
    }
    expect(await find("")).toBe("base=\n")
    expect(await find("HEAD")).toBe("base=HEAD\n")
    expect(await find("0123456789012345678901234567890123456789")).toBe("base=\n")
  })
})

describe("the deploy smoke tests", () => {
  const deploys = ["cloudflare-smoke.yml", "netlify-smoke.yml", "vercel.yml"]
  const release = workflows.find(({ file }) => file === "release.yml")!.workflow
  const gate = release.jobs.build!.steps.find(
    ({ name }) => name === "Require a green deploy of this commit to each platform",
  )!

  test("run every night, on a release commit, by hand, and on a pull request that changes a preset", () => {
    for (const name of deploys) {
      const on = workflows.find(({ file }) => file === name)!.workflow.on as Record<string, { paths: string[] }>
      expect(Object.keys(on).sort(), name).toEqual(["pull_request", "push", "schedule", "workflow_dispatch"])
      expect(on.push, name).toEqual({ branches: ["main"], paths: ["packages/hamur/package.json"] } as never)
      expect(on.pull_request!.paths, name).toContain("packages/hamur/src/presets/**")
      expect(on.pull_request!.paths, name).toContain(`.github/workflows/${name}`)
      expect(on.pull_request!.paths, name).not.toContain("packages/hamur/src/build/**")
    }
  })

  test("must all be green on the commit of a tag before it is released", async () => {
    expect(gate.if).toBe("github.ref_type == 'tag'")
    const run = async (green: string[]) => {
      const dir = await mkdtemp(join(tmpdir(), "hamur-workflow-"))
      try {
        await writeFile(
          join(dir, "gh"),
          `#!/usr/bin/env bash\ncase " ${green.join(" ")} " in *" $4 "*) echo 1 ;; *) echo 0 ;; esac\n`,
        )
        await chmod(join(dir, "gh"), 0o755)
        const proc = Bun.spawn(["bash", "-e", "-c", gate.run!], {
          env: { ...process.env, GITHUB_SHA: "abc", PATH: `${dir}${delimiter}${process.env.PATH}` },
          stdout: "pipe",
        })
        const [log, code] = await Promise.all([new Response(proc.stdout).text(), proc.exited])
        return { log, code }
      } finally {
        await rm(dir, { recursive: true, force: true })
      }
    }
    expect(await run(deploys)).toEqual({ log: "", code: 0 })
    const { log, code } = await run(["cloudflare-smoke.yml"])
    expect(code).toBe(1)
    expect(log).toContain("not passed on abc: netlify-smoke.yml vercel.yml;")
  })
})
