#!/usr/bin/env bun
import { reexec } from "../src/cli/production.ts"
import { drainAndExit } from "../src/cli/exit.ts"

const argv = process.argv.slice(2)
let code = await reexec(argv, import.meta.path)
if (code === undefined) {
  const { run } = await import("../src/cli/index.ts")
  code = await run(argv)
}
// An open handle left by app code that a command imported (a server plugin's timer, a database pool) must not keep the process alive.
await drainAndExit(code)
