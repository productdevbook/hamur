import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { exportedNames } from '../../apps/ui/app/lib/ui-code.ts'

const libraries = ['react', 'vue', 'svelte', 'solid', 'angular'] as const
const check = process.argv[2]
const item = (fw: string, id: string) => JSON.parse(readFileSync('packages/ui/dist/r/' + fw + '/' + id + '.json', 'utf8'))

if (!check || check === 'chart') {
  const extras: string[] = []
  for (const fw of libraries) {
    const names = exportedNames(item(fw, 'chart').files)
    assert.ok(names.includes('ChartContainer'), fw + ' ' + names)
    for (const name of names) if (/XYContainer/.test(name)) extras.push(fw + ' ' + name)
  }
  assert.deepEqual(extras, [])
}

if (!check || check === 'pagination') {
  for (const fw of libraries) {
    const entry = item(fw, 'pagination')
    assert.ok(exportedNames(entry.files).includes('PaginationController'), fw)
    assert.ok(entry.dependencies.includes('@hamur/ui-' + fw))
  }
}
