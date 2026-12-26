import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolve } from 'node:path'
import { loadPrimitives, readPrimitive } from './primitive'
import { inspectSurface, differences, vueNames, runtimeParts, webNames } from './surface'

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
  assert.deepEqual(
    runtimeParts({ Menu: { Root: part, Handle: part, createHandle: part, Extra: part } }, 'Menu'),
    ['Root', 'Extra'],
  )
})

test('a draggable handle is a public part', () => {
  assert.deepEqual(runtimeParts({ Splitter: { Handle: () => null } }, 'Splitter'), ['Handle'])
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

test('checks controlled props on the part that owns them independently of the docs', async () => {
  const { primitive, docs } = loadPrimitives(['switch']).get('switch')!
  const { doc } = readPrimitive(primitive, docs)
  const parts = doc.parts.map((part) => ({
    ...part,
    acceptedNames: new Set(part.props.map((p) => p.name)),
    props: [...part.props],
  }))
  const root = parts.find((p) => p.name === 'Root')!
  const thumb = parts.find((p) => p.name === 'Thumb')!
  for (const name of ['defaultChecked', 'onCheckedChange']) {
    root.acceptedNames.delete(name)
    thumb.props.push(root.props.find((p) => p.name === name)!)
    root.props = root.props.filter((p) => p.name !== name)
  }
  const found = await inspectSurface(
    resolve(import.meta.dirname, '../../..'),
    'switch',
    doc,
    { ...doc, parts },
    ['Switch'],
    true,
  )
  assert.deepEqual(found.sort(), [
    'switch react.Root missing defaultChecked',
    'switch react.Root missing onCheckedChange',
    'switch react.Thumb extra defaultChecked',
    'switch react.Thumb extra onCheckedChange',
  ])
})
