import { relative } from "node:path"
import { transpiledScripts } from "./page-meta.ts"
import { ScanError } from "./pages.ts"
import { tokenize, type Token } from "./tokens.ts"
import type { PageToolEntry, RouteRecord, ToolEntry } from "./types.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const scanner = new Bun.Transpiler({ loader: "js" })

const isPunct = (token: Token | undefined, value: string): boolean => token?.type === "punct" && token.value === value
const opens = (token: Token) =>
  token.value === "{" || token.value === "(" || token.value === "[" || token.value === "${"
const closes = (token: Token) => token.value === "}" || token.value === ")" || token.value === "]"

/** The string-literal `name` of each `defineTool({ … })` inside the array that `const tools = [ … ]` holds. */
function literalNames(tokens: Token[]): string[] {
  const declared = tokens.findIndex(
    (token, i) =>
      token.value === "tools" && token.type === "name" && isPunct(tokens[i + 1], "=") && isPunct(tokens[i + 2], "["),
  )
  if (declared === -1) return []
  const names: string[] = []
  let depth = 0
  for (let i = declared + 2; i < tokens.length; i++) {
    const token = tokens[i]!
    if (token.type === "punct") {
      if (opens(token)) depth++
      else if (closes(token) && --depth === 0) break
    }
    if (
      token.value !== "defineTool" ||
      token.type !== "name" ||
      !isPunct(tokens[i + 1], "(") ||
      !isPunct(tokens[i + 2], "{")
    )
      continue
    let inner = 0
    for (let j = i + 2; j < tokens.length; j++) {
      const next = tokens[j]!
      if (next.type === "punct") {
        if (opens(next)) inner++
        else if (closes(next) && --inner === 0) break
        continue
      }
      if (
        inner !== 1 ||
        next.value !== "name" ||
        (next.type !== "name" && next.type !== "string") ||
        !(isPunct(tokens[j - 1], "{") || isPunct(tokens[j - 1], ","))
      )
        continue
      const value = tokens[j + 2]
      if (
        isPunct(tokens[j + 1], ":") &&
        (value?.type === "string" || value?.type === "template") &&
        (isPunct(tokens[j + 3], ",") || isPunct(tokens[j + 3], "}"))
      )
        names.push(value.value)
    }
  }
  return names
}

const recordsOf = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [
    route,
    ...recordsOf(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...recordsOf(slot.routes), ...recordsOf(slot.intercepts)]),
  ])

/** The pages whose module exports `tools`, read without running them; a literal name equal to an `app/tools/` tool or used twice in one page is a build error. An island page registers none: `warn` gets the line. */
export async function scanPageTools({
  rootDir,
  routes,
  tools,
  warn,
}: {
  rootDir: string
  routes: RouteRecord[]
  tools: ToolEntry[]
  warn?: (line: string) => void
}): Promise<PageToolEntry[]> {
  const found: PageToolEntry[] = []
  const seen = new Set<string>()
  for (const route of recordsOf(routes)) {
    if (seen.has(route.name) || (route.serverOnly && !route.islands)) continue
    seen.add(route.name)
    const shown = slashPath(relative(rootDir, route.file))
    const codes = transpiledScripts(route.file, await Bun.file(route.file).text(), shown).filter((code) =>
      scanner.scan(code).exports.includes("tools"),
    )
    if (!codes.length) continue
    if (route.islands) {
      warn?.(diagnostic("HAMUR_W1484", { file: shown }))
      continue
    }
    const names: string[] = []
    for (const name of codes.flatMap((code) => literalNames(tokenize(code)))) {
      const app = tools.find((tool) => tool.name === name)
      if (app)
        throw new ScanError(
          "HAMUR_E1120",
          diagnostic("HAMUR_E1120", { name, file: slashPath(relative(rootDir, app.path)) }),
          {
            at: shown,
          },
        )
      if (names.includes(name)) throw new ScanError("HAMUR_E1121", diagnostic("HAMUR_E1121", { name }), { at: shown })
      names.push(name)
    }
    found.push({ route: route.name, file: route.file, names })
  }
  return found
}
