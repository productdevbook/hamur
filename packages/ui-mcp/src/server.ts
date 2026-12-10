import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
} from '@modelcontextprotocol/sdk/types.js'
import { FRAMEWORKS, getComponent, listComponents, resolveData, type DocsData } from './data.ts'

export const SERVER_NAME = 'hamur-docs'
export const SERVER_VERSION = '0.0.0'

const TOOLS = [
  {
    name: 'list_components',
    title: 'List components',
    description:
      'Lists every documented component: id, name, part and prop counts, the frameworks that port it and those that do not yet.',
    inputSchema: { type: 'object' as const, properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'get_component',
    title: 'Get a component',
    description:
      'Returns one component for one framework: its page in Markdown, the framework page in Markdown, and its parts, props (type, default, the framework name and channel), data attributes, CSS variables and differences as JSON.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        id: {
          type: 'string',
          description: 'A component id from list_components, for example "dialog".',
        },
        framework: {
          type: 'string',
          enum: [...FRAMEWORKS],
          description: 'The framework to read the component for.',
        },
      },
      required: ['id', 'framework'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
]

const fail = (message: string): CallToolResult => ({
  content: [{ type: 'text', text: message }],
  isError: true,
})

function callTool(data: DocsData, name: string, args: Record<string, unknown>): CallToolResult {
  if (name === 'list_components') {
    return { content: [{ type: 'text', text: JSON.stringify(listComponents(data), null, 2) }] }
  }
  if (name !== 'get_component') return fail(`Unknown tool "${name}".`)

  const { id, framework } = args
  if (typeof id !== 'string') return fail('get_component needs "id", a string.')
  if (typeof framework !== 'string' || !FRAMEWORKS.some((entry) => entry === framework)) {
    return fail(`get_component needs "framework", one of ${FRAMEWORKS.join(', ')}.`)
  }
  const page = getComponent(data, id, framework as (typeof FRAMEWORKS)[number])
  if (!page) {
    const ids = listComponents(data).map((row) => row.id)
    return fail(`No component "${id}". Known ids: ${ids.join(', ')}.`)
  }
  return {
    content: [
      ...(page.page ? [{ type: 'text' as const, text: page.page }] : []),
      ...(page.frameworkPage ? [{ type: 'text' as const, text: page.frameworkPage }] : []),
      { type: 'text' as const, text: JSON.stringify(page.data, null, 2) },
    ],
  }
}

export function createServer(data: DocsData = resolveData()): Server {
  const server = new Server(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { capabilities: { tools: {} } },
  )
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: TOOLS }))
  server.setRequestHandler(CallToolRequestSchema, (request) =>
    callTool(data, request.params.name, request.params.arguments ?? {}),
  )
  return server
}
