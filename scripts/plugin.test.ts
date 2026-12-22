import { expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { docsEntries } from "../apps/web/build/docs-loader.ts"
import { MODULE_REPLACEMENTS } from "../packages/hamur/src/cli/migrate/modules.ts"
import { findCommand } from "../packages/hamur/src/cli/registry.ts"

const ROOT = join(import.meta.dir, "..")
const PLUGIN = join(ROOT, "plugins/hamur")
const SKILLS = ["ask", "improve", "migrate", "report"]
/** What the CLI adds to a command's own options. */
const COMMON = ["help", "debug", "format"]
const CONFIG = ["config", "set", "log-level"]

const json = (path: string) => JSON.parse(readFileSync(join(ROOT, path), "utf8"))
const skill = (name: string) => readFileSync(join(PLUGIN, "skills", name, "SKILL.md"), "utf8")

/** The lines of fenced blocks and the inline code of a Markdown text. */
function codeOf(text: string): string[] {
  const fence = /^```\w*\n([\s\S]*?)^```$/gm
  return [
    ...[...text.matchAll(fence)].flatMap((match) => match[1]!.split("\n")),
    ...[...text.replace(fence, "").matchAll(/`([^`\n]+)`/g)].map((match) => match[1]!),
  ]
}

const commandsOf = (text: string) =>
  codeOf(text).flatMap((code) => {
    const [, name, rest] = /(?:^|bunx )hamur(?:@\S+)? ([a-z][a-z0-9-]*)(.*)$/.exec(code.trim()) ?? []
    return name ? [{ name, flags: [...rest!.matchAll(/--([a-z][a-z-]*)/g)].map((match) => match[1]!) }] : []
  })

test("Claude Code and Codex find the plugin in their marketplace files", () => {
  const claude = json(".claude-plugin/marketplace.json")
  expect(claude).toMatchObject({ name: "hamur", owner: { name: expect.any(String) } })
  expect(claude.plugins).toEqual([{ name: "hamur", source: "./plugins/hamur" }])

  const codex = json(".agents/plugins/marketplace.json")
  expect(codex.name).toBe("hamur")
  expect(codex.plugins).toEqual([
    {
      name: "hamur",
      source: { source: "local", path: "./plugins/hamur" },
      policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
      category: expect.any(String),
    },
  ])
})

test("the plugin has the version of hamur and the docs MCP server", () => {
  expect(json("plugins/hamur/.claude-plugin/plugin.json")).toMatchObject({
    name: "hamur",
    version: json("packages/hamur/package.json").version,
    description: expect.any(String),
  })
  expect(json("plugins/hamur/.mcp.json")).toEqual({
    mcpServers: { "hamur-docs": { type: "http", url: "https://server.hamur.dev/api/mcp" } },
  })
  // Codex reads this file before the one of Claude Code, and then no `.mcp.json`.
  expect(existsSync(join(PLUGIN, "plugin.json"))).toBe(false)
})

test("the plugin has its four skills", () => {
  expect(readdirSync(join(PLUGIN, "skills")).sort()).toEqual(SKILLS)
})

test.each(SKILLS)("the frontmatter of %s is a name and a description", (name) => {
  const frontmatter = /^---\n([\s\S]*?)\n---\n/.exec(skill(name))?.[1]
  expect(Bun.YAML.parse(frontmatter!)).toEqual({ name, description: expect.any(String) })
})

test.each(["ask", "improve", "migrate"])("every docs page that %s names exists", async (name) => {
  const pages = new Set((await docsEntries(join(ROOT, "apps/web"))).map((entry) => entry.path))
  const named = [...skill(name).matchAll(/docs\/([a-z0-9/-]+)\.md/g)].map((match) => `/${match[1]}`)
  expect(named).not.toBeEmpty()
  expect(named.filter((page) => !pages.has(page))).toEqual([])
})

test.each(["improve", "migrate", "report"])("every command and flag of hamur that %s names exists", async (name) => {
  const commands = commandsOf(skill(name))
  expect(commands).not.toBeEmpty()
  const unknown: string[] = []
  for (const { name: called, flags } of commands) {
    const command = await findCommand(called)?.load()
    if (!command) {
      unknown.push(called)
      continue
    }
    const known = [...Object.keys(command.options), ...COMMON, ...(command.loadsConfig ? CONFIG : [])]
    unknown.push(...flags.filter((flag) => !known.includes(flag)).map((flag) => `${called} --${flag}`))
  }
  expect(unknown).toEqual([])
})

test("improve has its five kinds in order", () => {
  const headings = [...skill("improve").matchAll(/^### (.+)$/gm)].map((match) => match[1])
  expect(headings).toEqual(["Types", "Calls", "`shared/`", "Leftovers", "Packages a module replaces"])
})

test.each(["improve", "migrate"])("%s names hamur module replaces, a subcommand of module", async (name) => {
  expect(skill(name)).toContain("hamur module replaces")
  expect((await findCommand("module")!.load()).subcommands).toContain("replaces")
})

test("migrate reads the notes of hamur module replaces from its json output, which is the only one that prints them", () => {
  const sentences = skill("migrate").split(/(?<=\.)\s+/)
  const reading = sentences.filter((text) => text.includes("hamur module replaces") && /\bnotes?\b/.test(text))
  expect(reading).not.toBeEmpty()
  for (const text of reading) expect(text).toContain("--format json")
})

test.each(SKILLS)("%s names no package of the replacement list", (name) => {
  const code = new Set(codeOf(skill(name)))
  expect(MODULE_REPLACEMENTS.map((entry) => entry.package).filter((pkg) => code.has(pkg))).toEqual([])
})

test("report names every field of the issue form", () => {
  const form = Bun.YAML.parse(readFileSync(join(ROOT, ".github/ISSUE_TEMPLATE/bug.yml"), "utf8")) as {
    body: Array<{ attributes: { label: string } }>
  }
  const headings = [...skill("report").matchAll(/`### ([^`]+)`/g)].map((match) => match[1]!)
  expect(headings).toEqual(form.body.map(({ attributes }) => attributes.label))
})
