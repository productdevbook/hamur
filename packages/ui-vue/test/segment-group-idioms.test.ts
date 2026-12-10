import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { SegmentGroup } from '../src/segment-group'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

const quiet = () => {
  for (const log of logs)
    (log as { mockImplementation(fn: () => void): void }).mockImplementation(() => {})
}
const messages = () => logs.flatMap((log) => log.mock.calls.map((call) => String(call[0])))
const clearLogs = () => {
  for (const log of logs) (log as { mockClear(): void }).mockClear()
}

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}

const segments = (
  props: Record<string, unknown> = {},
  item: Record<string, unknown> = {},
  indicator: Record<string, unknown> | null = {},
) =>
  h(SegmentGroup.Root, { 'aria-label': 'View', 'data-testid': 'group', ...props }, () => [
    indicator ? h(SegmentGroup.Indicator, { 'data-testid': 'indicator', ...indicator }) : null,
    h(SegmentGroup.Item, { value: 'day', 'data-testid': 'day', ...item }, () => 'Day'),
    h(SegmentGroup.Item, { value: 'week', 'data-testid': 'week' }, () => 'Week'),
    h(SegmentGroup.Item, { value: 'month', 'data-testid': 'month' }, () => 'Month'),
  ])

const serverSegments = () =>
  segments({ name: 'view', defaultValue: 'week' }, {}, { renderBeforeHydration: true })

