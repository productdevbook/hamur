import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from '../../../packages/hamur/src/build/build.ts'
import { createContext } from '../../../packages/hamur/src/build/context.ts'

const site = join(import.meta.dir, '..')
const VERSION = '2026-07-28'
const META = { 'io.modelcontextprotocol/protocolVersion': VERSION, 'io.modelcontextprotocol/clientCapabilities': {} }

let work = ''
let app: { fetch(request: Request): Promise<Response> }

beforeAll(async () => {
  work = await mkdtemp(join(site, '.mcp-test-'))
  const hamur = await createContext({
    rootDir: site,
    overrides: { preset: 'bun', buildDir: join(work, 'build'), outputDir: join(work, 'output') },
  })
  await build(hamur)
  app = (await import(join(work, 'output/server/index.mjs'))).default
}, 900_000)

afterAll(() => rm(work, { recursive: true, force: true }))

interface ToolResult {
  isError?: boolean
  content: Array<{ type: string; text: string }>
}

async function rpc(method: string, params: Record<string, unknown>, name?: string): Promise<Response> {
  return app.fetch(
    new Request('http://localhost/api/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': VERSION,
        'mcp-method': method,
        ...(name ? { 'mcp-name': name } : {}),
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: META } }),
    }),
  )
}

async function call(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const response = await rpc('tools/call', { name, arguments: args }, name)
  expect(response.status).toBe(200)
  return ((await response.json()) as { result: ToolResult }).result
}

const data = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
  const result = await call(name, args)
  expect(result.isError).toBeUndefined()
  return JSON.parse(result.content[0]!.text) as T
}

test('tools/list gives the docs tools and the UI tools', async () => {
  const response = await rpc('tools/list', {})
  const { result } = (await response.json()) as { result: { tools: Array<{ name: string }> } }
  expect(result.tools.map((tool) => tool.name)).toEqual([
    'search_docs',
    'get_page',
    'list_api',
    'format_bug_report',
    'search_components',
    'get_component',
    'get_example',
    'get_install',
  ])
})

test('search_docs puts the Dialog page first for its name and honours limit', async () => {
  const hits = await data<Array<{ path: string; url: string }>>('search_docs', { query: 'dialog' })
  expect(hits[0]!.path).toBe('/docs/dialog')
  expect(hits[0]!.url).toStartWith('https://hamur.dev/docs/dialog?framework=react')
  expect(hits.length).toBeLessThanOrEqual(8)
  expect(await data<unknown[]>('search_docs', { query: 'dialog', limit: 2 })).toHaveLength(2)
})

test('get_page returns the page as Markdown in the library asked for', async () => {
  const page = await data<{ path: string; title: string; markdown: string }>('get_page', {
    path: '/docs/dialog',
    library: 'vue',
  })
  expect(page.path).toBe('/docs/dialog')
  expect(page.markdown).toStartWith('# Dialog (Vue)')
  expect(page.markdown).toContain("from '@hamur/ui-vue/dialog'")
  expect(page.markdown).toContain('## API')
  expect(page.markdown).not.toContain("play('")
})

test('an unknown page is a tool error that points at search_components', async () => {
  const result = await call('get_page', { path: '/docs/nope' })
  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toBe('No component "nope"; call search_components to find its id')
})

test('list_api finds Dialog.Root with its anchor, and every symbol without a filter', async () => {
  const found = await data<Array<Record<string, string>>>('list_api', { symbol: 'Dialog.Root' })
  expect(found).toEqual([
    { symbol: 'Dialog.Root', anchor: 'api-Root', component: 'Dialog', path: '/docs/dialog', url: 'https://hamur.dev/docs/dialog#api-Root' },
  ])
  const dialog = await data<unknown[]>('list_api', { symbol: 'dialog' })
  expect(dialog.length).toBeGreaterThan(1)
  expect((await data<unknown[]>('list_api', {})).length).toBeGreaterThan(dialog.length)
})

