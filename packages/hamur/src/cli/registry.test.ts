import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { run, type Io } from "./index.ts"
import { commands } from "./registry.ts"

const consoleWriters = { log: console.log, info: console.info, debug: console.debug }
const known = [...commands]

afterEach(() => {
  commands.splice(0, commands.length, ...known)
  Object.assign(console, consoleWriters)
})

async function hamur(...argv: string[]) {
  const stdout: string[] = []
  const stderr: string[] = []
  const io: Io = { out: (line) => void stdout.push(line), err: (line) => void stderr.push(line), env: {} }
  const code = await run(argv, io)
  return { code, stdout: stdout.join("\n"), stderr: stderr.join("\n") }
}

test.each<[string[], number]>([
  [["--help"], 0],
  [["--version"], 0],
  [["frobnicate"], 2],
  [["build", "--format", "xml"], 2],
  [["build", "--json"], 2],
])("hamur %j loads no command module", async (argv, code) => {
  const loads = commands.map((command) => spyOn(command, "load"))
  try {
    expect((await hamur(...argv)).code).toBe(code)
    for (const load of loads) expect(load).not.toHaveBeenCalled()
  } finally {
    for (const load of loads) load.mockRestore()
  }
})

test("a command's own help loads that command only", async () => {
  const loads = commands.map((command) => spyOn(command, "load"))
  try {
    expect((await hamur("info", "--help")).code).toBe(0)
    expect(commands.filter((_, index) => loads[index]!.mock.calls.length).map(({ name }) => name)).toEqual(["info"])
  } finally {
    for (const load of loads) load.mockRestore()
  }
})

describe.each<[string[]]>([[[]], [["--help"]]])("a command module that throws while it loads, run with %j", (flags) => {
  test("is a failure in the command's format", async () => {
    const load = () => Promise.reject(new Error("the module is broken"))
    commands.push({ name: "broken", summary: "Never loads", load })

    const text = await hamur("broken", ...flags)
    expect([text.code, text.stdout, text.stderr]).toEqual([1, "", "error: the module is broken"])

    const json = await hamur("broken", ...flags, "--format", "json")
    expect(json.code).toBe(1)
    expect(JSON.parse(json.stdout)).toMatchObject({
      command: "broken",
      status: "failed",
      diagnostics: [{ severity: "error", message: "the module is broken" }],
    })
  })
})
