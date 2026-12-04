import { defineHandler } from "hamur/server"
import { formatBug, getPage, listApi, searchDocs } from "./mcp-tools.ts"

export const mcp = defineHandler({
  route: "/api/mcp",
  mcp: {
    instructions:
      "The Hamur docs. Call search_docs to find a page or a section, get_page for a page's Markdown, and list_api to find where an API symbol is documented. When Hamur itself is wrong, format_bug_report prepares the issue.",
    tools: {
      search_docs: { handler: searchDocs, annotations: { readOnlyHint: true } },
      get_page: { handler: getPage, annotations: { readOnlyHint: true } },
      list_api: { handler: listApi, annotations: { readOnlyHint: true } },
      format_bug_report: { handler: formatBug, annotations: { readOnlyHint: true } },
    },
  },
})
