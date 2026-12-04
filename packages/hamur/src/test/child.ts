import type { RunnerOptions } from "../dev/runner-protocol.ts"
import { applyTestDotenv } from "./dotenv.ts"

const command = process.argv[2]
const options = JSON.parse(await Bun.stdin.text()) as RunnerOptions & {
  testDotenv?: boolean
  env?: Record<string, string>
}
await applyTestDotenv({ rootDir: options.rootDir, dotenv: options.testDotenv !== false, mode: options.mode })
Object.assign(process.env, options.env)
if (options.overrides?.modules)
  options.overrides.modules = await (await import("../kit/module.ts")).modulesFromJson(options.overrides.modules)

if (command === "build") {
  const { createContext } = await import("../build/context.ts")
  const { build } = await import("../build/build.ts")
  try {
    const hamur = await createContext({
      rootDir: options.rootDir,
      mode: options.mode,
      dotenv: options.dotenv,
      overrides: options.overrides,
    })
    try {
      if (options.storage === "memory") (await import("./memory-storage.ts")).useMemoryStorage(hamur)
      await build(hamur)
    } finally {
      await hamur.hooks.callHook("close")
    }
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`)
    process.exit(1)
  }
  process.exit(0)
} else if (command === "authz") {
  const { loadAuthz } = await import("../build/context.ts")
  const { authzSetText, prefixed } = await import("./authorizer.ts")
  let line: { set?: string | null; error?: string; policyError?: boolean }
  try {
    const state = await loadAuthz(options.rootDir)
    line = { set: state ? await authzSetText(state) : null }
  } catch (error) {
    const policyError = prefixed(error) !== error
    const failed = error instanceof Error ? error : new Error(String(error))
    line = { error: policyError ? failed.message : (failed.stack ?? failed.message), policyError }
  }
  process.stdout.write(`HAMUR_AUTHZ ${JSON.stringify(line)}\n`)
  process.exit(0)
} else if (command === "dev") {
  const { startDev } = await import("../dev/index.ts")
  process.exit(
    await startDev({
      rootDir: options.rootDir,
      port: options.port,
      host: options.host,
      mode: options.mode,
      dotenv: options.dotenv,
      overrides: options.overrides,
      storage: options.storage,
    }),
  )
} else {
  process.stderr.write(
    `Usage: bun child.ts build|dev|authz, options as JSON on stdin (got ${JSON.stringify(command)})\n`,
  )
  process.exit(1)
}
