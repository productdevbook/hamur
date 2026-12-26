import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'

for (const [id, name] of [
  ['infinite-scroll', 'onLoadMore'],
  ['popconfirm', 'onConfirm'],
  ['switch', 'onActionError'],
]) {
  test(`documents ${id} ${name} as an Angular callback input`, () => {
    const file = resolve(import.meta.dirname, '../reports/docs', `${id}.json`)
    const data = JSON.parse(readFileSync(file, 'utf8'))
    const root = data.parts.find((part: { name: string }) => part.name === 'Root')
    const prop = root.props.find((entry: { name: string }) => entry.name === name)
    assert.deepEqual(prop.frameworks.angular, { name, via: 'input' })
  })
}
