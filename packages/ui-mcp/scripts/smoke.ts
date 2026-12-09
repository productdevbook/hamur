/**
 * Starts the server over stdio, lists the tools and calls each once.
 *
 *   bun scripts/smoke.ts [command ...args]   (default: bun src/bin.ts)
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const [command = 'bun', ...args] = process.argv.slice(2)
const transport = new StdioClientTransport({
  command,
  args: process.argv.length > 2 ? args : ['src/bin.ts'],
  stderr: 'inherit',
})
const client = new Client({ name: 'smoke', version: '0' })
await client.connect(transport)

const { tools } = await client.listTools()
console.log('tools:', tools.map((tool) => tool.name).join(', '))

const list = (await client.callTool({ name: 'list_components', arguments: {} })) as any
const rows = JSON.parse(list.content[0].text)
console.log('list_components:', rows.length, 'components')

const got = (await client.callTool({
  name: 'get_component',
  arguments: { id: 'dialog', framework: 'svelte' },
})) as any
const json = JSON.parse(got.content.at(-1).text)
console.log(
  'get_component(dialog, svelte):',
  got.content.length,
  'blocks,',
  json.parts.length,
  'parts',
)

await client.close()
if (tools.length !== 2 || rows.length < 100 || got.isError || json.component !== 'Dialog') {
  console.error('smoke failed')
  process.exit(1)
}
