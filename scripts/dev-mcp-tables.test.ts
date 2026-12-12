import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { devMcpTools, type DevMcpContext } from "../packages/hamur/src/dev/mcp.ts"
import { BEGIN, END, PAGES, devMcpTable, squeeze, stalePages } from "./dev-mcp-tables.ts"

const root = join(import.meta.dir, "..")

describe("the dev MCP tool tables", () => {
  test("the table has a row for every tool", () => {
    const names = [...devMcpTools({} as DevMcpContext).keys()]
    const table = devMcpTable()
    for (const name of names) expect(table).toContain(`| \`${name}\` |`)
  })

  test("a tag in a description is code, and a tool without input says none", () => {
    const table = devMcpTable()
    expect(table).toContain("Renders GET `<path>` on the dev server")
    expect(table).toMatch(/\| \`get_routes\` \| none \|/)
  })

  test("a formatted table equals the generated one", () => {
    expect(squeeze("| Tool   | Input |\n| ------ | ----- |\n| `a`    | none  |")).toBe(
      squeeze("| Tool | Input |\n|---|---|\n| `a` | none |"),
    )
  })

  test("the pages hold the generated table, and no page counts the tools", () => {
    expect(stalePages(root)).toEqual([])
    for (const path of PAGES) expect(readFileSync(join(root, path), "utf8")).toContain(BEGIN)
    for (const path of PAGES) expect(readFileSync(join(root, path), "utf8")).toContain(END)
    for (const page of ["02.9-dev-server.md", "19-ai-and-editors.md"]) {
      const text = readFileSync(join(root, "apps/web/content", page), "utf8")
      expect(text).not.toMatch(/\b(seven|7) tools\b/)
    }
  })
})
