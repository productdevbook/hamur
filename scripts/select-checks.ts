import { join } from "node:path"

/** The jobs a change can leave out. `preview` is the job of preview.yml, the others are jobs of check.yml. */
const OPTIONAL = [
  "packed",
  "workerd",
  "wrangler-dev",
  "conformance",
  "browser",
  "webkit",
  "check-macos",
  "metrics",
  "preview",
] as const
/** The jobs that a pull request's full run has passed already when `main` gets the same tree. */
const TESTED = ["static", "check", "packed", "workerd", "wrangler-dev", "conformance", "browser", "webkit"] as const

/** The shards of the job `check` when every test runs. */
export const SHARDS = [1, 2]

export type Job = (typeof OPTIONAL)[number] | (typeof TESTED)[number]

interface Rule {
  paths: string[]
  skip: readonly Job[]
  /** Filters for `bun test`, next to those of `scripts` and `apps/web`; without it every test runs. */
  tests?: string[]
}

const allBut = (...jobs: Job[]) => OPTIONAL.filter((name) => !jobs.includes(name))

/** The first rule that matches a path decides; a path that no rule matches runs everything. */
const RULES: Rule[] = [
  {
    // The UI libraries have their own workflows (`ui-verify.yml`) and no part in these jobs.
    paths: [
      "packages/ui/**",
      "packages/ui-*/**",
      "apps/ui/**",
      "apps/ui-showcase/**",
      "apps/ui-examples/**",
      "apps/ui-nuxt-starter/**",
      "tests/ui/**",
      "tests/ui-upstream/**",
      "tsconfig/ui-base.json",
      ".github/workflows/ui-*.yml",
    ],
    skip: OPTIONAL,
    tests: [],
  },
  {
    // Read by a job that the rules below leave out.
    paths: [
      "scripts/select-checks.ts",
      "scripts/shard-tests.ts",
      "scripts/install-arial.sh",
      "scripts/typegen-all.ts",
      "scripts/lib/roots.ts",
      "apps/web/public/fonts/**",
      "apps/web/samples/{notifications,testing}/**",
    ],
    skip: [],
  },
  { paths: ["tests/**", "apps/playground/**"], skip: ["preview"] },
  {
    paths: ["scripts/{release,changelog,api-changes}.ts", "scripts/lib/{source,stability}.ts"],
    skip: allBut("preview", "packed"),
    tests: [],
  },
  { paths: ["scripts/packed-apps.ts", "scripts/packed-content-qwik.ts"], skip: allBut("packed"), tests: [] },
  {
    paths: ["scripts/measure.ts", "scripts/lib/measurements.ts", "bench/lib.ts"],
    skip: allBut("metrics"),
    tests: ["bench/lib.test.ts", "tests/measure.test.ts"],
  },
  {
    paths: ["apps/web/**"],
    skip: OPTIONAL,
    tests: [
      "packages/auth/src/server/access-token-server.test.ts",
      "packages/auth/src/server/auth-link-server.test.ts",
      "packages/cms/src/build/blocks.test.ts",
      "packages/cms/src/module.test.ts",
      "packages/cms/src/server/admin/admin.test.ts",
      "packages/cms/src/server/admin/members.test.ts",
      "packages/cms/src/server/content-api.test.ts",
      "packages/cms/src/server/gates.test.ts",
      "packages/cms/src/shared-body.test.ts",
      "packages/cms/src/server/preview.test.ts",
      "packages/content/src/build/search.test.ts",
      "packages/hamur/src/build/source-scan.corpus.test.ts",
      "packages/hamur/src/cli/migrate",
      "packages/hamur/src/cli/modules.test.ts",
      "packages/hamur/src/markdown/stringify.test.ts",
      "packages/hamur/src/presets/output-limit.test.ts",
      "packages/hamur/src/shared/runtimes.test.ts",
    ],
  },
  { paths: ["apps/migrate/**"], skip: OPTIONAL, tests: [] },
  {
    paths: ["examples/**"],
    skip: OPTIONAL,
    tests: [
      "packages/hamur/src/build/source-scan.corpus.test.ts",
      "tests/examples.slow.test.ts",
      "tests/examples-types.slow.test.ts",
    ],
  },
  {
    paths: ["bench/large-app/**"],
    skip: allBut("browser"),
    tests: ["bench/lib.test.ts", "bench/large-app", "bench/readme.test.ts", "tests/large-app.slow.test.ts"],
  },
  {
    paths: ["bench/**"],
    skip: OPTIONAL,
    tests: [
      "bench/lib.test.ts",
      "bench/large-app",
      "bench/readme.test.ts",
      "packages/hamur/src/build/one-resolve.test.ts",
    ],
  },
  {
    paths: ["scripts/**", "*.md", "packages/*/README.md", ".github/*", ".github/ISSUE_TEMPLATE/**"],
    skip: OPTIONAL,
    tests: [],
  },
]

