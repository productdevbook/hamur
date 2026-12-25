import { expect, test } from "bun:test"
import { answerMcpRequest, type McpServer } from "./answer.ts"
import { MCP_PROTOCOL_VERSIONS } from "./protocol.ts"

const server: McpServer = { info: { name: "app", version: "1" }, dev: false }

function post(accept: string) {
  const request = new Request("https://example.test/mcp", {
    method: "POST",
    headers: { accept, "content-type": "application/json", "mcp-protocol-version": MCP_PROTOCOL_VERSIONS[1] },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
  })
  return answerMcpRequest(server, {
    request,
    body: () => request.text(),
    refuse: (status) => new Response(null, { status }),
    report: async (error) => {
      throw error
    },
  })
}

test("the most specific Accept range determines whether MCP may answer JSON", async () => {
  expect((await post("text/event-stream, application/json;q=0")).status).toBe(406)
  expect((await post("application/*")).status).toBe(200)
  expect((await post("*/*, application/json;q=0")).status).toBe(406)
  expect((await post("application/*;q=0, application/json;q=0.5")).status).toBe(200)
})
