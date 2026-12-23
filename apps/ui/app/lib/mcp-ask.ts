/** Three questions for the site's own MCP server, asked from the browser as an agent asks them. */
const VERSION = '2026-07-28'

interface Field {
  name: string
  type: string
}

export interface Question {
  text: string
  tool: string
  args: Record<string, string>
  /** The part of the tool's answer that answers the question. */
  read: (answer: any) => string
}

export const QUESTIONS: Question[] = [
  {
    text: 'How do I install the Dialog for Vue?',
    tool: 'get_install',
    args: { library: 'vue', component: 'dialog' },
    read: (answer: { command: string; import: string }) => `${answer.command}\n${answer.import}`,
  },
  {
    text: 'Which props does Switch.Root take in Svelte?',
    tool: 'get_component',
    args: { component: 'switch', library: 'svelte' },
    read: (answer: { parts: { part: string; props: Field[]; events: Field[] }[] }) => {
      const root = answer.parts.find((one) => one.part === 'Root')!
      const fields = [...root.props, ...root.events]
      const width = Math.max(...fields.map((field) => field.name.length)) + 2
      return fields.map((field) => field.name.padEnd(width) + field.type).join('\n')
    },
  },
  {
    text: 'Show me a Switch in Angular.',
    tool: 'get_example',
    args: { component: 'switch', library: 'angular' },
    read: (answer: { code: string }) => answer.code.trim(),
  },
]

export async function askMcp({
  tool,
  args,
  read,
}: Question): Promise<{ ok: boolean; text: string }> {
  try {
    const response = await fetch('/api/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': VERSION,
        'mcp-method': 'tools/call',
        'mcp-name': tool,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: tool,
          arguments: args,
          _meta: {
            'io.modelcontextprotocol/protocolVersion': VERSION,
            'io.modelcontextprotocol/clientCapabilities': {},
          },
        },
      }),
    })
    const { result } = (await response.json()) as {
      result: { isError?: boolean; content: { text: string }[] }
    }
    if (result.isError) return { ok: false, text: result.content[0].text }
    return { ok: true, text: read(JSON.parse(result.content[0].text)) }
  } catch {
    return { ok: false, text: 'The server did not answer. Press Enter to ask again.' }
  }
}
