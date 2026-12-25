import { expect, test } from "bun:test"
import { mkdtemp, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { assertMode, bunDotenvNames, loadModeDotenv, loadDotenv, parseDotenv, resetDotenv } from "./dotenv.ts"
import { loadConfig } from "./load.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "use.ts"))

test("parses plain, quoted, exported and commented lines", () => {
  const parsed = parseDotenv(
    ["# comment", "A=1", "export B = two", 'C="x # y"', "D='q'", "E=val # trailing", 'F="a\\nb"', "", "bad line"].join(
      "\n",
    ),
  )
  expect(parsed).toEqual({ A: "1", B: "two", C: "x # y", D: "q", E: "val", F: "a\nb" })
})

test("a double-quoted value ends at the first quote that is not escaped", () => {
  const parsed = parseDotenv(
    [
      String.raw`JSON="{\"a\":1}" # note`,
      String.raw`SLASH="a\\" # "note"`,
      String.raw`DIR="C:\data\"`,
      String.raw`SINGLE='a\' # 'note'`,
    ].join("\n"),
  )
  expect(parsed).toEqual({ JSON: '{"a":1}', SLASH: "a\\\\", DIR: "C:\\data\\", SINGLE: "a\\" })
})

test("a reset keeps a value that the caller set after the load", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dotenv-"))
  try {
    const file = join(dir, ".env.custom")
    await writeFile(file, "HAMUR_RESET_KEPT=file\nHAMUR_RESET_UNDONE=file\n")
    await loadDotenv(file)
    process.env.HAMUR_RESET_KEPT = "caller"
    resetDotenv()
    expect(process.env.HAMUR_RESET_KEPT).toBe("caller")
    expect(process.env.HAMUR_RESET_UNDONE).toBeUndefined()
  } finally {
    delete process.env.HAMUR_RESET_KEPT
    await rm(dir, { recursive: true })
  }
})

test("loadDotenv does not override existing variables", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dotenv-"))
  try {
    const file = join(dir, ".env.custom")
    await writeFile(file, "KEEP=file\nNEW=file\n")
    const env: Record<string, string | undefined> = { KEEP: "real" }
    await loadDotenv(file, env)
    expect(env).toEqual({ KEEP: "real", NEW: "file" })
  } finally {
    await rm(dir, { recursive: true })
  }
})

test("loadDotenv fails on a missing file", async () => {
  await expect(loadDotenv("/nonexistent/.env", {})).rejects.toThrow("Dotenv file not found")
})

test("mode files: the shell wins over .env.<mode>.local, which wins over .env.<mode>, which wins over a value Bun read from a file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dotenv-"))
  try {
    await writeFile(join(dir, ".env"), "FROM_BASE=base\nBOTH=base\nSHELL=base\nLOCAL=base\n")
    await writeFile(join(dir, ".env.local"), "FROM_LOCAL=local\n")
    await writeFile(
      join(dir, ".env.staging"),
      "FROM_BASE=staging\nFROM_LOCAL=staging\nBOTH=staging\nSHELL=staging\nNEW=staging\n",
    )
    await writeFile(join(dir, ".env.staging.local"), "BOTH=staging-local\nLOCAL=staging-local\n")
    const env: Record<string, string | undefined> = {
      FROM_BASE: "base",
      BOTH: "base",
      SHELL: "from-shell",
      LOCAL: "base",
      FROM_LOCAL: "local",
    }
    await loadModeDotenv(dir, "staging", env, dir)
    expect(env).toEqual({
      FROM_BASE: "staging",
      FROM_LOCAL: "staging",
      BOTH: "staging-local",
      SHELL: "from-shell",
      LOCAL: "staging-local",
      NEW: "staging",
    })
  } finally {
    await rm(dir, { recursive: true })
  }
})

test("a missing mode file adds nothing", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dotenv-"))
  try {
    const env: Record<string, string | undefined> = { A: "1" }
    await loadModeDotenv(dir, "staging", env, dir)
    expect(env).toEqual({ A: "1" })
  } finally {
    await rm(dir, { recursive: true })
  }
})

test("a mode is letters, digits, - and _", () => {
  for (const mode of ["staging", "ci-2", "a_b", "0", "_x"]) expect(() => assertMode(mode)).not.toThrow()
  for (const mode of ["../x", "a b", "", "a.b", "-x", "--"])
    expect(() => assertMode(mode)).toThrow(
      `Invalid mode "${mode}"; use letters, digits, "-" and "_", not starting with "-"`,
    )
})

test("bunDotenvNames follows Bun: .env.<NODE_ENV>.local last, .env.local skipped under test, any other NODE_ENV reads the development files", () => {
  expect(bunDotenvNames("production")).toEqual([".env", ".env.production", ".env.local", ".env.production.local"])
  expect(bunDotenvNames("test")).toEqual([".env", ".env.test", ".env.test.local"])
  for (const nodeEnv of [undefined, "development", "staging"])
    expect(bunDotenvNames(nodeEnv)).toEqual([".env", ".env.development", ".env.local", ".env.development.local"])
})

test("a value Bun read from .env.<NODE_ENV>.local is replaced by the mode file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dotenv-"))
  try {
    await writeFile(join(dir, ".env.production.local"), "API=localhost\n")
    await writeFile(join(dir, ".env.staging"), "API=staging\n")
    const env: Record<string, string | undefined> = { NODE_ENV: "production", API: "localhost" }
    await loadModeDotenv(dir, "staging", env, dir)
    expect(env.API).toBe("staging")
  } finally {
    await rm(dir, { recursive: true })
  }
})

test("a second loadConfig drops the first one's dotenv values and keeps a variable the config file set", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dotenv-"))
  try {
    await writeFile(join(dir, ".env.staging"), "C378_FROM_MODE=file\n")
    await writeFile(
      join(dir, "hamur.config.ts"),
      'process.env.C378_FROM_CONFIG ??= "config";\nimport { defineConfig } from ' +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "fake" }));\n',
    )
    await loadConfig({ rootDir: dir, mode: "staging" })
    expect(process.env.C378_FROM_MODE).toBe("file")
    await writeFile(join(dir, ".env.staging"), "C378_OTHER=file\n")
    await loadConfig({ rootDir: dir, mode: "staging" })
    expect(process.env.C378_FROM_MODE).toBeUndefined()
    expect(process.env.C378_OTHER).toBe("file")
    expect(process.env.C378_FROM_CONFIG).toBe("config")
    resetDotenv()
    expect(process.env.C378_OTHER).toBeUndefined()
    expect(process.env.C378_FROM_CONFIG).toBe("config")
  } finally {
    delete process.env.C378_FROM_CONFIG
    await rm(dir, { recursive: true })
  }
})
