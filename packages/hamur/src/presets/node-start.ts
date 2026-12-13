import { inspect } from "node:util"
import { isMain } from "./drain.ts"

/**
 * Prints an uncaught start error as `inspect` does and exits with 1, unless another `uncaughtException` listener takes it. Node's own
 * report leads with the throw site's source line, which in a bundle can pass a pipe's 64 KiB and cut the message off.
 */
export function failStart(error: unknown): void {
  if (process.listenerCount("uncaughtException") > 1) return
  process.exitCode = 1
  setTimeout(() => process.exit(1), 1000).unref()
  process.stderr.write(`${inspect(error)}\n`, () => process.exit(1))
}

if (isMain()) process.on("uncaughtException", failStart)
