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

if (!check || check === 'views') {
  const missing: string[] = []
  for (const fw of libraries) {
    for (const id of ['date-picker', 'date-range-picker']) {
      const files = item(fw, id).files as { content: string }[]
      const text = files.map(f => f.content).join(' ')
      if (!/<(?:CalendarContent|div\s+uiCalendarContent)\b[^>]*\bviews\b/.test(text)) missing.push(fw + ' ' + id)
      if (fw === 'angular') {
        for (const prop of ['view','defaultView','views','columns','yearsPerPage','viewChange']) {
          if (!text.includes("'" + prop + "'")) missing.push(id + ' ' + prop)
        }
      }
    }
  }
  assert.deepEqual(missing, [])
}

if (!check || check === 'summaries') {
  const summaries = {
    field: /payment method.*billing address.*comments/i,
    empty: /projects/i,
    'native-select': /status/i,
    slider: /75/,
    toggle: /bookmark/i,
    'toggle-group': /star.*heart.*bookmark/i,
    'overflow-list': /width/i,
  }
  const missing = Object.entries(summaries).filter(([id, expected]) => {
    const row = readFileSync('packages/ui/docs/' + id + '.md','utf8').split('\n').find(l => l.startsWith('| Default'))
    return !expected.test(row ?? '')
  })
  assert.deepEqual(missing, [])
}
