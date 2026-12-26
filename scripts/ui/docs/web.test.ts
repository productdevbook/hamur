import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { describe, test } from 'node:test'
import { readWeb } from './web'

const ROOT = resolve(import.meta.dirname, '../../..')

describe('readWeb', () => {
  test('a component with no manifest has no web part', () => {
    assert.equal(readWeb(ROOT, 'no-such-component'), null)
  })

  test('an option is an attribute with its property, a callback key is an event', () => {
    const root = readWeb(ROOT, 'switch')!.parts.get('Root')!
    assert.equal(root.tag, 'hamur-switch')
    const readOnly = root.names.find((n) => n.name === 'read-only')
    assert.deepEqual([readOnly?.kind, readOnly?.property], ['attribute', 'readOnly'])
    assert.equal(root.names.find((n) => n.name === 'checkedchange')?.kind, 'event')
  })

  test('an option no attribute holds is a property', () => {
    const root = readWeb(ROOT, 'slider')!.parts.get('Root')!
    assert.equal(root.names.find((n) => n.name === 'value')?.kind, 'property')
  })

  test('a sub-entry root is named after the sub-entry, its other parts keep their names', () => {
    const accordion = readWeb(ROOT, 'accordion')!
    assert.equal(accordion.parts.get('Item')?.tag, 'hamur-accordion-item')
    assert.equal(accordion.parts.get('Header')?.tag, 'hamur-accordion-item-header')
    assert.equal(readWeb(ROOT, 'tooltip')!.parts.get('Provider')?.tag, 'hamur-tooltip-provider')
  })
})

test('matches public input parts to the elements that wrap their controls', () => {
  for (const id of ['phone-input', 'masked-input', 'currency-input', 'number-field']) {
    assert.equal(readWeb(ROOT, id)!.parts.get('Input')?.tag, `hamur-${id}-control`)
  }
  assert.equal(readWeb(ROOT, 'phone-input')!.parts.get('Search')?.tag, 'hamur-phone-input-input')
  assert.equal(readWeb(ROOT, 'otp-field')!.parts.get('Input')?.tag, 'hamur-otp-field-slot')
})

test('the manifest includes properties installed by element hooks', () => {
  for (const id of [
    'field',
    'form',
    'save-bar',
    'color-picker',
    'date-picker',
    'date-range-picker',
    'month-picker',
    'month-range-picker',
    'year-picker',
    'year-range-picker',
    'time-picker',
    'time-range-picker',
    'week-picker',
    'tree-select',
    'cascader',
  ]) {
    const parts = readWeb(ROOT, id)!.parts
    const names = parts.get('Root')!.names
    assert.ok(
      names.some((n) => n.kind === 'property' && n.name === 'actionsRef'),
      id,
    )
    if (['field', 'form', 'save-bar'].includes(id)) continue
    for (const name of [
      'onOpenChange',
      'onOpenChangeComplete',
      'openchange',
      'default-open',
      'modal',
    ])
      assert.ok(
        names.some((n) => n.name === name),
        id + '.' + name,
      )
  }
  for (const part of ['AreaThumb', 'ChannelSliderThumb'])
    assert.ok(
      readWeb(ROOT, 'color-picker')!
        .parts.get(part)!
        .names.some((n) => n.name === 'getAriaValueText'),
    )
})

test('the tree and JSON tree groups have separate tags', () => {
  for (const id of ['tree', 'json-tree-view', 'tree-select'])
    assert.equal(readWeb(ROOT, id)!.parts.get('Group')?.tag, 'hamur-' + id + '-group')
})

test('the color channel input exposes its own properties over the number field', () => {
  const part = readWeb(ROOT, 'color-picker')!.parts.get('ChannelInput')
  assert.equal(part?.tag, 'hamur-color-picker-channel-input')
  assert.deepEqual(part.names.map((n) => n.name).sort(), [
    'channel',
    'format',
    'largeStep',
    'smallStep',
    'step',
  ])
})
