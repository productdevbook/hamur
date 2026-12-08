#!/usr/bin/env bun
import { bunRefusal } from "../src/shared/runtimes.ts"

const refusal = bunRefusal(Bun.version)
if (refusal) {
  process.stderr.write(`${refusal.message}\n`)
  process.exit(1)
}

const { reexec } = await import("../src/cli/production.ts")
const { drainAndExit } = await import("../src/cli/exit.ts")

const argv = process.argv.slice(2)
let code = await reexec(argv, import.meta.path)
if (code === undefined) {
  const { run } = await import("../src/cli/index.ts")
  code = await run(argv)
}
// An open handle left by app code that a command imported (a server plugin's timer, a database pool) must not keep the process alive.
await drainAndExit(code)
