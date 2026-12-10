import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getComponent, listComponents, resolveData } from '../src/data.ts'
import { createServer } from '../src/server.ts'

const repoData = resolveData()

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'hamur-mcp-'))
  const docsDir = join(root, 'docs')
  const contentDir = join(root, 'content')
  mkdirSync(join(contentDir, 'frameworks'), { recursive: true })
  mkdirSync(docsDir)
  writeFileSync(
    join(docsDir, 'index.json'),
    JSON.stringify({ components: [{ id: 'thing', component: 'Thing', parts: 1, props: 1 }] }),
  )
  writeFileSync(
    join(docsDir, 'thing.json'),
    JSON.stringify({
      component: 'Thing',
      origin: 'new',
      sources: {},
      frameworks: { vue: { status: 'ported', source: 'v.ts' } },
      parts: [
        {
          name: 'Root',
          export: 'Root',
          description: 'd',
          props: [
            {
              name: 'open',
              type: 'boolean',
              kind: 'prop',
              frameworks: {
                vue: { name: 'open', via: 'prop' },
                svelte: { name: 'open', via: 'bindable' },
              },
            },
          ],
          frameworkOnly: {
            vue: [{ name: 'x', reason: 'r' }],
            svelte: [{ name: 'y', reason: 'r' }],
          },
          dataAttributes: [],
          cssVariables: [],
        },
      ],
      otherExports: [],
      parity: [
        { id: 'vue:Root:a', message: 'm' },
        { id: 'svelte:Root:b', message: 'm' },
      ],
      upstream: [],
    }),
  )
  writeFileSync(join(contentDir, 'thing.md'), '# Thing\n')
  writeFileSync(join(contentDir, 'frameworks', 'vue.md'), '# Vue\n')
  return { docsDir, contentDir }
}

async function connect(data = repoData) {
  const client = new Client({ name: 'test', version: '0' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await Promise.all([createServer(data).connect(a), client.connect(b)])
  return client
}

describe('data', () => {
  test('keeps only the asked framework in every channel, difference and status', () => {
    const page = getComponent(fixture(), 'thing', 'vue')!
    const part = page.data.parts[0]
    assert.deepEqual(part.props[0].channel, { name: 'open', via: 'prop' })
    assert.deepEqual(part.frameworkOnly, [{ name: 'x', reason: 'r' }])
    assert.deepEqual(
      page.data.parity.map((entry: { id: string }) => entry.id),
      ['vue:Root:a'],
    )
    assert.deepEqual(page.data.framework, { name: 'vue', status: 'ported', source: 'v.ts' })
    assert.equal(page.page, '# Thing\n')
    assert.equal(page.frameworkPage, '# Vue\n')
  })

  test('a framework with no entry has no channel and no page', () => {
    const page = getComponent(fixture(), 'thing', 'solid')!
    assert.equal(page.data.parts[0].props[0].channel, null)
    assert.equal(page.frameworkPage, null)
  })

  test('an unknown id is null', () => {
    assert.equal(getComponent(fixture(), 'nope', 'vue'), null)
  })

  test('the repo data lists a component whose file and page exist', () => {
    const rows = listComponents(repoData)
    assert.ok(rows.length > 100)
    for (const row of rows) assert.notEqual(getComponent(repoData, row.id, 'react'), null, row.id)
  })
})

describe('server', () => {
  test('lists exactly the two tools', async () => {
    const client = await connect()
    const { tools } = await client.listTools()
    assert.deepEqual(tools.map((tool) => tool.name).toSorted(), [
      'get_component',
      'list_components',
    ])
  })

  test('list_components returns every index row', async () => {
    const client = await connect()
    const result = (await client.callTool({ name: 'list_components', arguments: {} })) as any
    const rows = JSON.parse(result.content[0].text)
    assert.ok(rows.map((row: { id: string }) => row.id).includes('dialog'))
    assert.equal(rows.length, listComponents(repoData).length)
  })

  test('get_component returns the page, the framework page and the JSON', async () => {
    const client = await connect()
    const result = (await client.callTool({
      name: 'get_component',
      arguments: { id: 'dialog', framework: 'vue' },
    })) as any
    assert.equal(result.isError, undefined)
    assert.equal(result.content.length, 3)
    assert.ok(result.content[0].text.startsWith('# Dialog'))
    assert.ok(result.content[1].text.startsWith('# Vue'))
    const json = JSON.parse(result.content[2].text)
    assert.equal(json.component, 'Dialog')
    assert.equal(json.framework.name, 'vue')
    assert.notEqual(json.parts[0].props[0].channel, undefined)
  })

  test('get_component with an unknown id is an error naming the known ids', async () => {
    const client = await connect()
    const result = (await client.callTool({
      name: 'get_component',
      arguments: { id: 'nope', framework: 'react' },
    })) as any
    assert.equal(result.isError, true)
    assert.ok(result.content[0].text.includes('dialog'))
  })

  test('get_component rejects a framework outside the six', async () => {
    const client = await connect()
    const result = (await client.callTool({
      name: 'get_component',
      arguments: { id: 'dialog', framework: 'ember' },
    })) as any
    assert.equal(result.isError, true)
  })
})
