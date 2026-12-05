import { expect, test } from "bun:test"
import { join } from "node:path"
import { parseLargeAppArgs } from "./args.ts"

const RUN = join(import.meta.dir, "../run.ts")

test("the defaults are react, all three rows, 45,000 files, seed 1 and 3 runs", () => {
  expect(parseLargeAppArgs([], {})).toEqual({
    framework: "react",
    rows: ["build", "dev", "ssr"],
    profile: false,
    size: 45_000,
    seed: 1,
    runs: 3,
    label: "",
  })
  expect(
    parseLargeAppArgs(["--framework=vue", "--rows", "ssr,build", "--profile"], {
      SIZE: "100",
      SEED: "9",
      RUNS: "1",
      LABEL: "x",
    }),
  ).toEqual({
    framework: "vue",
    rows: ["build", "ssr"],
    profile: true,
    size: 100,
    seed: 9,
    runs: 1,
    label: "x",
  })
})

const refused: Array<[string[], Record<string, string>, string]> = [
  [[], { SIZE: "abc" }, 'large-app: SIZE must be an integer from 100 to 200000 (got "abc")'],
  [[], { SIZE: "99" }, 'large-app: SIZE must be an integer from 100 to 200000 (got "99")'],
  [[], { SIZE: "200001" }, 'large-app: SIZE must be an integer from 100 to 200000 (got "200001")'],
  [["--framework", "svelte"], {}, 'large-app: --framework takes react or vue (got "svelte")'],
  [["--rows", "builds"], {}, 'large-app: --rows takes build, dev and ssr, comma separated (got "builds")'],
  [["--rows", "dev", "--profile"], {}, "large-app: --profile needs the build rows"],
]

test("a refused argument is the exact error line", () => {
  for (const [argv, env, error] of refused) expect(parseLargeAppArgs(argv, env)).toEqual({ error })
})

test("bench/run.ts large-app prints the error to stderr, exits 2 and writes nothing", async () => {
  for (const [argv, env, error] of refused) {
    const proc = Bun.spawn([process.execPath, RUN, "large-app", ...argv], {
      env: { ...process.env, ...env },
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    expect(err.trim()).toBe(error)
    expect(out).toBe("")
    expect(code).toBe(2)
  }
})

test("the unknown-scenario error lists large-app after client-bytes", async () => {
  const proc = Bun.spawn([process.execPath, RUN, "nope"], { stdout: "pipe", stderr: "pipe" })
  const err = await new Response(proc.stderr).text()
  expect(await proc.exited).not.toBe(0)
  expect(err).toContain("build-scale, client-bytes or large-app")
})
