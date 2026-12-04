import { readFile } from "node:fs/promises"
import { realpathSync } from "node:fs"
import { join, resolve } from "node:path"
import { assertMode, bunDotenvNames, loadedFromDotenv, parseDotenv, readModeDotenv } from "../config/dotenv.ts"

export interface TestDotenvOptions {
  rootDir: string
  /** `false` removes the values Bun took from the cwd's files; `true` reads the test files of `rootDir` when it is not the cwd. */
  dotenv: boolean
  mode?: string
  /** Defaults to `process.env`; a copy is changed for a child that no `bun` process of ours has started yet. */
  env?: Record<string, string | undefined>
  cwd?: string
  /** Whether Bun read the cwd's dotenv files into `env` already; false under Vitest, where nothing did. */
  bunRead?: boolean
}

const real = (path: string) => {
  try {
    return realpathSync(path)
  } catch {
    return resolve(path)
  }
}

const read = (file: string) => readFile(file, "utf8").catch(() => undefined)

/** Sets the test dotenv values in `env` and returns the function that puts every variable it touched back. */
export async function applyTestDotenv(options: TestDotenvOptions): Promise<() => void> {
  const env = options.env ?? process.env
  const cwd = options.cwd ?? process.cwd()
  const bunRead = options.bunRead ?? true
  const previous = new Map<string, string | undefined>()
  const put = (key: string, value: string | undefined) => {
    if (!previous.has(key)) previous.set(key, env[key])
    if (value === undefined) delete env[key]
    else env[key] = value
  }
  if (options.mode !== undefined) assertMode(options.mode)
  const fromBun = bunRead ? await loadedFromDotenv(env as NodeJS.ProcessEnv, cwd) : {}
  const free = (key: string) => env[key] === undefined || env[key] === fromBun[key]
  const mine = new Set<string>()
  if (!options.dotenv) {
    for (const [key, value] of Object.entries(fromBun)) if (env[key] === value) put(key, undefined)
  } else if (!bunRead || real(options.rootDir) !== real(cwd)) {
    const values: Record<string, string> = {}
    for (const name of bunDotenvNames("test")) {
      const text = await read(join(options.rootDir, name))
      if (text !== undefined) Object.assign(values, parseDotenv(text))
    }
    for (const [key, value] of Object.entries(values)) {
      if (!free(key)) continue
      put(key, value)
      mine.add(key)
    }
  }
  if (options.mode !== undefined) {
    for (const [key, value] of Object.entries(await readModeDotenv(options.rootDir, options.mode))) {
      if (free(key) || mine.has(key)) put(key, value)
    }
  }
  return () => {
    for (const [key, value] of previous) {
      if (value === undefined) delete env[key]
      else env[key] = value
    }
  }
}