export interface Selection {
  skip: Job[]
  /** Filters for `bun test`; empty runs every test. */
  tests: string[]
}

/** What to leave out when `paths` changed. Not knowing what changed, `undefined` or no path at all, runs everything. */
export function selectChecks(paths: readonly string[] | undefined): Selection {
  const rules = paths?.map((path) => RULES.find((rule) => rule.paths.some((glob) => new Bun.Glob(glob).match(path))))
  if (!rules?.length) return { skip: [], tests: [] }
  const skip = OPTIONAL.filter((job) => rules.every((rule) => rule?.skip.includes(job)))
  if (!rules.every((rule) => rule?.tests)) return { skip, tests: [] }
  // `scripts/` alone would also match `packages/scripts/`.
  const own = [...new Bun.Glob("scripts/**/*.test.ts").scanSync(join(import.meta.dir, ".."))]
    .map((path) => path.replaceAll("\\", "/"))
    .filter((path) => !path.startsWith("scripts/ui/"))
  return {
    skip,
    tests: [...new Set([...own, "apps/web", "apps/migrate", ...rules.flatMap((rule) => rule!.tests!)])].sort(),
  }
}

/**
 * What a push to main runs when its pull request's head passed every job on `base` of main: the jobs of `TESTED` only
 * for the paths main changed since (`sinceBase`), the others as `sinceGreen` selects them. `undefined` paths run what
 * `sinceGreen` runs.
 */
export function selectAfterPullRequest(sinceGreen: Selection, sinceBase: readonly string[] | undefined): Selection {
  if (!sinceBase) return sinceGreen
  const again: Selection = sinceBase.length ? selectChecks(sinceBase) : { skip: [...TESTED], tests: [] }
  const skip = [...new Set<Job>([...sinceGreen.skip, ...TESTED.filter((job) => again.skip.includes(job))])]
  return { skip, tests: [...again.tests] }
}

/** The paths that differ between two commits, with both names of a renamed file; `undefined` when git cannot tell. */
function changedPaths(base: string, head = "HEAD"): string[] | undefined {
  const diff = Bun.spawnSync(["git", "diff", "--name-only", "--no-renames", "-z", base, head, "--"])
  return diff.exitCode === 0 ? diff.stdout.toString().split("\0").filter(Boolean) : undefined
}

if (import.meta.main) {
  // `tested`: main's tree passed check on a pull request. `since:<commit>`: the pull request's head passed it on that
  // commit of main, and main changed since; with `base`, the last green commit of main, both are compared with HEAD^1.
  const [base, tested] = process.argv.slice(2)
  const sinceGreen = selectChecks(base ? changedPaths(base) : undefined)
  const prBase = tested?.startsWith("since:") ? tested.slice("since:".length) : undefined
  const sinceBase =
    prBase && base
      ? [changedPaths(prBase, "HEAD^1"), changedPaths(base, "HEAD^1")].reduce<string[] | undefined>(
          (all, paths) => (all && paths ? [...new Set([...all, ...paths])] : undefined),
          [],
        )
      : undefined
  const { skip, tests } = prBase ? selectAfterPullRequest(sinceGreen, sinceBase) : sinceGreen
  // The few selected tests fill one shard.
  const shards = tests.length ? [1] : SHARDS
  const skipped = tested === "tested" ? [...new Set<Job>([...skip, ...TESTED])] : skip
  console.log(`skip=${JSON.stringify(skipped)}\ntests=${tests.join(" ")}\nshards=${JSON.stringify(shards)}`)
}
