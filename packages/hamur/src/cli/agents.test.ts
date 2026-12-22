import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run } from "./index.ts"
import { agentsBlock, BEGIN, END, hasAgentsBlock, writeAgents } from "./agents.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { failureText } from "./output.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

let parent: string
let count = 0

beforeAll(async () => {
  parent = await mkdtemp(join(tmpdir(), "hamur-agents-"))
})
afterAll(() => rm(parent, { recursive: true, force: true }))

async function app(
  agents?: string,
  config = "import { defineConfig } from " +
    DEFINE_CONFIG +
    '\nexport default defineConfig(() => ({ framework: "react" }));\n',
): Promise<string> {
  const dir = join(parent, "app-" + ++count)
  await Bun.write(join(dir, "package.json"), '{ "name": "my-app" }\n')
  await Bun.write(join(dir, "hamur.config.ts"), config)
  if (agents !== undefined) await writeFile(join(dir, "AGENTS.md"), agents)
  return dir
}

const options = { framework: "react", manager: "bun" }
const block = agentsBlock("react", "bun")
const read = (dir: string) => readFile(join(dir, "AGENTS.md"), "utf8")

async function cli(...args: string[]) {
  const out: string[] = []
  const err: string[] = []
  const code = await run(args, { out: (line) => out.push(line), err: (line) => err.push(line) })
  return { out, err, code }
}

describe("the block", () => {
  test("names the library, its adapter and the package manager", () => {
    const vue = agentsBlock("vue", "pnpm")
    expect(vue).toStartWith(BEGIN + "\n\n## Hamur\n\nThis app runs on Hamur with Vue (`@hamur/adapter-vue`).\n")
    expect(vue).toContain("Check a change with `pnpm run typecheck`.")
    expect(vue).toContain("`hamur/app`, `hamur/server`, `@hamur/adapter-vue`")
    expect(vue).toEndWith(END)
    expect(agentsBlock("html", "bun")).toContain("with plain HTML (")
  })

  test("says a page names its data in reads, with the function of the library", () => {
    expect(block).toContain("takes their data from `useData(reads)`")
    expect(agentsBlock("angular", "bun")).toContain("takes their data from `injectData(reads)`")
    expect(block).not.toContain(".load.ts")
  })

  test("points at the module table before a package is added, and its heading is the one the skill quotes", async () => {
    const heading = "Use a first-party module before you add a package"
    expect(block).toContain(
      `- Before you add a package, read the section "${heading}" of \`node_modules/hamur/docs/agents/hamur.md\`. Use a \`@hamur/*\` module when one does the job; add a third-party package only when none does.`,
    )
    const skill = await Bun.file(join(import.meta.dir, "../../skills/hamur/SKILL.md")).text()
    expect(skill).toContain(`read the section "${heading}" of \`agents/hamur.md\`; \`bunx hamur module replaces\``)
  })
})

