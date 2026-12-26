import assert from 'node:assert/strict'
import { test } from 'node:test'
import { differences, vueNames, runtimeParts, webNames } from './surface'

test('reports both sides of a moved option and a renamed selector', () => {
  assert.deepEqual(differences(['Root.value', 'hamurField'], ['Item.value', 'hamurFields']), [
    'missing Root.value',
    'missing hamurField',
    'extra Item.value',
    'extra hamurFields',
  ])
})

test('runtime parts exclude handles and include an unexpected public part', () => {
  const part = () => null
  assert.deepEqual(runtimeParts({ Menu: { Root: part, Handle: part, Extra: part } }, 'Menu'), [
    'Root',
    'Extra',
  ])
})

test('an emitted change and a callback prop share a channel, a value prop does not', () => {
  const emitted = vueNames({ props: ['checked'], emits: ['checkedChange'] })
  assert.deepEqual(emitted, vueNames({ props: ['checked', 'onCheckedChange'] }))
  assert.deepEqual(differences(emitted, vueNames({ props: ['checked', 'checkedChange'] })), [
    'missing event:checkedChange',
    'extra prop:checkedChange',
  ])
})

test('a manifest cannot substitute a property for a change event or point at a different field', () => {
  assert.deepEqual(
    webNames([
      { kind: 'attribute', name: 'read-only', property: 'readOnly' },
      { kind: 'event', name: 'valuechange', property: null },
    ]),
    ['attribute:read-only', 'property:readOnly', 'event:valuechange'],
  )
})
