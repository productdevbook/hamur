import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { isUiFolder } from "./lib/source.ts"

export type Spawn = (cmd: string[], cwd: string) => Promise<number>

export interface LinkOptions {
  root: string
  spawn?: Spawn
  log?: (line: string) => void
}

const bunSpawn: Spawn = async (cmd, cwd) => {
  const proc = Bun.spawn(cmd, { cwd, stdout: "inherit", stderr: "inherit" })
  return proc.exited
}

function manifest(dir: string): { name?: string; private?: boolean } | undefined {
  const file = join(dir, "package.json")
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined
}

/** The names `bun link` registers, `hamur` first, then the other public packages in folder order. */
export function linkablePackages(root: string): { dir: string; name: string }[] {
  const packages = join(root, "packages")
  const found: { dir: string; name: string }[] = []
  for (const entry of readdirSync(packages, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))) {
    const dir = join(packages, entry.name)
    const json = manifest(dir)
    if (!json?.name || json.private === true || isUiFolder(dir)) continue
    found.push({ dir, name: json.name })
  }
  return found.sort((a, b) => Number(b.name === "hamur") - Number(a.name === "hamur"))
}

export async function link({ root, spawn = bunSpawn, log = console.log }: LinkOptions): Promise<string[]> {
  const targets = linkablePackages(root)
  if (targets[0]?.name !== "hamur") throw new Error(`packages/hamur not found in ${root}`)
  const lines: string[] = []
  for (const { dir, name } of targets) {
    const code = await spawn(["bun", "link"], dir)
    if (code !== 0) throw new Error(`bun link failed in ${dir} (exit ${code})`)
    lines.push(`bun link ${name}`)
  }
  for (const line of lines) log(line)
  return lines
}

if (import.meta.main) {
  try {
    await link({ root: resolve(import.meta.dir, "..") })
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