describe("writeAgents", () => {
  test("no AGENTS.md: writes the package name as the title and the block", async () => {
    const dir = await app()
    expect(await writeAgents(dir, options)).toEqual({ line: "Wrote AGENTS.md", code: 0 })
    expect(await read(dir)).toBe("# my-app\n\n" + block + "\n")
  })

  test("an AGENTS.md without markers gets a blank line and the block at the end", async () => {
    const dir = await app("# Notes\n\nmine\n")
    expect(await writeAgents(dir, options)).toEqual({ line: "Wrote AGENTS.md", code: 0 })
    expect(await read(dir)).toBe("# Notes\n\nmine\n\n" + block + "\n")
    const bare = await app("no newline")
    await writeAgents(bare, options)
    expect(await read(bare)).toBe("no newline\n\n" + block + "\n")
  })

  test("an old block is replaced and the text around it stays", async () => {
    const dir = await app("above\n\n" + BEGIN + "\nold\n" + END + "\n\nbelow")
    expect(await writeAgents(dir, options)).toEqual({ line: "Wrote AGENTS.md", code: 0 })
    expect(await read(dir)).toBe("above\n\n" + block + "\n\nbelow")
  })

  test("a second run writes nothing and the bytes are the same", async () => {
    const dir = await app("mine\n")
    await writeAgents(dir, options)
    const first = await read(dir)
    expect(await writeAgents(dir, options)).toEqual({ line: "AGENTS.md is up to date", code: 0 })
    expect(await read(dir)).toBe(first)
  })

  test("CRLF stays CRLF, also on the second run", async () => {
    const dir = await app("above\r\n\r\n" + BEGIN + "\r\nold\r\n" + END + "\r\nbelow\r\n")
    await writeAgents(dir, options)
    const text = await read(dir)
    expect(text).toBe("above\r\n\r\n" + block.replaceAll("\n", "\r\n") + "\r\nbelow\r\n")
    expect(text.replaceAll("\r\n", "")).not.toContain("\n")
    expect(await writeAgents(dir, options)).toEqual({ line: "AGENTS.md is up to date", code: 0 })
    const appended = await app("a\r\nb\r\n")
    await writeAgents(appended, options)
    expect(await read(appended)).toBe("a\r\nb\r\n\r\n" + block.replaceAll("\n", "\r\n") + "\r\n")
  })

  test("--check changes nothing and exits 1 when the block is missing or different, 0 when it is current", async () => {
    const missing = await app("mine\n")
    expect(await writeAgents(missing, { ...options, check: true })).toEqual({
      line: "AGENTS.md is out of date; run hamur agents",
      code: 1,
    })
    expect(await read(missing)).toBe("mine\n")
    const none = await app()
    expect((await writeAgents(none, { ...options, check: true })).code).toBe(1)
    expect(await Bun.file(join(none, "AGENTS.md")).exists()).toBe(false)
    const old = await app(BEGIN + "\nold\n" + END + "\n")
    expect((await writeAgents(old, { ...options, check: true })).code).toBe(1)
    await writeAgents(old, options)
    expect(await writeAgents(old, { ...options, check: true })).toEqual({ line: "AGENTS.md is up to date", code: 0 })
  })

  test("a begin line without an end line, an end line before the begin line and two begin lines are refused", async () => {
    const cases: Array<[string, string, string]> = [
      [BEGIN + "\nx\n", "HAMUR_E0217", `AGENTS.md has ${BEGIN} without ${END}; fix it by hand`],
      [END + "\nx\n" + BEGIN + "\n", "HAMUR_E0218", `AGENTS.md has ${END} before ${BEGIN}; fix it by hand`],
      [
        BEGIN + "\n" + END + "\n" + BEGIN + "\n" + END + "\n",
        "HAMUR_E0219",
        "AGENTS.md has more than one hamur block; keep one",
      ],
    ]
    for (const [text, code, message] of cases) {
      const dir = await app(text)
      await expect(writeAgents(dir, options)).rejects.toThrow(diagnostic(code as "HAMUR_E0217", message))
      expect(await read(dir)).toBe(text)
    }
  })

  test("hasAgentsBlock reads the begin line", async () => {
    expect(await hasAgentsBlock(await app("x\n"))).toBe(false)
    expect(await hasAgentsBlock(await app(BEGIN + "\n"))).toBe(true)
    expect(await hasAgentsBlock(await app())).toBe(false)
  })
})

describe("hamur agents", () => {
  test("loads the config, writes, and says so", async () => {
    const dir = await app("mine\n")
    expect(await cli("agents", dir)).toEqual({ out: ["Wrote AGENTS.md"], err: [], code: 0 })
    expect(await read(dir)).toBe("mine\n\n" + block + "\n")
    expect((await cli("agents", dir)).out).toEqual(["AGENTS.md is up to date"])
  })

  test("--check exits 1 with the line when the file is out of date", async () => {
    const dir = await app("mine\n")
    expect(await cli("agents", dir, "--check")).toEqual({
      out: ["AGENTS.md is out of date; run hamur agents"],
      err: [],
      code: 1,
    })
  })

  test("a marker problem is an error with exit 1", async () => {
    const dir = await app(BEGIN + "\n")
    const result = await cli("agents", dir)
    expect(result.code).toBe(1)
    expect(result.err).toEqual([failureText("HAMUR_E0217", `AGENTS.md has ${BEGIN} without ${END}; fix it by hand`)])
  })

  test("agentRules: false leaves the file as it is", async () => {
    const dir = await app(
      "mine\n",
      "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "react", agentRules: false }));\n',
    )
    expect(await cli("agents", dir)).toEqual({
      out: ["agentRules is false; AGENTS.md is left as it is"],
      err: [],
      code: 0,
    })
    expect(await cli("agents", dir, "--check")).toEqual({
      out: ["agentRules is false; AGENTS.md is left as it is"],
      err: [],
      code: 0,
    })
    expect(await read(dir)).toBe("mine\n")
  })

  test("agentRules must be a boolean", async () => {
    const dir = await app(
      "mine\n",
      "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "react", agentRules: "no" }));\n',
    )
    const result = await cli("agents", dir)
    expect(result.code).toBe(1)
    expect(result.err.join("\n")).toContain('agentRules must be a boolean (got "no")')
  })
})
