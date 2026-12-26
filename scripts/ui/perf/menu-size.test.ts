import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolve } from 'node:path'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { bundle, columns, EXTERNAL } from './size'

test('a plain Menu does not include the filter controller', async () => {
  const dir = resolve(import.meta.dirname, '.size/plain-menu')
  mkdirSync(dir, { recursive: true })
  try {
    for (const column of columns) {
      if (column.id === 'web') continue
      const file = resolve(dir, 'menu.ts')
      const parts = ['Root', 'Trigger', 'Portal', 'Positioner', 'Popup', 'Item']
      const source = `'${column.pkg}/menu'`
      writeFileSync(
        file,
        column.id === 'vue' || column.id === 'angular'
          ? `export { ${parts.map((part) => 'Menu' + part).join(',')} } from ${source}`
          : `import {Menu} from ${source};` +
              parts.map((part) => `export const ${part}=Menu.${part}`).join(';'),
      )
      const chunks = await bundle(column.plugins(), { menu: file }, dir, EXTERNAL)
      const code = chunks.map((chunk) => chunk.code).join('')
      assert.ok(code.length > 1000)
      assert.ok(!code.includes('menu-filter-item'), column.id)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
