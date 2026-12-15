import { existsSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

interface Timings {
  version: 1
  files: Record<string, number>
}

/**
 * The recorded times with the measured ones over them, slowest first, without the files that are gone. The file of a shard also
 * holds the times it was planned with for the files of the others: a time that is not the recorded one is measured, and when the
 * recorded ones changed since the run, the measured one is the one fewest shards have.
 */
export function mergeTimings(recorded: Timings, measured: Timings[], exists: (file: string) => boolean): Timings {
  const files = { ...recorded.files }
  for (const file of new Set(measured.flatMap((timings) => Object.keys(timings.files)))) {
    const all = measured.flatMap((timings) => timings.files[file] ?? [])
    const changed = all.filter((time) => time !== recorded.files[file])
    const times = changed.length ? changed : all
    const shards = (time: number) => times.filter((other) => other === time).length
    files[file] = times.reduce((least, time) => (shards(time) < shards(least) ? time : least))
  }
  return {
    version: 1,
    files: Object.fromEntries(
      Object.entries(files)
        .filter(([file]) => exists(file))
        .sort(([, a], [, b]) => b - a),
    ),
  }
}

if (import.meta.main) {
  const run = process.argv[2]
  if (!run) {
    console.error("usage: bun scripts/refresh-timings.ts <id of a check run that tested everything>")
    process.exit(1)
  }
  const root = join(import.meta.dir, "..")
  const dir = await mkdtemp(join(tmpdir(), "hamur-timings-"))
  try {
    const download = Bun.spawn(["gh", "run", "download", run, "--pattern", "timings-*", "--dir", dir], {
      cwd: root,
      stdout: "inherit",
      stderr: "inherit",
    })
    if ((await download.exited) !== 0) process.exit(1)
    for (const name of ["check", "browser"]) {
      const target = join(root, `tests/timings/${name}.json`)
      const parts = [...new Bun.Glob(`**/${name}.json`).scanSync({ cwd: dir, absolute: true })]
      const measured = await Promise.all(parts.map((part) => Bun.file(part).json() as Promise<Timings>))
      const merged = mergeTimings(await Bun.file(target).json(), measured, (file) => existsSync(join(root, file)))
      await Bun.write(target, `${JSON.stringify(merged, null, 2)}\n`)
      console.log(`${target}: ${parts.length} shards`)
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
