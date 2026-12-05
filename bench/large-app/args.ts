export type LargeAppRow = "build" | "dev" | "ssr"

export interface LargeAppArgs {
  framework: "react" | "vue"
  rows: LargeAppRow[]
  profile: boolean
  size: number
  seed: number
  runs: number
  label: string
}

const ROWS: readonly LargeAppRow[] = ["build", "dev", "ssr"]

/** Returns the error line of the first argument the scenario refuses, or the parsed arguments. */
export function parseLargeAppArgs(
  argv: readonly string[],
  env: Record<string, string | undefined>,
): LargeAppArgs | { error: string } {
  const flags = new Map<string, string>()
  let profile = false
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!
    const [name, inline] = arg.split(/=(.*)/s, 2) as [string, string | undefined]
    if (name === "--profile" && inline === undefined) profile = true
    else if (name === "--framework" || name === "--rows") flags.set(name, inline ?? argv[++i] ?? "")
    else return { error: `large-app: unknown argument "${arg}"` }
  }
  const whole = (value: string | undefined, fallback: number) =>
    value === undefined ? fallback : /^\d+$/.test(value) ? Number(value) : Number.NaN
  const size = whole(env.SIZE, 45_000)
  if (!(size >= 100 && size <= 200_000))
    return { error: `large-app: SIZE must be an integer from 100 to 200000 (got "${env.SIZE}")` }
  const framework = flags.get("--framework") ?? "react"
  if (framework !== "react" && framework !== "vue")
    return { error: `large-app: --framework takes react or vue (got "${framework}")` }
  const given = flags.get("--rows") ?? "build,dev,ssr"
  const rows = given.split(",") as LargeAppRow[]
  if (!rows.every((row) => ROWS.includes(row)) || new Set(rows).size !== rows.length)
    return { error: `large-app: --rows takes build, dev and ssr, comma separated (got "${given}")` }
  if (profile && !rows.includes("build")) return { error: "large-app: --profile needs the build rows" }
  const seed = whole(env.SEED, 1)
  if (!(seed <= 4_294_967_295))
    return { error: `large-app: SEED must be an integer from 0 to 4294967295 (got "${env.SEED}")` }
  const runs = whole(env.RUNS, 3)
  if (!(runs >= 1 && runs <= 99))
    return { error: `large-app: RUNS must be an integer from 1 to 99 (got "${env.RUNS}")` }
  return {
    framework,
    rows: ROWS.filter((row) => rows.includes(row)),
    profile,
    size,
    seed,
    runs,
    label: env.LABEL ?? "",
  }
}
