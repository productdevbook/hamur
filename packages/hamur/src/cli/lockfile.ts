import { join } from "node:path"

const LOCKFILES: Array<[file: string, manager: string]> = [
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["package-lock.json", "npm"],
]

/** The lockfile in `dir` and the package manager that writes it. */
export async function lockfileIn(dir: string): Promise<{ name: string; lockfile: string } | undefined> {
  for (const [lockfile, name] of LOCKFILES) if (await Bun.file(join(dir, lockfile)).exists()) return { name, lockfile }
  return undefined
}
