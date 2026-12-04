import { unmountStorage, mountStorage } from "../server/storage/index.ts"
import { memoryDriver } from "../server/storage/drivers/memory.ts"
import { activeApp, activeMounts } from "./app.ts"

const DEFAULT_MOUNT = "data"
const NO_APP = {}

interface FileMounts {
  owner: object
  ready: Promise<string[]>
}

let current: FileMounts | undefined

async function release(mounts: FileMounts | undefined): Promise<void> {
  if (!mounts) return
  const names = await mounts.ready.catch(() => [])
  await Promise.all(names.map((name) => unmountStorage(name)))
}

/** The memory mounts `useStorage` reads inside `callHandler`, made once for the test file's app and shared by its calls. */
export function ensureFileMounts(): Promise<unknown> {
  const owner = activeApp() ?? NO_APP
  if (current?.owner === owner) return current.ready
  const previous = current
  const ready = (async () => {
    await release(previous)
    const names = [...new Set([DEFAULT_MOUNT, ...(activeMounts() ?? [])])]
    for (const name of names) mountStorage(name, memoryDriver())
    return names
  })()
  current = { owner, ready }
  return ready
}

/** Drops the file's mounts, as the file's `afterAll` does. */
export async function dropFileMounts(): Promise<void> {
  const previous = current
  current = undefined
  await release(previous)
}
