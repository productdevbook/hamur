import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { EventEmitter } from "node:events"
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { initWith } from "./commands/init.ts"
import { confirm, multiselect, PromptCancel, select, type PromptIO } from "./prompt.ts"
import { createOutput, failureText, type CommandOutput } from "./output.ts"
import { detectReader } from "./reader.ts"

const UP = "\x1b[A"
const DOWN = "\x1b[B"
const ENTER = "\r"

class FakeInput extends EventEmitter {
  raw: boolean[] = []
  paused = true
  setRawMode(mode: boolean) {
    this.raw.push(mode)
  }
  resume() {
    this.paused = false
  }
  pause() {
    this.paused = true
  }
  send(...chunks: string[]) {
    for (const chunk of chunks) this.emit("data", chunk)
  }
}

const FAKE_TTY = { isTTY: true }

/** An `Output` whose reader is `env` on a fake terminal; `prompts` is the fake keyboard and screen. */
function outputOn(
  env: Record<string, string | undefined>,
  options: { tty?: boolean; lines?: string[]; errs?: string[]; format?: "text" | "agent"; argv?: string[] } = {},
) {
  const input = new FakeInput()
  const written: string[] = []
  const prompts: PromptIO = { input, output: { write: (text) => written.push(text) }, env }
  const tty = options.tty === false ? {} : FAKE_TTY
  const out = createOutput({
    argv: options.argv ?? [],
    command: "init",
    io: {
      out: (line) => void options.lines?.push(line),
      err: (line) => void options.errs?.push(line),
      env,
      stdin: tty,
      stdout: tty,
      stderr: tty,
    },
    detection: detectReader({ env, stdin: tty, stdout: tty, stderr: tty }),
    format: options.format ?? "text",
    prompts,
  })
  return { input, out, output: () => written.join("") }
}

