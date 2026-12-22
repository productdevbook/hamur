/** Asks a process of `hamur dev` to stop as a SIGTERM does. */
export interface StopMessage {
  stop: true
}

/** Asks `child` to stop, so that its `close` hooks run; the caller kills one that does not end. */
export function askToStop(child: Bun.Subprocess, platform: NodeJS.Platform = process.platform): void {
  if (child.exitCode !== null || child.signalCode !== null) return
  // Windows ends a process on SIGTERM before any handler of it runs.
  if (platform === "win32") {
    try {
      child.send({ stop: true } satisfies StopMessage)
      return
    } catch {}
  }
  child.kill("SIGTERM")
}

/** Calls `stop` when the parent asks for it with a message instead of a signal. */
export function onStopMessage(stop: () => void): void {
  process.on("message", (message: unknown) => {
    if (typeof message === "object" && message !== null && "stop" in message) stop()
  })
}