describe('SegmentGroup: the idioms of the SegmentGroup before the primitive', () => {
  it('renders a radiogroup of radios with the orientation and the checked state', async () => {
    const container = mount(() => segments({ defaultValue: 'week' }))
    await settle()
    const group = byId(container, 'group')!
    expect(group.tagName).toBe('DIV')
    expect(group.getAttribute('role')).toBe('radiogroup')
    expect(group.getAttribute('aria-orientation')).toBe('horizontal')
    expect(group.getAttribute('data-orientation')).toBe('horizontal')
    const week = byId(container, 'week')!
    expect(week.tagName).toBe('SPAN')
    expect(week.getAttribute('role')).toBe('radio')
    expect(week.getAttribute('aria-checked')).toBe('true')
    expect(week.hasAttribute('data-checked')).toBe(true)
    expect(week.getAttribute('data-orientation')).toBe('horizontal')
    expect(byId(container, 'day')!.getAttribute('aria-checked')).toBe('false')
    expect(byId(container, 'day')!.hasAttribute('data-unchecked')).toBe(true)
    expect(container.querySelectorAll('input[type="radio"]').length).toBe(3)
  })

  it('checks on a press, reporting the value, the reason and the event, and a cancel keeps it', async () => {
    const calls: [string, string, Event | undefined][] = []
    const model = vi.fn()
    const container = mount(() =>
      segments({
        defaultValue: 'day',
        onValueChange: (value: string, details: any) =>
          calls.push([value, details.reason, details.event]),
        'onUpdate:value': model,
      }),
    )
    await settle()
    await press(byId(container, 'month')!)
    expect(byId(container, 'month')!.getAttribute('aria-checked')).toBe('true')
    expect(byId(container, 'day')!.getAttribute('aria-checked')).toBe('false')
    expect(calls).toHaveLength(1)
    expect(calls[0].slice(0, 2)).toEqual(['month', 'none'])
    expect(calls[0][2]).toBeInstanceOf(Event)
    expect(model.mock.calls).toEqual([['month']])

    const cancel = mount(() =>
      segments({
        defaultValue: 'day',
        onValueChange: (_: string, details: any) => details.cancel(),
      }),
    )
    await settle()
    await press(byId(cancel, 'month')!)
    expect(byId(cancel, 'day')!.getAttribute('aria-checked')).toBe('true')
    expect(byId(cancel, 'month')!.getAttribute('aria-checked')).toBe('false')
  })

  it('follows a controlled value, and null checks nothing', async () => {
    const value = ref<string | null>('day')
    const container = mount(() => segments({ value: value.value, onValueChange: () => {} }))
    await settle()
    await press(byId(container, 'week')!)
    expect(byId(container, 'day')!.getAttribute('aria-checked')).toBe('true')
    value.value = 'month'
    await settle()
    expect(byId(container, 'month')!.getAttribute('aria-checked')).toBe('true')
    value.value = null
    await settle()
    for (const id of ['day', 'week', 'month']) {
      expect(byId(container, id)!.getAttribute('aria-checked')).toBe('false')
    }
    await vi.waitFor(() => expect(byId(container, 'indicator')).toBeNull())
  })

  it('moves the checked segment with the arrow keys, wrapping', async () => {
    const container = mount(() => segments({ defaultValue: 'day' }))
    await settle()
    const day = byId(container, 'day')!
    day.focus()
    await key(day, 'ArrowRight')
    expect(byId(container, 'week')!.getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(byId(container, 'week'))
    await key(byId(container, 'week')!, 'ArrowLeft')
    await key(byId(container, 'day')!, 'ArrowLeft')
    expect(byId(container, 'month')!.getAttribute('aria-checked')).toBe('true')
  })

  it('uses vertical orientation on the group, the items and the indicator', async () => {
    const container = mount(() => segments({ orientation: 'vertical', defaultValue: 'day' }))
    await settle()
    expect(byId(container, 'group')!.getAttribute('aria-orientation')).toBe('vertical')
    expect(byId(container, 'group')!.getAttribute('data-orientation')).toBe('vertical')
    expect(byId(container, 'week')!.getAttribute('data-orientation')).toBe('vertical')
    expect(byId(container, 'indicator')!.getAttribute('data-orientation')).toBe('vertical')
    await key(byId(container, 'day')!, 'ArrowDown')
    expect(byId(container, 'week')!.getAttribute('aria-checked')).toBe('true')
  })

  it('marks disabled, read-only and required, and ignores a press while disabled or read-only', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => [
      segments({ 'data-testid': 'off', disabled: true, defaultValue: 'day', onValueChange }),
      segments({ 'data-testid': 'ro', readOnly: true, defaultValue: 'day', onValueChange }),
      segments({ 'data-testid': 'req', required: true, defaultValue: 'day' }),
    ])
    await settle()
    const off = byId(container, 'off')!
    expect(off.hasAttribute('data-disabled')).toBe(true)
    await press(off.querySelectorAll('[role="radio"]')[1])
    const ro = byId(container, 'ro')!
    await press(ro.querySelectorAll('[role="radio"]')[1])
    expect(onValueChange).not.toHaveBeenCalled()
    expect(ro.getAttribute('aria-readonly')).toBe('true')
    expect(byId(container, 'req')!.getAttribute('aria-required')).toBe('true')
  })

  it('disables an item alone and skips it with the arrow keys', async () => {
    const container = mount(() => segments({ defaultValue: 'day' }, { disabled: false }))
    await settle()
    const items = h(SegmentGroup.Root, { 'aria-label': 'View', 'data-testid': 'g2' }, () => [
      h(SegmentGroup.Item, { value: 'a', 'data-testid': 'a' }, () => 'A'),
      h(SegmentGroup.Item, { value: 'b', disabled: true, 'data-testid': 'b' }, () => 'B'),
      h(SegmentGroup.Item, { value: 'c', 'data-testid': 'c' }, () => 'C'),
    ])
    const other = mount(() => items)
    await settle()
    expect(byId(other, 'b')!.hasAttribute('data-disabled')).toBe(true)
    await press(byId(other, 'a')!)
    byId(other, 'a')!.focus()
    await key(byId(other, 'a')!, 'ArrowRight')
    expect(byId(other, 'c')!.getAttribute('aria-checked')).toBe('true')
    expect(container).toBeTruthy()
  })

  it('submits the checked value with name, and the form reset brings the default back', async () => {
    const container = mount(() =>
      h(Form, { 'data-testid': 'form' }, () => [
        segments({ name: 'view', defaultValue: 'week' }),
        h('button', { type: 'reset', 'data-testid': 'reset' }),
      ]),
    )
    await settle()
    const form = byId(container, 'form') as HTMLFormElement
    expect(new FormData(form).get('view')).toBe('week')
    await press(byId(container, 'month')!)
    expect(new FormData(form).get('view')).toBe('month')
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 10))
    await settle()
    expect(byId(container, 'week')!.getAttribute('aria-checked')).toBe('true')
    expect(new FormData(form).get('view')).toBe('week')
  })

  it('gives its hidden inputs the form attribute and calls inputRef', async () => {
    const itemInput = ref<HTMLInputElement | null>(null)
    const groupInput = vi.fn()
    const container = mount(() =>
      segments(
        { form: 'outside', name: 'view', defaultValue: 'day', inputRef: groupInput },
        { inputRef: (input: HTMLInputElement | null) => (itemInput.value = input) },
      ),
    )
    await settle()
    const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]')
    expect(inputs[0].getAttribute('form')).toBe('outside')
    expect(inputs[0].name).toBe('view')
    expect(itemInput.value).toBe(inputs[0])
    expect(groupInput.mock.calls.length).toBeGreaterThan(0)
  })

  it('is named by a Field label, and an item keeps its own name', async () => {
    const container = mount(() =>
      h(Field.Root, null, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'View'),
        segments({ 'aria-label': undefined, defaultValue: 'day' }),
      ]),
    )
    await settle()
    const group = byId(container, 'group')!
    const label = byId(container, 'label')!
    expect(group.getAttribute('aria-labelledby')).toBe(label.id)
    expect(byId(container, 'day')!.hasAttribute('aria-labelledby')).toBe(false)
  })

  it('gives the class function, the style function and the render function the extended state', async () => {
    const container = mount(() =>
      h(
        SegmentGroup.Root,
        {
          'aria-label': 'View',
          orientation: 'vertical',
          defaultValue: 'b',
          'data-testid': 'group',
          className: (state: any) => `v-${state.value}-${state.orientation}`,
          style: (state: any) => ({ '--picked': state.value }),
        },
        () => [
          h(
            SegmentGroup.Item,
            {
              value: 'a',
              'data-testid': 'item',
              className: (state: any) => `o-${state.orientation}-${state.checked}`,
              render: (props: any, state: any) =>
                h('span', { ...props, 'data-state-orientation': state.orientation }),
            },
            () => 'A',
          ),
          h(SegmentGroup.Item, { value: 'b' }, () => 'B'),
        ],
      ),
    )
    await settle()
    const group = byId(container, 'group')!
    expect(group.className).toBe('v-b-vertical')
    expect(group.style.getPropertyValue('--picked')).toBe('b')
    const item = byId(container, 'item')!
    expect(item.className).toBe('o-vertical-false')
    expect(item.getAttribute('data-state-orientation')).toBe('vertical')
  })

  it('renders the indicator only while a value is checked, hidden until measured', async () => {
    const container = mount(() =>
      segments(
        { defaultValue: 'week' },
        {},
        {
          className: (state: any) => `i-${state.value}-${state.orientation}`,
        },
      ),
    )
    await settle()
    const indicator = byId(container, 'indicator')!
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('role')).toBe('presentation')
    expect(indicator.className).toBe('i-week-horizontal')
    expect(indicator.hasAttribute('data-activation-direction')).toBe(true)

    const none = mount(() => segments({}))
    await settle()
    expect(byId(none, 'indicator')).toBeNull()
    await press(byId(none, 'week')!)
    expect(byId(none, 'indicator')).not.toBeNull()
  })

  it('exposes the root element as $el, and an item its rootRef and inputRef', async () => {
    const root = ref<{ $el: Element } | null>(null)
    const item = ref<{
      rootRef: { current: Element | null }
      inputRef: { current: Element | null }
    } | null>(null)
    const indicator = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(
        SegmentGroup.Root,
        { ref: root, 'aria-label': 'View', 'data-testid': 'group', defaultValue: 'a' },
        () => [
          h(SegmentGroup.Indicator, { ref: indicator, 'data-testid': 'indicator' }),
          h(SegmentGroup.Item, { ref: item, value: 'a', 'data-testid': 'a' }, () => 'A'),
        ],
      ),
    )
    await settle()
    expect(root.value!.$el).toBe(byId(container, 'group'))
    expect(item.value!.rootRef.current).toBe(byId(container, 'a'))
    expect(item.value!.inputRef.current).toBe(container.querySelector('input[type="radio"]'))
    expect(indicator.value!.$el).toBe(byId(container, 'indicator'))
  })

  it('warns for a controlled value with no handler, a group with no name and a duplicate', async () => {
    quiet()
    mount(() =>
      h(SegmentGroup.Root, { value: 'a' }, () => [
        h(SegmentGroup.Item, { value: 'a' }, () => 'A'),
        h(SegmentGroup.Item, { value: 'a' }, () => 'Again'),
        h(SegmentGroup.Item, { value: 'x' }),
      ]),
    )
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    const text = messages()
    expect(text.some((message) => message.includes('without `onValueChange`'))).toBe(true)
    expect(text.some((message) => message.includes('the group has no accessible name'))).toBe(true)
    expect(text.some((message) => message.includes('share the value'))).toBe(true)
    expect(text.some((message) => message.includes('Item with the value "x"'))).toBe(true)
    clearLogs()
  })

  it('counts v-model:value as a handler', async () => {
    mount(() => segments({ value: 'day', 'onUpdate:value': () => {} }))
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(messages()).toEqual([])
  })

  it('throws outside a Root', () => {
    quiet()
    const container = document.createElement('div')
    const app = createApp({ render: () => h(SegmentGroup.Item, { value: 'a' }) })
    expect(() => app.mount(container)).toThrow(/SegmentGroupRootContext is missing/)
    clearLogs()
  })

  it('renders on the server with the prehydration script and hydrates with no mismatch', async () => {
    const render = serverSegments
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('<script')
    expect(html).toContain('role="radiogroup"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(byId(container, 'week')!.getAttribute('aria-checked')).toBe('true')
    expect(container.querySelector('script')).toBeNull()
  })
})
