import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { realpathSync } from "node:fs"
import { appendFile, chmod, mkdtemp, mkdir, readFile, rename, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import pkg from "../../package.json" with { type: "json" }
import { commandRoot, run } from "./index.ts"
import * as configs from "./migrate/config.ts"
import { failureText } from "./output.ts"
import { commands } from "./registry.ts"
import { posix } from "../../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const bin = join(import.meta.dir, "../../bin/hamur.ts")
let root: string

async function hamur(...args: string[]) {
  return hamurWith({}, ...args)
}

async function hamurWith(env: Record<string, string>, ...args: string[]) {
  const proc = Bun.spawn([process.execPath, bin, ...args], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1", ...env },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout, stderr, code }
}

beforeAll(async () => {
  root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-cli-")))
  await writeFile(join(root, "package.json"), JSON.stringify({ dependencies: { "@hamur/adapter-react": "1.0.0" } }))
  await mkdir(join(root, "node_modules/@hamur/adapter-react"), { recursive: true })
  await writeFile(
    join(root, "node_modules/@hamur/adapter-react/package.json"),
    JSON.stringify({ name: "@hamur/adapter-react", version: "1.2.3", exports: { "./adapter": "./adapter.js" } }),
  )
  await mkdir(join(root, "modules"))
  await writeFile(
    join(root, "modules/a.ts"),
    `import { defineModule } from ${JSON.stringify(join(import.meta.dir, "../kit/index.ts"))};\nexport default defineModule({ setup() {} });\n`,
  )
  await writeFile(
    join(root, "hamur.config.ts"),
    `import a from "./modules/a.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ preset: "node", use: [a()] }));`,
  )
})
afterAll(() => rm(root, { recursive: true, force: true }))

test("--version prints the core version", async () => {
  const r = await hamur("--version")
  expect(r.code).toBe(0)
  expect(r.stdout.trim()).toBe(pkg.version)
})

test("--help lists every command", async () => {
  const r = await hamur("--help")
  expect(r.code).toBe(0)
  for (const name of [
    "dev",
    "build",
    "preview",
    "generate",
    "typegen",
    "init",
    "info",
    "create-key",
    "warm",
    "down",
    "up",
    "audit",
    "routes",
    "inspect",
    "build-module",
    "package",
  ])
    expect(r.stdout).toContain(name)
  expect(r.stdout).toContain("--format <text|agent|json|jsonl|github>")
})

test("<command> --help prints its usage", async () => {
  const r = await hamur("build", "--help")
  expect(r.code).toBe(0)
  expect(r.stdout).toContain("hamur build [root]")
  expect(r.stdout).toContain("--preset")
  expect(r.stdout).toContain("--force")
})

test("hamur inspect --help prints the usage with its file, root and --target", async () => {
  const r = await hamur("inspect", "--help")
  expect(r.code).toBe(0)
  expect(r.stdout).toStartWith(
    "Print a module's final text after the transform chain of a build\n\nUsage: hamur inspect <file> [root] [--target client|server] [--debug]\n",
  )
})

test("a command that loads the config lists --config, --set and --log-level in its help; one that does not, none", async () => {
  for (const command of [
    "dev",
    "build",
    "generate",
    "preview",
    "deploy",
    "typegen",
    "typecheck",
    "info",
    "routes",
    "inspect",
    "task",
    "down",
    "up",
    "warm",
    "cleanup",
    "db",
    "i18n",
    "cms",
    "polar",
  ]) {
    const r = await hamur(command, "--help")
    expect(r.stdout, command).toContain("\nOptions of every command that loads the config:\n  --config <file>")
    expect(r.stdout, command).toContain("  --set <key>=<value>")
    expect(r.stdout, command).toContain("  --log-level <level>")
  }
  expect((await hamur("init", "--help")).stdout).not.toContain("--config")
}, 60_000)

test("every command's help ends with the --format block", async () => {
  for (const command of [["build"], ["audit"], ["init"], ["info"]]) {
    const r = await hamur(...command, "--help")
    expect(r.code, command.join(" ")).toBe(0)
    expect(r.stdout, command.join(" ")).toEndWith(
      "\nOutput:\n  --format <text|agent|json|jsonl|github>\n                         how the command writes its output; the HAMUR_FORMAT variable sets it too\n",
    )
  }
})

test("build and generate list --trace in their help", async () => {
  for (const command of ["build", "generate"]) {
    const r = await hamur(command, "--help")
    expect(r.code, command).toBe(0)
    expect(r.stdout, command).toContain("[--trace]")
  }
})

test("dev, build, generate and preview list --cpu-prof and --cpu-prof-md in their help; info does not", async () => {
  for (const command of ["dev", "build", "generate", "preview"]) {
    const r = await hamur(command, "--help")
    expect(r.stdout, command).toContain("  --cpu-prof ")
    expect(r.stdout, command).toContain("  --cpu-prof-md ")
  }
  expect((await hamur("info", "--help")).stdout).not.toContain("--cpu-prof")
})

test("hamur dev refuses an --inspect port that is not 1 to 65535, an IPv6 host without brackets and --inspect with --inspect-brk", async () => {
  for (const [flag, got] of [
    ["--inspect=abc", "abc"],
    ["--inspect=127.0.0.1:0", "0"],
    ["--inspect-brk=70000", "70000"],
  ] as const) {
    const r = await hamur("dev", root, flag)
    expect(r.code, flag).toBe(2)
    expect(r.stderr, flag).toBe(
      failureText(
        "HAMUR_E0189",
        flag.slice(0, flag.indexOf("=")) + " port must be an integer from 1 to 65535 (got " + JSON.stringify(got) + ")",
      ) + "\n",
    )
    expect(r.stdout, flag).toBe("next: hamur dev --help   (lists its flags)\n")
  }
  const unbracketed = await hamur("dev", root, "--inspect=::1")
  expect(unbracketed.code).toBe(2)
  expect(unbracketed.stderr).toBe(
    `${failureText("HAMUR_E0188", '--inspect takes an IPv6 host in brackets, as [::1]:9229 (got "::1")')}\n`,
  )
  const noPort = await hamur("dev", root, "--inspect=[::1]")
  expect(noPort.stderr).toBe(
    `${failureText("HAMUR_E0189", '--inspect port must be an integer from 1 to 65535 (got "")')}\n`,
  )
  const both = await hamur("dev", root, "--inspect", "--inspect-brk")
  expect(both.code).toBe(2)
  expect(both.stderr).toBe(`${failureText("HAMUR_E0187", "--inspect and --inspect-brk cannot be combined")}\n`)
})

test("an unknown flag exits 2 with HAMUR_E0234, its fix and no stack", async () => {
  const r = await hamur("info", "--nope")
  expect(r.code).toBe(2)
  expect(r.stderr).toBe(
    failureText("HAMUR_E0234", "Unknown option --nope for hamur info; run hamur info --help for its flags") + "\n",
  )
  expect(r.stdout).toBe("next: hamur info --help   (lists its flags)\n")
})

test("a switch given a value exits 2 with HAMUR_E0235; a value flag without one with HAMUR_E0067", async () => {
  const flagged = await hamur("info", root, "--copy=yes")
  expect([flagged.code, flagged.stderr]).toEqual([
    2,
    failureText("HAMUR_E0235", 'Option --copy takes no value (got "yes")') + "\n",
  ])
  const bare = await hamur("warm", "https://example.com", root, "--concurrency")
  expect([bare.code, bare.stderr]).toEqual([2, failureText("HAMUR_E0067", "--concurrency needs a value") + "\n"])
  const extra = await hamur("info", root, "extra")
  expect([extra.code, extra.stderr]).toEqual([2, failureText("HAMUR_E0068", "Unexpected argument: extra") + "\n"])
})

test("--format is read anywhere before --, the last one wins; a bad or missing value exits 2", async () => {
  const before = await hamur("--format", "text", "info", root, "--format=json")
  expect(JSON.parse(before.stdout).command).toBe("info")
  const bad = await hamur("info", root, "--format", "yaml")
  expect([bad.code, bad.stderr]).toEqual([
    2,
    failureText("HAMUR_E0236", '--format must be one of text, agent, json, jsonl, github (got "yaml")') + "\n",
  ])
  const missing = await hamur("info", root, "--format")
  expect([missing.code, missing.stderr]).toEqual([2, failureText("HAMUR_E0067", "--format needs a value") + "\n"])
  const env = await hamurWith({ HAMUR_FORMAT: "yaml" }, "info", root, "--format", "agent")
  expect(env.stderr).toBe("")
  const warned = await hamurWith({ HAMUR_FORMAT: "yaml" }, "docs")
  expect(warned.stderr.match(/HAMUR_W0237 HAMUR_FORMAT "yaml"/g)).toHaveLength(1)
  expect((await hamur("--format", "json", "--help")).stdout).toStartWith("Usage: hamur <command>")
  expect((await hamur("info", "--format", "json", "--help")).stdout).toStartWith("Print environment")
})

test("--debug shows the stack", async () => {
  const r = await hamur("info", join(root, "missing-dir-without-adapter"), "--debug")
  expect(r.code).toBe(1)
  expect(r.stderr).toContain("    at ")
})

test("an unknown command exits 2 with HAMUR_E0233 and points at hamur --help", async () => {
  const r = await hamur("frobnicate")
  expect(r.code).toBe(2)
  expect(r.stderr).toBe(
    failureText("HAMUR_E0233", 'Unknown command "frobnicate"; run hamur --help for the commands') + "\n",
  )
  expect(r.stdout).toBe("next: hamur --help   (lists the commands)\n")
})

test("init without --framework exits 2 and lists the libraries", async () => {
  const r = await hamur("init", join(root, "new-app"))
  expect(r.code).toBe(2)
  expect(r.stderr).toContain("--framework")
  expect(r.stderr).toContain("react, vue, preact, svelte, solid, html, angular, qwik")
})

test("info prints versions, library, preset, modules and paths", async () => {
  const r = await hamur("info", root)
  expect(r.code).toBe(0)
  expect(r.stdout).toContain(Bun.version)
  expect(r.stdout).toContain("@hamur/adapter-react 1.2.3")
  expect(r.stdout).toContain("node")
  expect(r.stdout).toContain("Modules:\n  ./modules/a.ts")
  expect(r.stdout).toContain(join(root, "app"))
  expect(r.stdout).toContain(join(root, ".output"))
})

test("info --format json has one object with every key as its result", async () => {
  const r = await hamur("info", root, "--format", "json")
  expect(r.code).toBe(0)
  const document = JSON.parse(r.stdout) as { schema: string; result: Record<string, unknown> }
  expect(document.schema).toBe("hamur.info/1")
  const report = document.result
  for (const key of [
    "hamur",
    "bun",
    "node",
    "os",
    "packageManager",
    "framework",
    "adapter",
    "library",
    "preset",
    "experimental",
    "future",
    "modules",
    "layers",
    "rc",
    "config",
    "paths",
    "warnings",
  ])
    expect(report).toHaveProperty(key)
  expect(report).not.toHaveProperty("compatibilityDate")
  expect(report.framework).toBe("react")
  expect(report.adapter).toEqual({ name: "@hamur/adapter-react", version: "1.2.3" })
  expect(report.rc).toEqual([])
  expect(report.config).toBe(join(root, "hamur.config.ts"))
  expect((report.paths as Record<string, string>).rootDir).toBe(root)
})

test("info --markdown starts with a fence and writes the home folder as ~", async () => {
  const r = await hamurWith({ HOME: root, USERPROFILE: root }, "info", root, "--markdown")
  expect(r.code).toBe(0)
  expect(r.stdout.startsWith("```")).toBe(true)
  expect(r.stdout).not.toContain(root)
  expect(posix(r.stdout)).toContain("~/app")
})

test.skipIf(process.platform === "win32")(
  "info --copy sends the block to the first clipboard command on PATH (skipped on Windows: the clipboard command is a sh script)",
  async () => {
    const bins = await mkdtemp(join(tmpdir(), "hamur-cli-bin-"))
    try {
      const captured = join(bins, "captured.txt")
      const script = join(bins, "pbcopy")
      await writeFile(script, `#!/bin/sh\ncat > ${JSON.stringify(captured)}\n`)
      await chmod(script, 0o755)
      const r = await hamurWith({ PATH: bins + ":" + process.env.PATH }, "info", root, "--copy")
      expect(r.code).toBe(0)
      expect(r.stdout).toContain("Copied to the clipboard")
      expect(await readFile(captured, "utf8")).toStartWith("```")
    } finally {
      await rm(bins, { recursive: true, force: true })
    }
  },
)

test("--json is replaced by --format json on every command, with exit 2", async () => {
  for (const args of [
    ["info", root],
    ["routes", root],
    ["audit", root],
    ["module", "search", "x"],
  ]) {
    const r = await hamur(...args, "--json")
    expect([r.code, r.stderr], args.join(" ")).toEqual([
      2,
      failureText("HAMUR_E0238", "--json is replaced by --format json") + "\n",
    ])
  }
  const built = await hamur("build", root, "--json")
  expect([built.code, built.stderr]).toEqual([
    2,
    failureText("HAMUR_E0238", "--json is replaced by --format json; every build writes .output/report.json") + "\n",
  ])
})

test("docs prints the topic URL and rejects a bad topic", async () => {
  expect((await hamur("docs")).stdout.trim()).toBe(pkg.hamur.docsURL)
  expect((await hamur("docs", "routing")).stdout.trim()).toBe(pkg.hamur.docsURL + "/routing")
  const bad = await hamur("docs", "../x")
  expect(bad.code).toBe(2)
  expect(bad.stderr).toContain('Invalid topic "../x"')
})

test.skipIf(process.platform === "win32")(
  "docs --open runs the BROWSER command once with the URL, and BROWSER=none runs nothing (skipped on Windows: the browser is a sh script)",
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-cli-browser-"))
    try {
      const record = join(dir, "record.txt")
      const script = join(dir, "browser.sh")
      await writeFile(script, `#!/bin/sh\necho "$1" >> ${JSON.stringify(record)}\n`)
      await chmod(script, 0o755)
      expect((await hamurWith({ BROWSER: script }, "docs", "routing", "--open")).code).toBe(0)
      for (let i = 0; i < 100 && !(await Bun.file(record).exists()); i++) await Bun.sleep(50)
      expect(await readFile(record, "utf8")).toBe(pkg.hamur.docsURL + "/routing\n")
      await rm(record)
      expect((await hamurWith({ BROWSER: "none" }, "docs", "routing", "--open")).code).toBe(0)
      await Bun.sleep(300)
      expect(await Bun.file(record).exists()).toBe(false)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  },
)

test("--debug sets the build logger to debug", async () => {
  const quiet = await hamur("info", root)
  expect(quiet.stdout).not.toContain("Config loaded")
  const r = await hamur("info", root, "--debug")
  expect(r.code).toBe(0)
  expect(r.stdout).toContain("[hamur] Config loaded file=hamur.config.ts\n")
})

test("info without an adapter fails", async () => {
  const empty = await mkdtemp(join(tmpdir(), "hamur-cli-empty-"))
  try {
    const r = await hamur("info", empty)
    expect(r.code).toBe(1)
    expect(r.stderr).toContain("No Hamur adapter found")
  } finally {
    await rm(empty, { recursive: true })
  }
})

test("create-key prints one base64url line of 32 bytes", async () => {
  const r = await hamur("create-key")
  expect(r.code).toBe(0)
  expect(r.stdout).toMatch(/^[A-Za-z0-9_-]{43}\n$/)
  expect(Buffer.from(r.stdout.trim(), "base64url")).toHaveLength(32)
})

test("create-key --env adds one line and the second run says it is set", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-create-key-"))
  try {
    const first = await hamur("create-key", dir, "--env")
    expect(first.code).toBe(0)
    expect(first.stdout).toBe(`Wrote HAMUR_KEY to ${join(dir, ".env")}\n`)
    const text = await Bun.file(join(dir, ".env")).text()
    expect(text).toMatch(/^HAMUR_KEY=[A-Za-z0-9_-]{43}\n$/)
    const second = await hamur("create-key", dir, "--env")
    expect(second.code).toBe(0)
    expect(second.stdout).toBe(`HAMUR_KEY is already set in ${join(dir, ".env")}\n`)
    expect(await Bun.file(join(dir, ".env")).text()).toBe(text)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("the root of each command is its root positional, not its first", async () => {
  const loaded = new Map(await Promise.all(commands.map(async ({ name, load }) => [name, await load()] as const)))
  const rootOf = (name: string, ...positionals: string[]) => commandRoot(loaded.get(name)!, positionals)
  expect(rootOf("build", "site")).toBe("site")
  expect(rootOf("build")).toBe(".")
  expect(rootOf("inspect", "app/pages/index.vue", "site")).toBe("site")
  expect(rootOf("inspect", "app/pages/index.vue")).toBe(".")
  expect(rootOf("add", "page", "about", "site")).toBe("site")
  expect(rootOf("add", "error", "site")).toBe("site")
  expect(rootOf("warm", "https://example.com", "site")).toBe("site")
  expect(rootOf("migrate", "nuxt", "site")).toBe("site")
  expect(rootOf("db", "new", "add_users", "site")).toBe("site")
  expect(rootOf("db", "new", "add_users")).toBe(".")
  expect(rootOf("db", "migrate", "site")).toBe("site")
  expect(rootOf("task", "run", "db:seed", "site")).toBe("site")
  expect(rootOf("task", "list", "site")).toBe("site")
  expect(rootOf("i18n", "extract", "site")).toBe("site")
  expect(rootOf("cms", "migrate", "site")).toBe("site")
  expect(rootOf("cms", "migrate")).toBe(".")
  expect(rootOf("cms", "import", "wxr", "export.xml", "site")).toBe("site")
  expect(rootOf("cms", "import", "wxr", "export.xml")).toBe(".")
  expect(rootOf("cms", "import", "markdown", "content", "site")).toBe("site")
  expect(rootOf("polar", "sync", "site")).toBe("site")
  expect(rootOf("polar", "check")).toBe(".")
  expect(rootOf("audit", "site")).toBe("site")
  expect(rootOf("dev", "site")).toBe("site")
  expect(rootOf("dev", "logs", "site")).toBe("site")
  expect(rootOf("module", "add", "i18n")).toBe(".")
  expect(rootOf("docs", "routing")).toBe(".")
})

test("dev logs -f reads a new log from its top, however long it is, and drops the line it had half of", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-logs-"))
  const log = join(dir, ".hamur/dev.log")
  await mkdir(join(dir, ".hamur"))
  await writeFile(
    join(dir, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  await writeFile(log, "old line\n")
  const lines: string[] = []
  const written = async (line: string) => {
    const end = Date.now() + 10_000
    while (!lines.includes(line) && Date.now() < end) await Bun.sleep(20)
  }
  const writers = { log: console.log, info: console.info, debug: console.debug }
  const running = run(["dev", "logs", dir, "-f"], { out: (line) => lines.push(line), err: () => {} })
  try {
    await written("old line")
    await appendFile(log, "half")
    await Bun.sleep(600)
    await writeFile(`${log}.new`, "new first\nnew second\n")
    await rename(`${log}.new`, log)
    await written("new second")
  } finally {
    process.emit("SIGINT")
    await running
    Object.assign(console, writers)
    await rm(dir, { recursive: true, force: true })
  }
  expect(lines).toEqual(["old line", "new first", "new second"])
})

test("migrate config counts a config that appeared meanwhile as neither created nor rewritten", async () => {
  const dir = realpathSync(await mkdtemp(join(tmpdir(), "hamur-migrate-")))
  await mkdir(join(dir, "layers/x/app/pages"), { recursive: true })
  await writeFile(join(dir, "hamur.config.ts"), 'export default defineConfig({ extends: ["./layers/x"] })\n')
  await writeFile(join(dir, "layers/x/app/pages/index.ts"), "export default () => 'x'\n")
  const write = configs.writeConfigs
  const spy = spyOn(configs, "writeConfigs").mockImplementation(async (plan) => {
    await writeFile(join(dir, "layers/x/hamur.config.ts"), "// appeared\n")
    return write(plan)
  })
  const lines: string[] = []
  const writers = { log: console.log, info: console.info, debug: console.debug }
  try {
    const out = (line: string) => void lines.push(line)
    expect(await run(["migrate", "config", dir, "--write", "--force"], { out, err: out })).toBe(1)
  } finally {
    spy.mockRestore()
    Object.assign(console, writers)
    await rm(dir, { recursive: true, force: true })
  }
  expect(lines.join("\n")).toContain("Rewrote 1 of 1 configs")
  expect(lines.join("\n")).not.toContain("created")
})
