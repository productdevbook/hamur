import { mkdir, rm } from "node:fs/promises"
import { dirname, join } from "node:path"
import type { LargeAppPlan } from "./plan.ts"

const BATCH = 256

export async function writeLargeApp(dir: string, plan: LargeAppPlan): Promise<void> {
  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })
  const folders = new Set([...plan.files.keys()].map((path) => dirname(join(dir, path))))
  await Promise.all([...folders].map((folder) => mkdir(folder, { recursive: true })))
  const entries = [...plan.files]
  for (let i = 0; i < entries.length; i += BATCH)
    await Promise.all(entries.slice(i, i + BATCH).map(([path, text]) => Bun.write(join(dir, path), text)))
}
