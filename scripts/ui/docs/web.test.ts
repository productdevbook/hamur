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
