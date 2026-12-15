import { join } from "node:path"

const TEST_FILE = /[._](?:test|spec)\.[cm]?[jt]sx?$/

/** The test files `bun test` finds in the repository: the tracked ones, without those bunfig.toml ignores. */
export async function testFiles(root: string): Promise<string[]> {
  const listed = Bun.spawnSync(["git", "ls-files", "-z"], { cwd: root })
  if (listed.exitCode !== 0) throw new Error(`git ls-files failed: ${listed.stderr.toString().trim()}`)
  const bunfig = Bun.TOML.parse(await Bun.file(join(root, "bunfig.toml")).text()) as {
    test: { pathIgnorePatterns: string[] }
  }
  const ignored = bunfig.test.pathIgnorePatterns.map((pattern) => new Bun.Glob(pattern))
  return listed.stdout
    .toString()
    .split("\0")
    .filter((file) => TEST_FILE.test(file) && !ignored.some((glob) => glob.match(file)))
}

/** The files with one of the parts in their path, every file without a part, and none with a `!part`. */
export function filterTests(files: readonly string[], filters: readonly string[]): string[] {
  const without = filters.filter((filter) => filter.startsWith("!")).map((filter) => filter.slice(1))
  const parts = filters.filter((filter) => !filter.startsWith("!"))
  return files.filter(
    (file) =>
      (!parts.length || parts.some((part) => file.includes(part))) && !without.some((part) => file.includes(part)),
  )
}

/**
 * Gives each file, slowest first, to the shard with the least time so far. `bun test --shard` cuts the sorted paths into
 * neighbours instead, which puts the slow type checks side by side into one shard. A file without a time counts as the median.
 */
export function shardTests(files: readonly string[], times: Record<string, number>, shards: number): string[][] {
  const known = files
    .map((file) => times[file])
    .filter((time) => time !== undefined)
    .sort((a, b) => a - b)
  const median = known[known.length >> 1] ?? 1
  const sorted = files
    .map((file) => ({ file, time: times[file] ?? median }))
    .sort((a, b) => b.time - a.time || (a.file < b.file ? -1 : 1))
  const result = Array.from({ length: shards }, () => ({ files: [] as string[], time: 0 }))
  for (const { file, time } of sorted) {
    const shard = result.reduce((least, other) => (other.time < least.time ? other : least))
    shard.files.push(file)
    shard.time += time
  }
  return result.map((shard) => shard.files)
}

if (import.meta.main) {
  const [shard, timings, ...filters] = process.argv.slice(2)
  const [index, count] = (shard ?? "").split("/").map(Number)
  if (!timings || !index || !count || index > count) {
    console.error(
      "usage: bun scripts/shard-tests.ts <shard>/<shards> <timings file> [part of a path, or !part to leave out...]",
    )
    process.exit(1)
  }
  const recorded = Bun.file(timings)
  const times = (await recorded.exists()) ? ((await recorded.json()) as { files: Record<string, number> }).files : {}
  const files = filterTests(await testFiles(join(import.meta.dir, "..")), filters)
  const own = shardTests(files, times, count)[index - 1]!
  // Without a path `bun test` would run every file.
  if (!own.length) {
    console.error(`shard ${shard} has no test file`)
    process.exit(1)
  }
  console.log(own.map((file) => `./${file}`).join("\n"))
}
