import { mkdir, readFile, stat } from "node:fs/promises"
import { basename, dirname, join, resolve } from "node:path"
import { ADAPTER_NAMES } from "../adapter/load.ts"
import { CliError } from "./types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export const BEGIN = "<!-- hamur:begin -->"
export const END = "<!-- hamur:end -->"

/** The block with its markers, lines joined by `\n`. */
export function agentsBlock(framework: string, manager: string): string {
  const adapter = "@hamur/adapter-" + framework
  return [
    BEGIN,
    "",
    "## Hamur",
    "",
    `This app runs on Hamur with ${ADAPTER_NAMES[framework as keyof typeof ADAPTER_NAMES] ?? framework} (\`${adapter}\`).`,
    "",
    "- Read `node_modules/hamur/docs/agents/hamur.md` first, then the page of your topic in `node_modules/hamur/docs/`. They match the installed version.",
    `- Pages are \`app/pages/\`, layouts \`app/layouts/\`, server code is \`server/\` as \`defineHandler\`. \`app/\` holds no server code.`,
    `- A page or layout names the handlers it shows in \`export const reads = { post: read(getPost, { id: param("id") }) }\` and takes their data from \`${framework === "angular" ? "injectData" : "useData"}(reads)\`.`,
    `- Import every name where you use it, from \`hamur/app\`, \`hamur/server\`, \`${adapter}\`, a module or a relative path. There are no auto-imports.`,
    '- Before you add a package, read the section "Use a first-party module before you add a package" of `node_modules/hamur/docs/agents/hamur.md`. Use a `@hamur/*` module when one does the job; add a third-party package only when none does.',
    "- `.hamur/` and `.output/` are generated: never edit them. Config is `hamur.config.ts`.",
    `- Check a change with \`${manager} run typecheck\`.`,
    "- While `hamur dev` runs, `.hamur/dev.lock` has its `mcp` URL: call `get_errors` after an edit and `get_routes` or `get_page` before guessing a route.",
    "",
    END,
  ].join("\n")
}

export interface AgentsOptions {
  framework: string
  manager: string
  check?: boolean
}

/** What `hamur agents` prints and exits with. */
export interface AgentsResult {
  line: string
  code: number
}

/** The text with its block set to `block`, or the reason it cannot be. */
function applyBlock(text: string, block: string, name: string): { next: string } | { error: CliError } {
  const eol = /\r\n|\n|\r/.exec(text)?.[0] ?? "\n"
  const lines = text.match(/[^\r\n]*(?:\r\n|\n|\r)|[^\r\n]+$/g) ?? []
  const marks = (marker: string) =>
    lines.flatMap((line, index) => (line.replace(/[\r\n]+$/, "").trim() === marker ? [index] : []))
  const begins = marks(BEGIN)
  const ends = marks(END)
  if (begins.length > 1) return { error: new CliError("HAMUR_E0219", diagnostic("HAMUR_E0219", {})) }
  if (begins.length === 0 && ends.length === 0) {
    if (text === "") return { next: `# ${name}${eol}${eol}${block.replaceAll("\n", eol)}${eol}` }
    const ended = /[\r\n]$/.test(text) ? "" : eol
    return { next: text + ended + eol + block.replaceAll("\n", eol) + eol }
  }
  if (begins.length === 0 || ends.length === 0) {
    if (begins.length) return { error: new CliError("HAMUR_E0217", diagnostic("HAMUR_E0217", {})) }
    return { error: new CliError("HAMUR_E0218", diagnostic("HAMUR_E0218", {})) }
  }
  const begin = begins[0]!
  const end = ends.find((index) => index > begin)
  if (end === undefined) return { error: new CliError("HAMUR_E0218", diagnostic("HAMUR_E0218", {})) }
  const tail = /[\r\n]+$/.exec(lines[end]!)?.[0] ?? ""
  const next = lines.slice(0, begin).join("") + block.replaceAll("\n", eol) + tail + lines.slice(end + 1).join("")
  return { next }
}

/** `hamur agents`: the only writer of the agent rules block of `<rootDir>/AGENTS.md`; the rest of the file is kept as it is. */
export async function writeAgents(
  rootDir: string,
  { framework, manager, check }: AgentsOptions,
): Promise<AgentsResult> {
  const file = join(rootDir, "AGENTS.md")
  const existing = (await stat(file).catch(() => undefined)) ? await readFile(file, "utf8") : undefined
  const name = await readFile(join(rootDir, "package.json"), "utf8").then(
    (source) => (JSON.parse(source) as { name?: unknown }).name,
    () => undefined,
  )
  const applied = applyBlock(
    existing ?? "",
    agentsBlock(framework, manager),
    typeof name === "string" && name ? name : basename(resolve(rootDir)),
  )
  if ("error" in applied) throw applied.error
  if (applied.next === existing) return { line: "AGENTS.md is up to date", code: 0 }
  if (check) return { line: "AGENTS.md is out of date; run hamur agents", code: 1 }
  await mkdir(dirname(file), { recursive: true })
  await Bun.write(file, applied.next)
  return { line: "Wrote AGENTS.md", code: 0 }
}

/** Whether `<rootDir>/AGENTS.md` holds a begin line, which is when `hamur upgrade --dry-run` says it would change it. */
export async function hasAgentsBlock(rootDir: string): Promise<boolean> {
  const text = await readFile(join(rootDir, "AGENTS.md"), "utf8").catch(() => "")
  return text.split(/\r\n|\n|\r/).some((line) => line.trim() === BEGIN)
}
