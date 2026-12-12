import { rmSync } from "node:fs"

const directories = new Set<string>()
const running = new Map<Bun.Subprocess, boolean>()

const signalTo = (child: Bun.Subprocess, signal: NodeJS.Signals, group: boolean): void => {
  try {
    if (group) process.kill(-child.pid, signal)
    else child.kill(signal)
  } catch {}
}

/**
 * Kills `child` when the test run ends (`tests/utils/cleanup.ts`), unless it exited before. With `group`, the child was spawned
 * `detached` and leads its own process group, so the end kills what it started too (`wrangler dev` starts `workerd`).
 */
export function track<T extends Bun.Subprocess>(child: T, group = false): T {
  running.set(child, group)
  void child.exited.then(() => running.delete(child))
  return child
}

/** Asks `child` to end, kills it (with its group, if it leads one) when it has not exited after `graceMs`, and never waits on it for longer than that again. */
export async function stopProcess(child: Bun.Subprocess, graceMs = 5000): Promise<void> {
  const group = running.get(child) ?? false
  signalTo(child, "SIGTERM", group)
  const exited = () => child.exited.then(() => true)
  if (await Promise.race([exited(), Bun.sleep(graceMs).then(() => false)])) return
  signalTo(child, "SIGKILL", group)
  await Promise.race([child.exited, Bun.sleep(graceMs)])
}

/** Removes `dir` when the test run ends, if the test did not remove it before. */
export function trackDirectory(dir: string): string {
  directories.add(dir)
  return dir
}

export function killTracked(): void {
  for (const [child, group] of running) signalTo(child, "SIGKILL", group)
  for (const dir of directories) rmSync(dir, { recursive: true, force: true })
  directories.clear()
}
