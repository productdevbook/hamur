import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { devMcpTools, type DevMcpContext } from "../packages/hamur/src/dev/mcp.ts"

export const PAGES = ["apps/web/content/02.9-dev-server.md"]
export const BEGIN = "<!-- dev-mcp-tools:begin -->"
export const END = "<!-- dev-mcp-tools:end -->"

interface Property {
  type?: string
  enum?: string[]
  minimum?: number
  maximum?: number
  default?: unknown
}

const code = (text: string): string => `\`${text}\``

/** A tag in a description is code in the page, so the Markdown does not read it as HTML. */
const prose = (text: string): string => text.replace(/<[^>]+>/g, (tag) => code(tag)).replace(/\|/g, "\\|")

function inputOf(schema: Record<string, unknown>): string {
  const properties = (schema.properties ?? {}) as Record<string, Property>
  const required = (schema.required ?? []) as string[]
  const names = Object.keys(properties)
  if (!names.length) return "none"
  return names
    .map((name) => {
      const property = properties[name]!
      const details: string[] = []
      if (property.enum) details.push(`one of ${property.enum.join(", ")}`)
      if (property.minimum !== undefined && property.maximum !== undefined)
        details.push(`${property.minimum} to ${property.maximum}`)
      if (property.default !== undefined) details.push(`default ${String(property.default)}`)
      const key = code(required.includes(name) ? name : `${name}?`)
      return details.length ? `${key} (${details.join(", ")})` : key
    })
    .join(", ")
}

/** The tool table of the dev MCP endpoint, read from the tool definitions. */
export function devMcpTable(): string {
  const tools = devMcpTools({} as DevMcpContext)
  const rows = [...tools.values()].map(
    (tool) => `| ${code(tool.name)} | ${inputOf(tool.inputSchema)} | ${prose(tool.description)} |`,
  )
  return ["| Tool | Input | Answers |", "|---|---|---|", ...rows].join("\n")
}

/** A table compared without its column padding, which the formatter changes. */
export const squeeze = (table: string): string =>
  table
    .split("\n")
    .map((line) => line.replace(/\s*\|\s*/g, "|").replace(/-+/g, "-"))
    .join("\n")

export function betweenMarkers(text: string): { before: string; table: string; after: string } | undefined {
  const start = text.indexOf(BEGIN)
  const end = text.indexOf(END)
  if (start < 0 || end < start) return undefined
  return {
    before: text.slice(0, start + BEGIN.length),
    table: text.slice(start + BEGIN.length, end).trim(),
    after: text.slice(end),
  }
}

/** The pages whose generated table differs from the tool definitions, by path from the repository root. */
export function stalePages(root: string): string[] {
  const expected = squeeze(devMcpTable())
  return PAGES.filter((path) => {
    const parts = betweenMarkers(readFileSync(join(root, path), "utf8"))
    return !parts || squeeze(parts.table) !== expected
  })
}

if (import.meta.main) {
  const root = join(import.meta.dir, "..")
  for (const path of PAGES) {
    const file = join(root, path)
    const parts = betweenMarkers(readFileSync(file, "utf8"))
    if (!parts) throw new Error(`scripts/dev-mcp-tables.ts: ${path} has no ${BEGIN} and ${END} markers`)
    writeFileSync(file, `${parts.before}\n\n${devMcpTable()}\n\n${parts.after}`)
  }
  console.log(`dev MCP tables: ${PAGES.length} page written; run bun fmt on it`)
}
