#!/usr/bin/env node
import { spawn } from "node:child_process"
import { readFileSync } from "node:fs"
import { constants } from "node:os"

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"))

const child = spawn("bunx", ["hamur@" + version, "init", ...process.argv.slice(2)], { stdio: "inherit" })

child.on("error", (error) => {
  if (error.code === "ENOENT") process.stderr.write("create-hamur needs Bun; install it from https://bun.sh\n")
  else process.stderr.write("create-hamur could not run bunx: " + error.message + "\n")
  process.exit(1)
})

// The terminal sends Ctrl+C to the child as well; the child's exit code is the one to report.
process.on("SIGINT", () => {})
process.on("SIGTERM", () => child.kill("SIGTERM"))

child.on("exit", (code, signal) => {
  process.exit(signal ? 128 + (constants.signals[signal] ?? 0) : (code ?? 1))
})
