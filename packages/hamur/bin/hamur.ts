#!/usr/bin/env bun
import { reexec } from "../src/cli/production.ts"

const argv = process.argv.slice(2)
let code = await reexec(argv, import.meta.path)
if (code === undefined) {
  const { run } = await import("../src/cli/index.ts")
  code = await run(argv)
}
// An open handle left by app code that a command imported (a server plugin's timer, a database pool) must not keep the process alive.
// `end` waits for a pipe to take what was written; Bun drops the rest of the backlog on exit.
await Promise.all(
  [process.stdout, process.stderr].map(
    (stream) =>
      new Promise<void>((done) => {
        stream.on("error", () => done())
        stream.end(() => done())
      }),
  ),
)
process.exit(code)
