import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar } from '../src/toolbar'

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
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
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

const toggles = (groupProps: Record<string, unknown> = {}, disabled?: string) =>
  h(ToggleGroup, { 'data-testid': 'group', ...groupProps }, () =>
    ['a', 'b', 'c'].map((value) =>
      h(Toggle, { value, 'data-testid': value, disabled: value === disabled }),
    ),
  )

const radios = (groupProps: Record<string, unknown> = {}) =>
  h(RadioGroup, { 'data-testid': 'group', ...groupProps }, () =>
    ['a', 'b', 'c'].map((value) =>
      h(Radio.Root, { value, 'data-testid': value }, () =>
        h(Radio.Indicator, { 'data-testid': `i-${value}` }),
      ),
    ),
  )

const toggleTree = () => toggles({ defaultValue: ['a'] })
const radioTree = () => radios({ defaultValue: 'b', name: 'letter' })

describe('ToggleGroup: the idioms of the ToggleGroup before the primitive', () => {
  it('renders role group with its state attributes and the toggles pressed from defaultValue', async () => {
    const container = mount(() => toggles({ defaultValue: ['b'], orientation: 'vertical' }))
    await settle()
    const group = byId(container, 'group')
    expect(group.tagName).toBe('DIV')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('data-orientation')).toBe('vertical')
    expect(group.hasAttribute('data-disabled')).toBe(false)
    expect(group.hasAttribute('data-multiple')).toBe(false)
    expect(byId(container, 'a').getAttribute('aria-pressed')).toBe('false')
    expect(byId(container, 'b').getAttribute('aria-pressed')).toBe('true')
  })

  it('reports valueChange with the next value, reason none and the event, then update:value', async () => {
    const calls: [string[], string, Event | undefined][] = []
    const model = vi.fn()
    const container = mount(() =>
      toggles({
        onValueChange: (value: string[], details: any) =>
          calls.push([value, details.reason, details.event]),
        'onUpdate:value': model,
      }),
    )
    await settle()
    await press(byId(container, 'a'))
    await press(byId(container, 'b'))
    expect(calls.map((call) => call.slice(0, 2))).toEqual([
      [['a'], 'none'],
      [['b'], 'none'],
    ])
    expect(calls[0][2]).toBeInstanceOf(Event)
    expect(model.mock.calls).toEqual([[['a']], [['b']]])
    await press(byId(container, 'b'))
    expect(calls.at(-1)![0]).toEqual([])
  })

  it('stays put when controlled, and follows the value the parent gives', async () => {
    const value = ref<string[]>(['a'])
    const onValueChange = vi.fn()
    const container = mount(() => toggles({ value: value.value, onValueChange }))
    await settle()
    await press(byId(container, 'b'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(byId(container, 'a').getAttribute('aria-pressed')).toBe('true')
    expect(byId(container, 'b').getAttribute('aria-pressed')).toBe('false')
    value.value = ['b', 'c']
    await settle()
    expect(byId(container, 'b').getAttribute('aria-pressed')).toBe('true')
    expect(byId(container, 'c').getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps several pressed with multiple, in the order they were pressed', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => toggles({ multiple: true, onValueChange }))
    await settle()
    await press(byId(container, 'c'))
    await press(byId(container, 'a'))
    expect(onValueChange.mock.lastCall![0]).toEqual(['c', 'a'])
    expect(byId(container, 'group').hasAttribute('data-multiple')).toBe(true)
  })

  it('marks the group and its toggles disabled and ignores presses', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => toggles({ disabled: true, onValueChange }))
    await settle()
    expect(byId(container, 'group').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'a').hasAttribute('data-disabled')).toBe(true)
    await press(byId(container, 'a'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('has a single tab stop that follows focus, skipping a disabled toggle', async () => {
    const container = mount(() => toggles({}, 'b'))
    await settle()
    const [a, b, c] = ['a', 'b', 'c'].map((id) => byId(container, id))
    expect([a, b, c].map((toggle) => toggle.tabIndex)).toEqual([0, -1, -1])
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(c)
    expect([a, b, c].map((toggle) => toggle.tabIndex)).toEqual([-1, -1, 0])
    await key(c, 'Home')
    expect(document.activeElement).toBe(a)
    await key(a, 'End')
    expect(document.activeElement).toBe(c)
  })

  it('wraps by default and stops at the end with loopFocus false', async () => {
    const looped = mount(() => toggles())
    const stopped = mount(() => toggles({ loopFocus: false }))
    await settle()
    for (const [container, last] of [
      [looped, 'a'],
      [stopped, 'c'],
    ] as const) {
      const c = byId(container, 'c')
      c.focus()
      await key(c, 'ArrowRight')
      expect(document.activeElement).toBe(byId(container, last))
    }
  })

  it('uses the vertical arrows when vertical', async () => {
    const vertical = mount(() => toggles({ orientation: 'vertical' }))
    await settle()
    const a = byId(vertical, 'a')
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(a)
    await key(a, 'ArrowDown')
    expect(document.activeElement).toBe(byId(vertical, 'b'))
  })

  it('reverses the horizontal arrows under an rtl DirectionProvider', async () => {
    const container = mount(() =>
      h(DirectionProvider, { direction: 'rtl' }, () => toggles({ defaultValue: [] })),
    )
    await settle()
    const a = byId(container, 'a')
    a.focus()
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(byId(container, 'b'))
  })

  it('takes class, style, render and refs like any part', async () => {
    const group = ref<{ $el: HTMLElement } | null>(null)
    const element = ref<HTMLElement | null>(null)
    const container = mount(() => [
      h(
        ToggleGroup,
        {
          ref: group,
          class: 'own',
          style: { opacity: '0.5' },
          'data-testid': 'group',
          defaultValue: ['a'],
        },
        () => h(Toggle, { value: 'a' }),
      ),
      h(
        ToggleGroup,
        {
          ref: (value: any) => (element.value = value?.$el ?? value),
          'data-testid': 'rendered',
          render: (props: Record<string, unknown>, state: { multiple: boolean }) =>
            h('section', { ...props, 'data-multiple-state': String(state.multiple) }),
        },
        () => h(Toggle, { value: 'a' }),
      ),
    ])
    await settle()
    const first = byId(container, 'group')
    expect(first.className).toBe('own')
    expect(first.style.opacity).toBe('0.5')
    expect(group.value!.$el).toBe(first)
    const rendered = byId(container, 'rendered')
    expect(rendered.tagName).toBe('SECTION')
    expect(rendered.getAttribute('data-multiple-state')).toBe('false')
    expect(element.value).toBe(rendered)
  })

  it.each(['onFocus', 'onFocusin'])(
    'keeps the tab stop where it was when an author %s calls preventBaseUIHandler',
    async (spelling) => {
      const veto = (event: Event & { preventBaseUIHandler(): void }) => event.preventBaseUIHandler()
      const container = mount(() =>
        h(ToggleGroup, null, () => [
          h(Toggle, { value: 'a', 'data-testid': 'a' }),
          h(Toggle, { value: 'b', 'data-testid': 'b', [spelling]: veto }),
        ]),
      )
      await settle()
      byId(container, 'b').focus()
      await settle()
      expect(byId(container, 'a').tabIndex).toBe(0)
      expect(byId(container, 'b').tabIndex).toBe(-1)
    },
  )

  it('moves the tab stop to a focused toggle with an author onFocusin that does not prevent', async () => {
    const onFocusin = vi.fn()
    const container = mount(() =>
      h(ToggleGroup, null, () => [
        h(Toggle, { value: 'a', 'data-testid': 'a' }),
        h(Toggle, { value: 'b', 'data-testid': 'b', onFocusin }),
      ]),
    )
    await settle()
    byId(container, 'b').focus()
    await settle()
    expect(onFocusin).toHaveBeenCalledTimes(1)
    expect(byId(container, 'b').tabIndex).toBe(0)
  })

  it('warns for a toggle with no value in a group that has a value', async () => {
    const error = logs[0] as unknown as { mockImplementation(fn: () => void): unknown }
    error.mockImplementation(() => {})
    mount(() =>
      h(ToggleGroup, { defaultValue: ['a'] }, () => [h(Toggle, { value: 'a' }), h(Toggle)]),
    )
    await settle()
    const text = logs[0].mock.calls.flat().join(' ')
    expect(text).toContain('rendered in a `<ToggleGroup>` has no explicit `value` prop')
    logs[0].mock.calls.length = 0
  })

  it('has no roving of its own inside a Toolbar, whose arrows move through it', async () => {
    const container = mount(() =>
      h(Toolbar.Root, null, () => [
        h(Toolbar.Button, { 'data-testid': 'button' }),
        toggles({ defaultValue: ['a'] }),
      ]),
    )
    await settle()
    const button = byId(container, 'button')
    button.focus()
    await key(button, 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'a'))
    await key(byId(container, 'a'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'b'))
  })

  it('is disabled by a disabled Toolbar and by a disabled Toolbar.Group', async () => {
    const container = mount(() => [
      h(Toolbar.Root, { disabled: true }, () => toggles({ defaultValue: [] })),
      h(Toolbar.Root, null, () =>
        h(Toolbar.Group, { disabled: true }, () =>
          h(ToggleGroup, { 'data-testid': 'g2' }, () =>
            h(Toggle, { value: 'x', 'data-testid': 'x' }),
          ),
        ),
      ),
    ])
    await settle()
    expect(byId(container, 'group').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'a').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'g2').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'x').hasAttribute('data-disabled')).toBe(true)
  })

  it('renders on the server and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: toggleTree }))
    expect(html).toContain('role="group"')
    expect(html).toContain('aria-pressed="true"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: toggleTree })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(byId(container, 'a').getAttribute('aria-pressed')).toBe('true')
    expect(byId(container, 'a').tabIndex).toBe(0)
  })
})

