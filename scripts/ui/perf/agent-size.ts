import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bundle, bytes, columns, EXTERNAL, gzip } from './size'

for (const column of columns) {
  const dir = resolve(import.meta.dir, '.size/agent', column.id)
  mkdirSync(dir, { recursive: true })
  try {
    const file = resolve(dir, 'fixture.ts')
    writeFileSync(
      file,
      ['switch', 'checkbox', 'popover']
        .map((id) => 'export * as ' + id + "Parts from '" + column.pkg + '/' + id + "'")
        .join('\n'),
    )
    async function page(strip: boolean) {
      const chunks = await bundle(
        [
          {
            name: 'remove-agent-entry',
            enforce: 'post',
            transform(code, id) {
              if (strip && id.endsWith('/ui-dom/src/index.ts'))
                return code.replace(/export\s*\{[^}]*\}\s*from\s*['"]\.\/agent\/index['"];?/g, '')
            },
          },
          ...column.plugins(),
        ],
        { fixture: file },
        resolve(dir, 'out'),
        EXTERNAL,
      )
      for (const chunk of chunks)
        for (const [id, module] of Object.entries(chunk.modules)) {
          if (id.includes('/src/agent/') && module.renderedLength)
            throw new Error(column.id + ' includes ' + id)
        }
      return chunks.map((chunk) => chunk.code).join('')
    }
    const normal = await page(false)
    const stripped = await page(true)
    console.log(
      column.id,
      bytes(normal),
      gzip(normal),
      'delta',
      bytes(normal) - bytes(stripped),
      gzip(normal) - gzip(stripped),
    )
    if (normal !== stripped) throw new Error(column.id + ' includes bridge code')
    if (column === columns[0]) {
      const entry = resolve(import.meta.dir, '../../../packages/ui-dom/src/agent/index.ts')
      writeFileSync(file, `export { createAgent, registerTools } from '${entry}'`)
      const chunks = await bundle(
        column.plugins(),
        { bridge: file },
        resolve(dir, 'bridge'),
        EXTERNAL,
      )
      const code = chunks.map((chunk) => chunk.code).join('')
      console.log('bridge', bytes(code), gzip(code))
    }
    Bun.gc(true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
