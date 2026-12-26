import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { resolve } from 'node:path'
import { readAdapters } from './adapters'

const ROOT = resolve(import.meta.dirname, '../../..')

describe('readAdapters: Vue parts made by createParts', () => {
  const { parts, index } = readAdapters(ROOT, 'switch', 'Switch', ['Switch']).vue
  const root = parts?.get('Root') ?? []
  const has = (name: string, kind: string) => root.some((n) => n.name === name && n.kind === kind)

  test('reads the parts from the primitive', () => {
    assert.ok(index?.endsWith('packages/ui-vue/src/switch/index.ts'))
    assert.deepEqual([...(parts?.keys() ?? [])], ['Root', 'Thumb'])
  })

  test('declares the options, a controlled option as defaultX, xChange and update:x', () => {
    for (const name of [
      'name',
      'form',
      'nativeButton',
      'uncheckedValue',
      'checked',
      'defaultChecked',
    ])
      assert.equal(has(name, 'prop'), true)
    assert.equal(has('checkedChange', 'event'), true)
    assert.equal(has('update:checked', 'event'), true)
    assert.equal(has('onCheckedChange', 'prop'), false)
  })

  test('adds the capability props and the common ones', () => {
    for (const name of ['inputRef', 'className', 'style', 'render'])
      assert.equal(has(name, 'prop'), true)
  })

  test('a part other than the root takes no options', () => {
    const thumb = parts?.get('Thumb')?.map((n) => n.name)
    assert.deepEqual(thumb, ['className', 'style', 'render'])
  })
})

describe('readAdapters: Vue parts made by popupParts', () => {
  const { parts } = readAdapters(ROOT, 'popover', 'Popover', ['Popover']).vue
  const names = (part: string) => parts?.get(part)?.map((n) => n.name) ?? []

  test('reads the options, v-model and none of what the renderer fills', () => {
    const root = names('Root')
    for (const name of ['open', 'defaultOpen', 'modal', 'handle', 'openChange', 'update:open'])
      assert.equal(root.includes(name), true, name)
    for (const name of ['renderer', 'className', 'render'])
      assert.equal(root.includes(name), false, name)
  })

  test('names the trigger key `id` and hides the positioner node ids', () => {
    assert.equal(names('Trigger').includes('id'), true)
    assert.equal(names('Trigger').includes('partKey'), false)
    assert.equal(names('Positioner').includes('nodeId'), false)
  })
})

describe('readAdapters: Vue parts another component re-exports from popupParts', () => {
  test('Color Picker reads its Portal and Positioner as the Popover ones', () => {
    const { parts } = readAdapters(ROOT, 'color-picker', 'ColorPicker', ['ColorPicker']).vue
    const names = (part: string) => parts?.get(part)?.map((n) => n.name) ?? []
    assert.equal(names('Portal').includes('container'), true)
    for (const name of ['side', 'sideOffset', 'anchor', 'render'])
      assert.equal(names('Positioner').includes(name), true, name)
    assert.equal(names('Close').includes('render'), true)
  })
})

describe('readAdapters: hand-written Vue components', () => {
  test('are still read from defineComponent', () => {
    const root = readAdapters(ROOT, 'dialog', 'Dialog', ['Dialog']).vue.parts?.get('Root')
    assert.equal(
      root?.some((n) => n.name === 'open' && n.kind === 'prop'),
      true,
    )
  })
})

const defaultOf = (
  framework: 'svelte' | 'solid',
  id: string,
  namespace: string,
  part: string,
  name: string,
) => {
  const parts = readAdapters(ROOT, id, namespace, [namespace])[framework].parts
  return parts?.get(part)?.find((n) => n.name === name)?.default
}

describe('readAdapters: Svelte and Solid defaults', () => {
  test('Svelte reads the destructured default of the part itself', () => {
    assert.equal(defaultOf('svelte', 'media-player', 'MediaPlayer', 'Seek', 'step'), '1')
  })

  test('Svelte follows a part that renders one component to its defaults', () => {
    assert.equal(defaultOf('svelte', 'calendar', 'Calendar', 'Grid', 'offset'), '0')
  })

  test('Solid reads `props.x ?? default` in the part', () => {
    assert.equal(defaultOf('solid', 'media-player', 'MediaPlayer', 'Seek', 'step'), '1')
    assert.equal(defaultOf('solid', 'media-player', 'MediaPlayer', 'Time', 'type'), "'current'")
  })
})

test('reads the Angular selectors for shared parts and root aliases', () => {
  const namespaces = [
    'Header',
    'OTPField',
    'Separator',
    'ContextMenu',
    'Menu',
    'DateRangePicker',
    'DatePicker',
    'DateField',
  ]
  for (const [id, namespace, part, expected] of [
    ['header', 'Header', 'Root', 'hamurHeader'],
    ['otp-field', 'OTPField', 'Input', 'hamurOtpFieldInput'],
    ['otp-field', 'OTPField', 'Separator', 'hamurSeparator'],
    ['context-menu', 'ContextMenu', 'Item', 'hamurMenuItem'],
    ['date-range-picker', 'DateRangePicker', 'Trigger', 'hamurDatePickerTrigger'],
    ['date-range-picker', 'DateRangePicker', 'Input', 'hamurDateRangePickerInput'],
  ]) {
    const { angular } = readAdapters(ROOT, id, namespace, namespaces)
    assert.equal(angular.selectors?.get(part), expected)
    if (expected === 'hamurDateRangePickerInput')
      assert.ok(angular.parts?.get(part)?.some((entry) => entry.name === 'type'))
  }
})

test('reads AvailabilityGrid parts declared with a local Vue tags object', () => {
  const { vue } = readAdapters(ROOT, 'availability-grid', 'AvailabilityGrid', ['AvailabilityGrid'])
  assert.ok(vue.parts?.has('Root'))
  assert.ok(vue.parts.has('Cell'))
  assert.ok(vue.parts.has('LegendItem'))
})

test('reads the selector of a single directive', () => {
  assert.equal(
    readAdapters(ROOT, 'button', 'Button', []).angular.selectors?.get('Button'),
    'hamurButton',
  )
})