describe('RadioGroup: the idioms of the RadioGroup before the primitive', () => {
  it('renders role radiogroup with the flags, and each radio checked from defaultValue', async () => {
    const container = mount(() => radios({ defaultValue: 'b', required: true, readOnly: true }))
    await settle()
    const group = byId(container, 'group')
    expect(group.getAttribute('role')).toBe('radiogroup')
    expect(group.getAttribute('aria-required')).toBe('true')
    expect(group.getAttribute('aria-readonly')).toBe('true')
    expect(group.hasAttribute('data-required')).toBe(true)
    expect(group.hasAttribute('data-readonly')).toBe(true)
    expect(group.hasAttribute('data-disabled')).toBe(false)
    expect(byId(container, 'b').getAttribute('aria-checked')).toBe('true')
    expect(byId(container, 'i-b')).not.toBe(null)
    expect(byId(container, 'i-a')).toBe(null)
  })

  it('has one tab stop on the checked radio, and on the first without a value', async () => {
    const checked = mount(() => radios({ defaultValue: 'c' }))
    const none = mount(() => radios())
    await settle()
    expect(['a', 'b', 'c'].map((id) => byId(checked, id).tabIndex)).toEqual([-1, -1, 0])
    expect(['a', 'b', 'c'].map((id) => byId(none, id).tabIndex)).toEqual([0, -1, -1])
  })

  it('has its tab stop and arrow keys inside a Field', async () => {
    const container = mount(() => h(Field.Root, null, () => radios()))
    await settle()
    expect(['a', 'b', 'c'].map((id) => byId(container, id).tabIndex)).toEqual([0, -1, -1])
    const a = byId(container, 'a')
    a.focus()
    await key(a, 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'b'))
    expect(byId(container, 'b').getAttribute('aria-checked')).toBe('true')
  })

  it('selects the radio an arrow key reaches, wraps, and ignores Home and End', async () => {
    const onValueChange = vi.fn()
    const container = mount(() => radios({ defaultValue: 'a', onValueChange }))
    await settle()
    const a = byId(container, 'a')
    a.focus()
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(byId(container, 'c'))
    expect(byId(container, 'c').getAttribute('aria-checked')).toBe('true')
    await key(byId(container, 'c'), 'Home')
    expect(document.activeElement).toBe(byId(container, 'c'))
    await key(byId(container, 'c'), 'ArrowDown')
    expect(document.activeElement).toBe(byId(container, 'a'))
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['c', 'a'])
  })

  it('reverses the horizontal arrows under an rtl DirectionProvider', async () => {
    const container = mount(() =>
      h(DirectionProvider, { direction: 'rtl' }, () => radios({ defaultValue: 'a' })),
    )
    await settle()
    const a = byId(container, 'a')
    a.focus()
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(byId(container, 'b'))
  })

  it('takes a callback inputRef with its cleanup and a new ref after the first', async () => {
    const cleanup = vi.fn()
    const first = vi.fn((_input: HTMLInputElement | null) => cleanup)
    const second = vi.fn()
    const current = ref<any>(first)
    const container = mount(() => radios({ defaultValue: 'b', inputRef: current.value }))
    await settle()
    expect(first.mock.lastCall![0]).toBe(byId(container, 'b').nextElementSibling)
    const calls = cleanup.mock.calls.length
    current.value = second
    await settle()
    expect(cleanup.mock.calls.length).toBe(calls + 1)
    expect(second).toHaveBeenCalledWith(byId(container, 'b').nextElementSibling)
  })

  it('forwards the first input while nothing is checked, then the checked one', async () => {
    const inputRef = { current: null as HTMLInputElement | null }
    const container = mount(() => radios({ inputRef }))
    await settle()
    expect(inputRef.current).toBe(byId(container, 'a').nextElementSibling)
    await press(byId(container, 'c'))
    expect(inputRef.current).toBe(byId(container, 'c').nextElementSibling)
  })

  it('submits name and form on the hidden inputs, and the Field name wins', async () => {
    const container = mount(() => [
      h(RadioGroup, { name: 'own', form: 'outside', defaultValue: 'a' }, () =>
        h(Radio.Root, { value: 'a', 'data-testid': 'x' }),
      ),
      h(Field.Root, { name: 'field' }, () =>
        h(RadioGroup, { name: 'own' }, () => h(Radio.Root, { value: 'a', 'data-testid': 'y' })),
      ),
    ])
    await settle()
    const first = byId(container, 'x').nextElementSibling!
    expect(first.getAttribute('name')).toBe('own')
    expect(first.getAttribute('form')).toBe('outside')
    expect(byId(container, 'y').nextElementSibling!.getAttribute('name')).toBe('field')
  })

  it('touches its Field and validates on blur when focus leaves the group', async () => {
    const validate = vi.fn(() => null)
    const container = mount(() => [
      h(Field.Root, { 'data-testid': 'field', validationMode: 'onBlur', validate }, () =>
        radios({ defaultValue: 'a' }),
      ),
      h('button', { 'data-testid': 'outside' }),
    ])
    await settle()
    const field = byId(container, 'field')
    const a = byId(container, 'a')
    a.focus()
    await key(a, 'ArrowRight')
    const before = validate.mock.calls.length
    byId(container, 'outside').focus()
    await settle()
    expect(field.hasAttribute('data-touched')).toBe(true)
    expect(validate.mock.calls.length).toBeGreaterThan(before)
  })

  it('is named by a Fieldset legend, or by the Field label before it', async () => {
    const container = mount(() => [
      h(Fieldset.Root, null, () => [
        h(Fieldset.Legend, { 'data-testid': 'legend' }, () => 'Letters'),
        radios({ defaultValue: 'a' }),
      ]),
      h(Fieldset.Root, null, () => [
        h(Fieldset.Legend, null, () => 'Other'),
        h(Field.Root, null, () => [
          h(Field.Label, { 'data-testid': 'label' }, () => 'Letter'),
          h(RadioGroup, { 'data-testid': 'labelled' }, () => h(Radio.Root, { value: 'a' })),
        ]),
      ]),
    ])
    await settle()
    expect(byId(container, 'group').getAttribute('aria-labelledby')).toBe(
      byId(container, 'legend').id,
    )
    expect(byId(container, 'labelled').getAttribute('aria-labelledby')).toBe(
      byId(container, 'label').id,
    )
  })

  it.each(['onFocus', 'onFocusin'])(
    'keeps the tab stop where it was when an author %s calls preventBaseUIHandler',
    async (spelling) => {
      const veto = (event: Event & { preventBaseUIHandler(): void }) => event.preventBaseUIHandler()
      const container = mount(() =>
        h(RadioGroup, { defaultValue: 'a' }, () => [
          h(Radio.Root, { value: 'a', 'data-testid': 'a' }),
          h(Radio.Root, { value: 'b', 'data-testid': 'b', [spelling]: veto }),
        ]),
      )
      await settle()
      byId(container, 'b').focus()
      await settle()
      expect(byId(container, 'a').tabIndex).toBe(0)
      expect(byId(container, 'b').tabIndex).toBe(-1)
    },
  )

  it('moves the tab stop to a focused radio with an author onFocusin that does not prevent', async () => {
    const onFocusin = vi.fn()
    const container = mount(() =>
      h(RadioGroup, { defaultValue: 'a' }, () => [
        h(Radio.Root, { value: 'a', 'data-testid': 'a' }),
        h(Radio.Root, { value: 'b', 'data-testid': 'b', onFocusin }),
      ]),
    )
    await settle()
    byId(container, 'b').focus()
    await settle()
    expect(onFocusin).toHaveBeenCalledTimes(1)
    expect(byId(container, 'b').tabIndex).toBe(0)
  })

  it('uses the author id on the group', async () => {
    const container = mount(() => radios({ id: 'mine' }))
    await settle()
    expect(byId(container, 'group').id).toBe('mine')
  })

  it('takes class, style, render and refs like any part', async () => {
    const group = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() => [
      h(
        RadioGroup,
        {
          ref: group,
          'data-testid': 'g',
          class: 'own',
          style: { opacity: '0.5' },
        },
        () => h(Radio.Root, { value: 'a' }),
      ),
      h(
        RadioGroup,
        {
          'data-testid': 'r',
          render: (props: Record<string, unknown>, state: { required: boolean }) =>
            h('section', { ...props, 'data-required-state': String(state.required) }),
        },
        () => h(Radio.Root, { value: 'a' }),
      ),
    ])
    await settle()
    const first = byId(container, 'g')
    expect(first.className).toContain('own')
    expect(first.style.opacity).toBe('0.5')
    expect(group.value!.$el).toBe(first)
    expect(byId(container, 'r').tagName).toBe('SECTION')
    expect(byId(container, 'r').getAttribute('data-required-state')).toBe('false')
  })

  it('puts the checked state back on the inputs after a canceled change', async () => {
    const container = mount(() =>
      radios({
        defaultValue: 'a',
        name: 'letter',
        onValueChange: (_: string, details: any) => details.cancel(),
      }),
    )
    await settle()
    await press(byId(container, 'b'))
    await press(byId(container, 'c'))
    const inputs = [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(inputs.map((input) => input.checked)).toEqual([true, false, false])
  })

  it('renders on the server and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: radioTree }))
    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('aria-checked="true"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: radioTree })
    app.mount(container)
    await settle()
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    expect(byId(container, 'b').getAttribute('aria-checked')).toBe('true')
    expect(byId(container, 'b').tabIndex).toBe(0)
  })
})
