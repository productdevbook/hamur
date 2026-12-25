import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { pages } from '../../../apps/ui/app/lib/pages-list'

test('publishes the Fieldset page with a live example in every framework', () => {
  const page = pages.find((entry) => entry.id === 'fieldset')
  assert.equal(page?.file, 'Fieldset')
  const islands = resolve(import.meta.dirname, '../../../apps/ui-examples/app/islands')
  for (const [framework, extension] of Object.entries({
    react: 'tsx',
    vue: 'vue',
    svelte: 'svelte',
    solid: 'tsx',
    angular: 'ts',
    html: 'html',
  })) {
    assert.ok(existsSync(resolve(islands, framework, `${page.file}.${extension}`)), framework)
  }
})
