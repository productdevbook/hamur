import { expect, test } from "bun:test"
import { answerMcpRequest, type McpServer } from "./answer.ts"
import { MCP_PROTOCOL_VERSIONS } from "./protocol.ts"

const server: McpServer = { info: { name: "app", version: "1" }, dev: false }

function post(accept: string, method = "ping", version: string = MCP_PROTOCOL_VERSIONS[1], endpoint = server) {
  const request = new Request("https://example.test/mcp", {
    method: "POST",
    headers: {
      accept,
      "content-type": "application/json",
      "mcp-protocol-version": version,
      "mcp-method": method,
      ...(method === "tools/call" ? { "mcp-name": "echo" } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...(method === "tools/call" ? { name: "echo" } : {}),
        _meta: { "io.modelcontextprotocol/protocolVersion": version, "io.modelcontextprotocol/clientCapabilities": {} },
      },
    }),
  })
  return answerMcpRequest(endpoint, {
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

test("a string result accompanies the output schema only for modern clients", async () => {
  const outputSchema = { type: "string" }
  const endpoint: McpServer = {
    ...server,
    tools: new Map([
      [
        "echo",
        {
          name: "echo",
          description: "Echo",
          inputSchema: { type: "object" },
          outputSchema,
          call: async () => ({ text: "hello" }),
        },
      ],
    ]),
  }
  for (const version of MCP_PROTOCOL_VERSIONS) {
    const modern = version === MCP_PROTOCOL_VERSIONS[0]
    const list = (await (await post("application/json", "tools/list", version, endpoint)).json()) as {
      result: { tools: [{ outputSchema?: unknown }] }
    }
    expect(list.result.tools[0].outputSchema).toEqual(modern ? outputSchema : undefined)
    const { result } = (await (await post("application/json", "tools/call", version, endpoint)).json()) as {
      result: { content: unknown; structuredContent?: unknown }
    }
    expect(result.content).toEqual([{ type: "text", text: "hello" }])
    expect(result.structuredContent).toBe(modern ? "hello" : undefined)
  }
})
