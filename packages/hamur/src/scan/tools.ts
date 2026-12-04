import { readdir } from "node:fs/promises"
import { basename, join } from "node:path"
import { tokenize, type Token } from "./tokens.ts"
import { NO_IGNORE, type Ignore } from "./ignore.ts"
import { ScanError } from "./pages.ts"
import { TOOL_ANNOTATION_KEYS } from "../shared/tool-annotations.ts"
import type { ToolEntry } from "./types.ts"

const FILE = /^(.+?)(\.server|\.client)?\.(ts|js|mjs)$/
const IGNORED_FILE = /\.(test|spec)\.[^/]+$|\.d\.ts$/
export const TOOL_NAME = /^[A-Za-z0-9_.-]{1,128}$/

export interface ScanToolsOptions {
  toolsDir: string
  ignore?: Ignore
}

const isPunct = (token: Token | undefined, value: string): boolean => token?.type === "punct" && token.value === value

function checkExposedTo(tokens: Token[], at: number, label: string): void {
  if (!isPunct(tokens[at + 1], ":") || !isPunct(tokens[at + 2], "[")) return
  let index = 0
  for (let i = at + 3; i < tokens.length; i += 2) {
    const token = tokens[i]!
    if (token.type !== "string") return
    let origin = false
    try {
      origin = new URL(token.value).origin === token.value
    } catch {}
    if (!origin)
      throw new ScanError(
        "HAMUR_E1077",
        `exposedTo[${index}] ${JSON.stringify(token.value)} must be an origin such as "https://agent.example"`,
        { at: label },
      )
    if (!isPunct(tokens[i + 1], ",")) return
    index++
  }
}

function checkAnnotations(tokens: Token[], at: number, label: string): void {
  if (!isPunct(tokens[at + 1], ":") || !isPunct(tokens[at + 2], "{")) return
  let depth = 0
  for (let i = at + 2; i < tokens.length; i++) {
    const token = tokens[i]!
    if (token.type === "punct") {
      if (token.value === "{" || token.value === "(" || token.value === "[" || token.value === "${") depth++
      else if (token.value === "}" || token.value === ")" || token.value === "]") {
        depth--
        if (depth === 0) return
      }
      continue
    }
    if (
      depth !== 1 ||
      (token.type !== "name" && token.type !== "string") ||
      !(isPunct(tokens[i - 1], "{") || isPunct(tokens[i - 1], ","))
    )
      continue
    const next = tokens[i + 1]
    if (!(isPunct(next, ":") || isPunct(next, ",") || isPunct(next, "}"))) continue
    if (!(TOOL_ANNOTATION_KEYS as readonly string[]).includes(token.value))
      throw new ScanError(
        "HAMUR_E1078",
        `annotations has no key ${JSON.stringify(token.value)}; it takes ${TOOL_ANNOTATION_KEYS.join(", ")}`,
        { at: label },
      )
  }
}

/** The `name` property of the object literal in `export default defineTool({ … })`, `null` when there is none. */
function readName(label: string, source: string, loader: "ts" | "js"): string | null {
  let code: string
  try {
    code = new Bun.Transpiler({ loader }).transformSync(source)
  } catch (error) {
    throw new ScanError("HAMUR_E1079", error instanceof Error ? error.message : String(error), { at: label })
  }
  const tokens = tokenize(code)
  const start = tokens.findIndex(
    (token, i) =>
      token.value === "export" &&
      tokens[i + 1]?.value === "default" &&
      tokens[i + 2]?.value === "defineTool" &&
      isPunct(tokens[i + 3], "(") &&
      isPunct(tokens[i + 4], "{"),
  )
  if (start === -1) throw new ScanError("HAMUR_E1080", `${label} must export default defineTool({ … })`)
  let depth = 0
  let name: string | null = null
  for (let i = start + 4; i < tokens.length; i++) {
    const token = tokens[i]!
    if (token.type === "punct") {
      if (token.value === "{" || token.value === "(" || token.value === "[" || token.value === "${") depth++
      else if (token.value === "}" || token.value === ")" || token.value === "]") {
        depth--
        if (depth === 0) break
      }
      continue
    }
    if (
      depth === 1 &&
      (token.type === "name" || token.type === "string") &&
      (isPunct(tokens[i - 1], "{") || isPunct(tokens[i - 1], ","))
    ) {
      if (token.value === "exposedTo") checkExposedTo(tokens, i, label)
      else if (token.value === "annotations") checkAnnotations(tokens, i, label)
    }
    if (depth !== 1 || token.value !== "name" || (token.type !== "name" && token.type !== "string")) continue
    const before = tokens[i - 1]
    if (!isPunct(before, "{") && !isPunct(before, ",")) continue
    const value = tokens[i + 2]
    const literal =
      isPunct(tokens[i + 1], ":") &&
      (value?.type === "string" || value?.type === "template") &&
      (isPunct(tokens[i + 3], ",") || isPunct(tokens[i + 3], "}"))
    if (!literal) throw new ScanError("HAMUR_E1081", `name must be a string literal`, { at: label })
    name = value!.value
  }
  return name
}

/** One tool file: its name is the `name` of its `defineTool` call, else the file name. */
export async function toolFromFile(path: string, label: string): Promise<ToolEntry> {
  const match = FILE.exec(basename(path))
  if (!match) throw new ScanError("HAMUR_E1082", `${label} must be a .ts, .js or .mjs file`)
  if (match[2])
    throw new ScanError("HAMUR_E1083", `tools run in the browser only; drop the ${match[2]} suffix`, { at: label })
  const name = readName(label, await Bun.file(path).text(), match[3] === "ts" ? "ts" : "js") ?? match[1]!
  if (!TOOL_NAME.test(name))
    throw new ScanError(
      "HAMUR_E1084",
      `tool name "${name}" must be 1 to 128 characters of A-Z, a-z, 0-9, "_", "-", "."`,
      { at: label },
    )
  return { name, path }
}

/** Tool files: `app/tools/<name>.ts`, read without running them, in file name order. */
export async function scanTools({ toolsDir, ignore = NO_IGNORE }: ScanToolsOptions): Promise<ToolEntry[]> {
  let entries
  try {
    entries = await readdir(toolsDir, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  const files = entries
    .filter(
      (entry) =>
        entry.isFile() &&
        !entry.name.startsWith(ignore.prefix) &&
        !entry.name.startsWith(".") &&
        !IGNORED_FILE.test(entry.name) &&
        !ignore.ignored(join(toolsDir, entry.name)),
    )
    .map((entry) => entry.name)
    .sort()
  const tools: ToolEntry[] = []
  for (const file of files) {
    if (!FILE.test(file)) continue
    const { name, path } = await toolFromFile(join(toolsDir, file), `app/tools/${file}`)
    const clash = tools.find((other) => other.name === name)
    if (clash) throw new ScanError("HAMUR_E1085", `Two tools named "${name}": ${clash.path} and ${path}`)
    tools.push({ name, path })
  }
  return tools
}
