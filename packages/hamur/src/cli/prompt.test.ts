import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { EventEmitter } from "node:events"
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { initWith } from "./commands/init.ts"
import { confirm, multiselect, PromptCancel, select, type PromptIO } from "./prompt.ts"
import { createOutput } from "./output.ts"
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

function terminal(env: Record<string, string | undefined> = { NO_COLOR: "1" }) {
  const input = new FakeInput()
  const written: string[] = []
  const io: PromptIO = { input, output: { write: (text) => written.push(text) }, env }
  return { input, io, output: () => written.join("") }
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe("select, multiselect and confirm", () => {
  test("select moves with the arrow keys, wraps and answers on Enter; raw mode is left", async () => {
    const { input, io } = terminal()
    const answer = select(io, "Library", [{ value: "react" }, { value: "vue" }, { value: "html" }])
    input.send(UP, DOWN, DOWN, ENTER)
    expect(await answer).toBe("vue")
    expect(input.raw).toEqual([true, false])
    expect(input.paused).toBe(true)
    expect(input.listenerCount("data")).toBe(0)
  })

  test("a chunk with several keys is read key by key, and a CRLF is one Enter", async () => {
    const { input, io } = terminal()
    const answer = select(io, "Library", [{ value: "react" }, { value: "vue" }, { value: "html" }])
    input.send(DOWN + DOWN + "\r\n")
    expect(await answer).toBe("html")
  })

  test("multiselect toggles with Space and returns the picked values in list order", async () => {
    const { input, io } = terminal()
    const answer = multiselect(io, "Modules", [{ value: "auth" }, { value: "blob" }, { value: "db" }])
    input.send(DOWN, " ", DOWN, " ", UP, " ", " ", ENTER)
    expect(await answer).toEqual(["blob", "db"])
  })

  test("multiselect with nothing picked answers an empty list", async () => {
    const { input, io } = terminal()
    const answer = multiselect(io, "Modules", [{ value: "auth" }])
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
      const answer = confirm(io, "Install?", initial)
      input.send(keys)
      expect(await answer).toBe(expected)
    }
  })

  test("Ctrl+C and Ctrl+D reject with PromptCancel, leave raw mode and show the cursor", async () => {
    for (const key of ["\x03", "\x04"]) {
      const { input, io, output } = terminal()
      const answer = select(io, "Library", [{ value: "react" }])
      input.send(key)
      await expect(answer).rejects.toBeInstanceOf(PromptCancel)
      expect(input.raw).toEqual([true, false])
      expect(input.listenerCount("data")).toBe(0)
      expect(output().endsWith("\x1b[?25h")).toBe(true)
    }
  })

  test("the end of the input is a cancel", async () => {
    const { input, io } = terminal()
    const answer = confirm(io, "Install?")
    input.emit("end")
    await expect(answer).rejects.toBeInstanceOf(PromptCancel)
    expect(input.raw).toEqual([true, false])
  })

  test("NO_COLOR keeps escape colors out of the frames", async () => {
    const plain = terminal({ NO_COLOR: "1" })
    const first = select(plain.io, "Library", [{ value: "react", hint: "x" }])
    plain.input.send(ENTER)
    await first
    expect(plain.output()).not.toContain("\x1b[36m")
    expect(plain.output()).not.toContain("\x1b[2m")

    const colored = terminal({})
    const second = select(colored.io, "Library", [{ value: "react", hint: "x" }])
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

  const context = (dir: string, values: Record<string, string | boolean | undefined>, lines: string[] = []) => ({
    root: dir,
    values,
    positionals: [dir],
    debug: false,
    config: {},
    out: createOutput({
      argv: [],
      io: { out: (line) => void lines.push(line), err: () => {} },
      detection: detectReader({ env: {}, stdin: {}, stdout: {}, stderr: {} }),
      format: "text",
    }),
  })

  test("selects vue, answers every question and writes the app with the picked module", async () => {
    const dir = join(parent, "vue-app")
    const { input, io } = terminal()
    const lines: string[] = []
    const done = initWith(context(dir, {}, lines), io)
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
    const done = initWith(context(dir, { "package-manager": "npm", "git-init": true, modules: "seo" }), io)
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
    const done = initWith(context(dir, {}), io)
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
    const done = initWith(context(dir, { framework: undefined }), io)
    for (const key of [ENTER, ENTER, ENTER, "n", "n"]) {
      await tick()
      input.send(key)
    }
    await tick()
    input.send("\x04")
    expect(await done).toBe(130)
    expect(await readdir(parent)).toEqual([])
  })

  test("without a terminal and without --framework it fails with the one message", async () => {
    await expect(initWith(context(join(parent, "none"), {}), undefined)).rejects.toThrow(
      "Missing --framework <id> (one of: react, vue, preact, svelte, solid, html, angular)",
    )
  })

  test("--modules fails before writing on an unknown or unsupported module", async () => {
    const dir = join(parent, "bad")
    await expect(initWith(context(dir, { framework: "react", modules: "nope" }), undefined)).rejects.toThrow(
      'Unknown module "nope"; first-party modules: alpine, auth',
    )
    await expect(initWith(context(dir, { framework: "react", modules: "alpine" }), undefined)).rejects.toThrow(
      "@hamur/alpine supports html; this app uses react",
    )
    expect(await readdir(parent)).toEqual([])
  })
})