test('search_components finds a component by name and lists its parts and libraries', async () => {
  const [first] = await data<Array<{ id: string; description: string; parts: string[]; libraries: string[] }>>('search_components', {
    query: 'Alert Dialog',
  })
  expect(first!.id).toBe('alert-dialog')
  expect(first!.description).toContain('A press outside does not close it.')
  expect(first!.parts).toContain('Root')
  expect(first!.libraries).toEqual(['react', 'vue', 'svelte', 'solid', 'angular', 'web'])
})

test('get_component names the props and events as the library writes them', async () => {
  const vue = await data<{ import: string; parts: Array<{ name: string; part: string; events: Array<{ name: string }> }> }>(
    'get_component',
    { component: 'dialog', library: 'vue' },
  )
  expect(vue.import).toBe("import { Dialog } from '@hamur/ui-vue/dialog'")
  const root = vue.parts.find((part) => part.part === 'Root')!
  expect(root.name).toBe('Dialog.Root')
  expect(root.events.map((event) => event.name)).toContain('@open-change')
  const angular = await data<{ parts: Array<{ name: string; part: string }> }>('get_component', {
    component: 'Dialog',
    library: 'angular',
  })
  expect(angular.parts.find((part) => part.part === 'Root')!.name).toBe('hamurDialogRoot')
})

test('get_example returns the example as the page shows it, without its play marks', async () => {
  const example = await data<{ file: string; language: string; code: string }>('get_example', {
    component: 'dialog',
    library: 'svelte',
  })
  expect(example.file).toBe('Dialog.svelte')
  expect(example.language).toBe('svelte')
  expect(example.code).toContain("from '@hamur/ui-svelte/dialog'")
  expect(example.code).not.toContain("play('")
  const react = await data<{ code: string }>('get_example', { component: 'dialog' })
  expect(react.code).toContain("from '@hamur/ui-react/dialog'")
})

test('get_example refuses a library that is not one of the six', async () => {
  const result = await call('get_example', { component: 'dialog', library: 'qwik' })
  expect(result.isError).toBe(true)
  expect(result.content[0]!.text).toBe('library: Expected one of react, vue, svelte, solid, angular, web')
})

test('get_install gives the command, and the import for a component', async () => {
  expect(await data('get_install', { library: 'solid' })).toEqual({
    library: 'solid',
    package: '@hamur/ui-solid',
    command: 'npm i @hamur/ui-solid',
  })
  expect(await data('get_install', { library: 'web', component: 'dialog' })).toEqual({
    library: 'web',
    package: '@hamur/ui-web',
    command: 'npm i @hamur/ui-web',
    component: 'dialog',
    import: "import '@hamur/ui-web/dialog'",
  })
})

const BUG = {
  title: 't',
  component: 'https://hamur.dev/docs/dialog',
  library: 'vue 0.1.0',
  browser: 'Firefox 150, macOS',
  reproduction: 'r',
}

test('format_bug_report returns the text and the filled-in UI bug form', async () => {
  const report = await data<{ text: string; link: string; paste: string[] }>('format_bug_report', BUG)
  expect(report.text).toContain('### Reproduction\n\nr')
  const link = new URL(report.link)
  expect(link.searchParams.get('template')).toBe('ui-bug.yml')
  expect(link.searchParams.get('library')).toBe('vue 0.1.0')
  expect(report.paste).toEqual([])
})

test('format_bug_report refuses an empty field and a text GitHub does not take', async () => {
  const empty = await call('format_bug_report', { ...BUG, browser: ' ' })
  expect(empty.isError).toBe(true)
  expect(empty.content[0]!.text).toBe('browser: Expected a text that is not empty')
  const long = await call('format_bug_report', { ...BUG, reproduction: 'x'.repeat(65_536) })
  expect(long.isError).toBe(true)
  expect(long.content[0]!.text).toContain('GitHub takes 65536')
})