const terminal = (env: Record<string, string | undefined> = { NO_COLOR: "1" }) => {
  const { input, out, output } = outputOn({ AI_AGENT: "0", CI: "false", ...env })
  return { input, io: out, output }
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe("select, multiselect and confirm", () => {
  test("select moves with the arrow keys, wraps and answers on Enter; raw mode is left", async () => {
    const { input, io } = terminal()
    const answer = select(io, {
      message: "Library",
      flag: "--framework",
      choices: [{ value: "react" }, { value: "vue" }, { value: "html" }],
    })
    input.send(UP, DOWN, DOWN, ENTER)
    expect(await answer).toBe("vue")
    expect(input.raw).toEqual([true, false])
    expect(input.paused).toBe(true)
    expect(input.listenerCount("data")).toBe(0)
  })

  test("a chunk with several keys is read key by key, and a CRLF is one Enter", async () => {
    const { input, io } = terminal()
    const answer = select(io, {
      message: "Library",
      flag: "--framework",
      choices: [{ value: "react" }, { value: "vue" }, { value: "html" }],
    })
    input.send(DOWN + DOWN + "\r\n")
    expect(await answer).toBe("html")
  })

  test("an arrow key that comes in two chunks is read", async () => {
    const { input, io } = terminal()
    const answer = select(io, {
      message: "Library",
      flag: "--framework",
      choices: [{ value: "react" }, { value: "vue" }, { value: "html" }],
    })
    input.send("\x1b", "[B", "\x1b[", "B", ENTER)
    expect(await answer).toBe("html")
  })

  test("multiselect toggles with Space and returns the picked values in list order", async () => {
    const { input, io } = terminal()
    const answer = multiselect(io, {
      message: "Modules",
      flag: "--modules",
      choices: [{ value: "auth" }, { value: "blob" }, { value: "db" }],
    })
    input.send(DOWN, " ", DOWN, " ", UP, " ", " ", ENTER)
    expect(await answer).toEqual(["blob", "db"])
  })

  test("multiselect with nothing picked answers an empty list", async () => {
    const { input, io } = terminal()
    const answer = multiselect(io, { message: "Modules", flag: "--modules", choices: [{ value: "auth" }] })
    input.send(ENTER)
    expect(await answer).toEqual([])
  })

  test("confirm takes y, n and the default on Enter", async () => {
    for (const [keys, initial, expected] of [
      ["y", false, true],
      ["N", true, false],
      [ENTER, false, false],
      [ENTER, true, true],
    ] as const) {
      const { input, io } = terminal()
      const answer = confirm(io, { message: "Install?", flag: "--install", default: initial })
      input.send(keys)
      expect(await answer).toBe(expected)
    }
  })

  test("Ctrl+C and Ctrl+D reject with PromptCancel, leave raw mode and show the cursor", async () => {
    for (const key of ["\x03", "\x04"]) {
      const { input, io, output } = terminal()
      const answer = select(io, { message: "Library", flag: "--framework", choices: [{ value: "react" }] })
      input.send(key)
      await expect(answer).rejects.toBeInstanceOf(PromptCancel)
      expect(input.raw).toEqual([true, false])
      expect(input.listenerCount("data")).toBe(0)
      expect(output().endsWith("\x1b[?25h")).toBe(true)
    }
  })

  test("the end of the input is a cancel", async () => {
    const { input, io } = terminal()
    const answer = confirm(io, { message: "Install?", flag: "--install", default: false })
    input.emit("end")
    await expect(answer).rejects.toBeInstanceOf(PromptCancel)
    expect(input.raw).toEqual([true, false])
  })

  test("NO_COLOR keeps escape colors out of the frames", async () => {
    const plain = terminal({ NO_COLOR: "1" })
    const first = select(plain.io, {
      message: "Library",
      flag: "--framework",
      choices: [{ value: "react", hint: "x" }],
    })
    plain.input.send(ENTER)
    await first
    expect(plain.output()).not.toContain("\x1b[36m")
    expect(plain.output()).not.toContain("\x1b[2m")

    const colored = terminal({})
    const second = select(colored.io, {
      message: "Library",
      flag: "--framework",
      choices: [{ value: "react", hint: "x" }],
    })
    colored.input.send(ENTER)
    await second
    expect(colored.output()).toContain("\x1b[36m")
  })
})

describe("hamur init asks its questions", () => {
  let parent: string
  beforeEach(async () => {
    parent = await mkdtemp(join(tmpdir(), "hamur-prompt-"))
  })
  afterEach(() => rm(parent, { recursive: true, force: true }))

  const context = (dir: string, values: Record<string, string | boolean | undefined>, out: CommandOutput) => ({
    root: dir,
    values,
    positionals: [dir],
    debug: false,
    config: {},
    out,
  })

  test("selects vue, answers every question and writes the app with the picked module", async () => {
    const dir = join(parent, "vue-app")
    const lines: string[] = []
    const { input, out } = outputOn({ AI_AGENT: "0", CI: "false", NO_COLOR: "1" }, { lines })
    const done = initWith(context(dir, {}, out))
    await tick()
    input.send(DOWN, ENTER)
    await tick()
    input.send(ENTER)
    await tick()
    input.send(ENTER)
    await tick()
    input.send("n")
    await tick()
    input.send("n")
    await tick()
    input.send(" ", ENTER)
    expect(await done).toBeUndefined()

    const manifest = JSON.parse(await readFile(join(dir, "package.json"), "utf8"))
    expect(manifest.dependencies["@hamur/adapter-vue"]).toBeDefined()
    expect(manifest.dependencies["@hamur/auth"]).toBeDefined()
    expect(await readFile(join(dir, "hamur.config.ts"), "utf8")).toContain('"@hamur/auth"')
    expect(lines).toContain("Added @hamur/auth to hamur.config.ts")
    expect(await Bun.file(join(dir, ".git")).exists()).toBe(false)
  })

  test("a passed flag skips its question", async () => {
    const dir = join(parent, "skipped")
    const { input, io, output } = terminal()
    const done = initWith(context(dir, { "package-manager": "npm", "git-init": true, modules: "seo" }, io))
    for (const key of [ENTER, ENTER]) {
      await tick()
      input.send(key)
    }
    await tick()
    input.send("n")
    expect(await done).toBeUndefined()
    expect(output()).not.toContain("Package manager")
    expect(output()).not.toContain("Modules")
    expect(output()).not.toContain("git repository")
    expect(JSON.parse(await readFile(join(dir, "package.json"), "utf8")).dependencies["@hamur/seo"]).toBeDefined()
  })

  test("Ctrl+C returns 130 and writes nothing", async () => {
    const dir = join(parent, "cancelled")
    const { input, io } = terminal()
    const done = initWith(context(dir, {}, io))
    await tick()
    input.send(ENTER)
    await tick()
    input.send("\x03")
    expect(await done).toBe(130)
    expect(await readdir(parent)).toEqual([])
  })

  test("Ctrl+C in the last question also writes nothing", async () => {
    const dir = join(parent, "late")
    const { input, io } = terminal()
    const done = initWith(context(dir, { framework: undefined }, io))
    for (const key of [ENTER, ENTER, ENTER, "n", "n"]) {
      await tick()
      input.send(key)
    }
    await tick()
    input.send("\x04")
    expect(await done).toBe(130)
    expect(await readdir(parent)).toEqual([])
  })

  const shown = (dir: string) => (process.platform === "win32" ? `'${dir}'` : dir)

  const noTerminal = (options: Parameters<typeof outputOn>[1] = {}, env: Record<string, string | undefined> = {}) =>
    outputOn({ AI_AGENT: "0", CI: "false", ...env }, { tty: false, ...options })

  test("without a terminal and without --framework it writes no file, names the flag and is a usage error", async () => {
    const dir = join(parent, "none")
    const lines: string[] = []
    const errs: string[] = []
    const { out } = noTerminal({ lines, errs, argv: ["init", dir] })
    let code: number | undefined
    try {
      await initWith(context(dir, {}, out))
    } catch (error) {
      code = out.fail(error)
    }
    expect(out.end(code ?? 0)).toBe(2)
    expect(await readdir(parent)).toEqual([])
    expect(lines).toEqual([
      `next: hamur init ${shown(dir)} --framework '<id>'   (one of: react, vue, preact, svelte, solid, html, angular, qwik)`,
    ])
    expect(errs.join("\n")).toBe(
      failureText(
        "HAMUR_E0168",
        "Missing --framework <id> (one of: react, vue, preact, svelte, solid, html, angular, qwik)",
      ),
    )
  })

  test("in the agent format it is the report, with the verdict first", async () => {
    const dir = join(parent, "none")
    const lines: string[] = []
    const { out } = noTerminal({ lines, format: "agent", argv: ["init", dir] }, { CLAUDECODE: "1" })
    let code: number | undefined
    try {
      await initWith(context(dir, {}, out))
    } catch (error) {
      code = out.fail(error)
    }
    expect(out.end(code ?? 0)).toBe(2)
    expect(lines[0]).toBe("hamur init: action required. 1 error.")
    expect(lines[1]).toStartWith("error HAMUR_E0168 Missing --framework <id> (one of: react, vue,")
    expect(lines.at(-1)).toStartWith(`next: hamur init ${shown(dir)} --framework '<id>'   (one of: react,`)
    expect(await readdir(parent)).toEqual([])
  })

  test("a template that is not a starter's still names the libraries it has in the missing --framework", async () => {
    const { out } = noTerminal()
    const error = await initWith(context(join(parent, "x"), { template: "blog" }, out)).catch((thrown) => thrown)
    expect(error.code).toBe("HAMUR_E0168")
    expect(error.text).toMatch(/^Missing --framework <id> \(one of: [a-z, ]+\)$/)
    expect(error.text).not.toContain("angular")
    out.end(2)
  })

  test("--framework with no terminal asks nothing and writes the app with every default", async () => {
    const dir = join(parent, "plain")
    const { out } = noTerminal()
    expect(await initWith(context(dir, { framework: "react" }, out))).toBeUndefined()
    expect(
      JSON.parse(await readFile(join(dir, "package.json"), "utf8")).dependencies["@hamur/adapter-react"],
    ).toBeDefined()
    expect(await Bun.file(join(dir, ".git")).exists()).toBe(false)
    out.end(0)
  })

  test("GEMINI_CLI=1 on a fake terminal asks no question and never touches the keyboard", async () => {
    const dir = join(parent, "gemini")
    const errs: string[] = []
    const lines: string[] = []
    const { input, out, output } = outputOn(
      { GEMINI_CLI: "1", NO_COLOR: "1" },
      { errs, lines, format: "agent", argv: ["init", dir] },
    )
    expect(out.interactive).toBe(false)
    expect(out.prompts).toBeUndefined()
    let code = 0
    try {
      await initWith(context(dir, {}, out))
    } catch (error) {
      code = out.fail(error)
    }
    expect(code).toBe(2)
    expect(output()).toBe("")
    expect(input.raw).toEqual([])
    expect(input.listenerCount("data")).toBe(0)
    expect(await readdir(parent)).toEqual([])
    out.end(code)
  })

  test("a terminal with AI_AGENT or CLAUDECODE set is not asked either", () => {
    for (const env of [{ AI_AGENT: "claude-code" }, { CLAUDECODE: "1" }]) {
      const { out } = outputOn(env)
      expect(out.interactive).toBe(false)
      out.end(0)
    }
  })

  test("--modules fails before writing on an unknown or unsupported module", async () => {
    const dir = join(parent, "bad")
    const { out } = noTerminal()
    await expect(initWith(context(dir, { framework: "react", modules: "nope" }, out))).rejects.toThrow(
      'Unknown module "nope"; first-party modules: alpine, auth',
    )
    await expect(initWith(context(dir, { framework: "react", modules: "alpine" }, out))).rejects.toThrow(
      "@hamur/alpine supports html; this app uses react",
    )
    expect(await readdir(parent)).toEqual([])
    out.end(1)
  })
})

describe("a question that cannot be asked", () => {
  const choices = [{ value: "react" }, { value: "vue" }]
  function silent() {
    const lines: string[] = []
    const { out, input, output } = outputOn({ AI_AGENT: "0", CI: "false" }, { tty: false, lines })
    return { out, input, output, lines }
  }

  test("a default is returned and nothing is written or read", async () => {
    const { out, input, output, lines } = silent()
    expect(await select(out, { message: "Library", flag: "--framework", default: "vue", choices })).toBe("vue")
    expect(await confirm(out, { message: "Install?", flag: "--install", default: true })).toBe(true)
    expect(await multiselect(out, { message: "Modules", flag: "--modules", choices })).toEqual([])
    expect([lines, output(), input.raw, input.listenerCount("data")]).toEqual([[], "", [], 0])
    out.end(0)
  })

  test("without a default it writes the next line and throws the question's code", async () => {
    const { out, lines } = silent()
    await expect(
      select(out, {
        message: "Library",
        flag: "--framework",
        missing: "HAMUR_E0168",
        missingText: "Missing --framework <id>",
        choices,
      }),
    ).rejects.toMatchObject({ code: "HAMUR_E0168", text: "Missing --framework <id>" })
    out.end(2)
    expect(lines).toEqual(["next: hamur --framework '<id>'   (one of: react, vue)"])
  })

  test("without a code it is the flag that needs a value", async () => {
    const { out } = silent()
    await expect(select(out, { message: "Library", flag: "--framework", choices })).rejects.toMatchObject({
      code: "HAMUR_E0067",
      text: "--framework needs a value",
    })
    out.end(2)
  })
})
