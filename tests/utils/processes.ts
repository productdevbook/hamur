const running = new Set<Bun.Subprocess>()

/** Kills `child` when the test run ends (`tests/utils/cleanup.ts`), unless it exited before. */
export function track<T extends Bun.Subprocess>(child: T): T {
  running.add(child)
  void child.exited.then(() => running.delete(child))
  return child
}

export function killTracked(): void {
  for (const child of running) child.kill("SIGKILL")
}
