import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { run, type Io } from "../../packages/hamur/src/cli/index.ts"
import { commands } from "../../packages/hamur/src/cli/registry.ts"
import { inspectorUrl } from "../../packages/hamur/src/dev/runner-protocol.ts"

const docsSite = import.meta.dir
const page = await Bun.file(join(docsSite, "content/02.91-cli.md")).text()

const EVERY = ["--help", "--debug", "--format"]
const CONFIG = ["--config", "--set", "--log-level"]
const PROFILE = ["--cpu-prof", "--cpu-prof-md"]

const flagsOf = (text: string): string[] => [...new Set(text.match(/--[a-z][a-z-]*/g) ?? [])]

async function help(name: string): Promise<string> {
  const lines: string[] = []
  const io: Io = { out: (line) => lines.push(line), err: (line) => lines.push(line) }
  expect(await run([name, "--help"], io)).toBe(0)
  return lines.join("\n")
}

/** The flags in the first column of the tables under each `### hamur <name>` heading. */
function pageFlags(): Map<string, string[]> {
  const found = new Map<string, string[]>()
  for (const section of page.split(/^### /m).slice(1)) {
    const name = /^`hamur ([a-z0-9-]+)/.exec(section)?.[1]
    if (!name) continue
    const flags = section
      .split("\n")
      .flatMap((line) => /^\| `([^`]+)` \|/.exec(line)?.[1] ?? [])
      .flatMap(flagsOf)
    found.set(name, [...new Set(flags)])
  }
  return found
}

/** The commands in the second column of the row of the shared-options table whose first column starts with `first`. */
function commandsOfRow(first: string): string[] {
  const row = page.split("\n").find((line) => line.startsWith(`| \`${first}\``))
  expect(row).toBeDefined()
  return [...(row!.split(" | ")[1] ?? "").matchAll(/`([a-z0-9-]+)`/g)].map((match) => match[1]!).sort()
}

describe("the CLI page", () => {
  test("has a section for every command", () => {
    expect([...pageFlags().keys()].sort()).toEqual(commands.map((command) => command.name).sort())
  })

  test.each(commands.map((command) => command.name))("hamur %s lists the flags its --help lists", async (name) => {
    const own = (flags: string[]) => flags.filter((flag) => ![...EVERY, ...CONFIG, ...PROFILE].includes(flag)).sort()
    expect(own(pageFlags().get(name) ?? [])).toEqual(own(flagsOf(await help(name))))
  })

  test("names the commands that take --config, --set and --log-level, and those that take --cpu-prof", async () => {
    const withConfig: string[] = []
    const withProfile: string[] = []
    for (const { name } of commands) {
      const text = await help(name)
      if (text.includes("--config")) withConfig.push(name)
      if (text.includes("--cpu-prof")) withProfile.push(name)
    }
    expect(commandsOfRow("--config")).toEqual(withConfig.sort())
    expect(commandsOfRow("--cpu-prof")).toEqual(withProfile.sort())
  })
})

describe("the CLI output page", () => {
  const golden = join(docsSite, "../../packages/hamur/src/cli/fixtures/output")
  const copies: Array<[string, string]> = [
    ["text.txt", "text.stdout"],
    ["text-stderr.txt", "text.stderr"],
    ["agent.txt", "agent.stdout"],
    ["json.json", "json.stdout"],
    ["jsonl.txt", "jsonl.stdout"],
    ["github.txt", "github.stdout"],
    ["github-stderr.txt", "github.stderr"],
  ]

  test.each(copies)("samples/cli/output/%s is the golden file %s", async (sample, fixture) => {
    expect(await Bun.file(join(docsSite, "samples/cli/output", sample)).text()).toBe(
      await Bun.file(join(golden, fixture)).text(),
    )
  })

  test("the CLI reference names no --json flag in its tables, and the output page shows every format", async () => {
    expect(pageFlags().get("routes")).not.toContain("--json")
    expect(page.split("\n").filter((line) => line.startsWith("| `--json"))).toEqual([])
    const output = await Bun.file(join(docsSite, "content/02.915-cli-output.md")).text()
    for (const format of ["text", "agent", "json", "jsonl", "github"]) expect(output).toContain(`### \`${format}\``)
  })
})

describe("the shell samples of the CLI and dev server pages", () => {
  const files = [...new Bun.Glob("{cli,dev-server}/*.sh").scanSync({ cwd: join(docsSite, "samples") })].sort()

  test.each(files)("%s uses real commands and flags", async (file) => {
    const lines = (await Bun.file(join(docsSite, "samples", file)).text()).split("\n").filter(Boolean)
    for (const line of lines) {
      const words = line.split(/\s+/).filter((word) => !/^[A-Z_]+=/.test(word))
      expect(words[0]).toBe("hamur")
      const command = commands.find((item) => item.name === words[1])
      expect(command, line).toBeDefined()
      const known = flagsOf(await help(command!.name))
      for (const word of words.slice(2).filter((item) => item.startsWith("--")))
        expect(known, line).toContain(word.split("=")[0]!)
    }
  })

  test("launch.json attaches to the address hamur dev --inspect prints", async () => {
    const launch = (await Bun.file(join(docsSite, "samples/dev-server/launch.json")).json()) as {
      configurations: Array<{ type: string; request: string; url: string }>
      compounds: Array<{ configurations: string[] }>
    }
    const [server, browser] = launch.configurations
    expect(server).toMatchObject({
      type: "bun",
      request: "attach",
      url: inspectorUrl({ host: "127.0.0.1", port: 9229, brk: false }),
    })
    expect(browser).toMatchObject({ type: "chrome", request: "launch", url: "http://localhost:3000" })
    expect(launch.compounds[0]!.configurations).toHaveLength(2)
  })
})
