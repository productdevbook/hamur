import { mkdir, writeFile } from "node:fs/promises"
import { delimiter, join } from "node:path"

/** An executable `name` in `dir`, for `PATH`, that runs the module `source` with Bun: a `sh` script, on Windows a `.cmd` one. Returns its path. */
export async function fakeBin(dir: string, name: string, source: string): Promise<string> {
  await mkdir(dir, { recursive: true })
  const script = join(dir, `${name}.fake.mjs`)
  await writeFile(script, source)
  const windows = process.platform === "win32"
  const bin = join(dir, windows ? `${name}.cmd` : name)
  await writeFile(
    bin,
    windows ? `@"${process.execPath}" "${script}" %*\r\n` : `#!/bin/sh\nexec "${process.execPath}" "${script}" "$@"\n`,
    { mode: 0o755 },
  )
  return bin
}

/** `env` with `dirs` as its `PATH`. Windows spells the variable `Path` and matches it in any case, so the old one is dropped, not left beside the new. */
export function withPath(env: Record<string, string | undefined>, ...dirs: string[]): Record<string, string> {
  const kept = Object.entries(env).filter(
    (entry): entry is [string, string] => entry[1] !== undefined && entry[0].toUpperCase() !== "PATH",
  )
  return { ...Object.fromEntries(kept), PATH: dirs.join(delimiter) }
}
