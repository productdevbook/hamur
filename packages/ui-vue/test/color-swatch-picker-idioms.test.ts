import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ColorPicker } from '../src/color-picker'
import { ColorSwatchPicker } from '../src/color-swatch-picker'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'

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

const COLORS = ['#ff0000', '#00ff00', '#0000ff']
const picker = (
  rootProps: Record<string, unknown> = {},
  itemProps: Record<string, Record<string, unknown>> = {},
) =>
  h(ColorSwatchPicker.Root, { 'aria-label': 'Presets', 'data-testid': 'root', ...rootProps }, () =>
    COLORS.map((value) =>
      h(ColorSwatchPicker.Item, { key: value, value, 'data-testid': value, ...itemProps[value] }),
    ),
  )
const checked = (container: Element) =>
  COLORS.filter((value) => byId(container, value).getAttribute('aria-checked') === 'true')
const hiddenInput = (container: Element) =>
  byId(container, 'root').nextElementSibling as HTMLInputElement | null

const render = () => h('div', [picker({ name: 'preset', defaultValue: '#00ff00' })])

const inPicker = (pickerProps: Record<string, unknown> = {}) =>
  h(ColorPicker.Root, { 'aria-label': 'Background', name: 'color', ...pickerProps }, () => picker())

describe('ColorSwatchPicker: the idioms of the ColorSwatchPicker before the primitive', () => {
  it('renders a radiogroup of span radios named by their colors, with --color', async () => {
    const container = mount(() => picker({ defaultValue: '#00ff00' }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('radiogroup')
    expect(root.getAttribute('aria-label')).toBe('Presets')
    expect(root.hasAttribute('aria-disabled')).toBe(false)
    expect(root.hasAttribute('aria-readonly')).toBe(false)
    expect(root.hasAttribute('aria-required')).toBe(false)
    expect(root.hasAttribute('aria-invalid')).toBe(false)
    expect(root.hasAttribute('data-disabled')).toBe(false)
    const names = COLORS.map((value) => byId(container, value).getAttribute('aria-label'))
    expect(names.every((name) => name)).toBe(true)
    expect(new Set(names).size).toBe(3)
    for (const value of COLORS) {
      const item = byId(container, value)
      expect(item.tagName).toBe('SPAN')
      expect(item.getAttribute('role')).toBe('radio')
      expect(item.getAttribute('aria-checked')).toBe(String(value === '#00ff00'))
      expect(item.hasAttribute(value === '#00ff00' ? 'data-checked' : 'data-unchecked')).toBe(true)
      expect(item.hasAttribute('aria-disabled')).toBe(false)
    }
    expect(byId(container, '#ff0000').style.getPropertyValue('--color')).toBe('rgb(255 0 0)')
    expect(byId(container, '#0000ff').style.getPropertyValue('--color')).toBe('rgb(0 0 255)')
  })

  it('checks the item equal to the value after parsing, and none for null or an unknown color', async () => {
    const value = ref<string | null>('#F00')
    const container = mount(() => picker({ value: value.value }))
    await settle()
    expect(checked(container)).toEqual(['#ff0000'])
    value.value = 'rgb(0 0 255)'
    await settle()
    expect(checked(container)).toEqual(['#0000ff'])
    value.value = null
    await settle()
    expect(checked(container)).toEqual([])
    value.value = '#123456'
    await settle()
    expect(checked(container)).toEqual([])
  })

  it('has one tab stop: the checked item, else the first', async () => {
    const container = mount(() => [
      picker({ defaultValue: '#00ff00' }),
      h('hr'),
      h(ColorSwatchPicker.Root, { 'aria-label': 'Other' }, () =>
        COLORS.map((value) =>
          h(ColorSwatchPicker.Item, { key: value, value, 'data-testid': `other${value}` }),
        ),
      ),
    ])
    await settle()
    expect(COLORS.map((value) => byId(container, value).getAttribute('tabindex'))).toEqual([
      '-1',
      '0',
      '-1',
    ])
    expect(
      COLORS.map((value) => byId(container, `other${value}`).getAttribute('tabindex')),
    ).toEqual(['0', '-1', '-1'])
  })

  it('checks a pressed item with valueChange, then update:value, with the item-press reason', async () => {
    const changes: [string | null, string][] = []
    const updates: (string | null)[] = []
    const container = mount(() =>
      picker({
        onValueChange: (value: string | null, details: { reason: string }) =>
          changes.push([value, details.reason]),
        'onUpdate:value': (value: string | null) => updates.push(value),
      }),
    )
    await settle()
    await press(byId(container, '#00ff00'))
    expect(changes).toEqual([['#00ff00', 'item-press']])
    expect(updates).toEqual(['#00ff00'])
    expect(checked(container)).toEqual(['#00ff00'])
    expect(byId(container, '#00ff00').getAttribute('tabindex')).toBe('0')
    expect(byId(container, '#ff0000').getAttribute('tabindex')).toBe('-1')
  })

  it('holds a controlled value and honors a canceled change', async () => {
    const container = mount(() => [
      picker({ value: '#ff0000', onValueChange: () => {} }),
      h(
        ColorSwatchPicker.Root,
        {
          'aria-label': 'Canceled',
          defaultValue: '#ff0000',
          onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
        },
        () => h(ColorSwatchPicker.Item, { value: '#0000ff', 'data-testid': 'blue' }),
      ),
    ])
    await settle()
    await press(byId(container, '#00ff00'))
    expect(checked(container)).toEqual(['#ff0000'])
    await press(byId(container, 'blue'))
    expect(byId(container, 'blue').getAttribute('aria-checked')).toBe('false')
  })

  it('moves and checks with the arrows, wrapping, and reports keyboard', async () => {
    const changes: [string | null, string][] = []
    const container = mount(() =>
      picker({
        defaultValue: '#0000ff',
        onValueChange: (value: string | null, details: { reason: string }) =>
          changes.push([value, details.reason]),
      }),
    )
    await settle()
    const blue = byId(container, '#0000ff')
    blue.focus()
    await key(blue, 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, '#ff0000'))
    expect(checked(container)).toEqual(['#ff0000'])
    expect(changes).toEqual([['#ff0000', 'keyboard']])
    await key(document.activeElement!, 'ArrowLeft')
    expect(checked(container)).toEqual(['#0000ff'])
    await key(document.activeElement!, 'ArrowUp')
    expect(checked(container)).toEqual(['#00ff00'])
    await key(document.activeElement!, 'ArrowDown')
    expect(checked(container)).toEqual(['#0000ff'])
  })

  it('does not wrap with loopFocus false, and mirrors the arrows under an rtl DirectionProvider', async () => {
    const container = mount(() => [
      picker({ defaultValue: '#0000ff', loopFocus: false }),
      h(DirectionProvider, { direction: 'rtl' }, () =>
        h(ColorSwatchPicker.Root, { 'aria-label': 'Rtl', defaultValue: '#00ff00' }, () =>
          COLORS.map((value) =>
            h(ColorSwatchPicker.Item, { key: value, value, 'data-testid': `rtl${value}` }),
          ),
        ),
      ),
    ])
    await settle()
    const blue = byId(container, '#0000ff')
    blue.focus()
    await key(blue, 'ArrowRight')
    expect(document.activeElement).toBe(blue)
    expect(blue.getAttribute('aria-checked')).toBe('true')
    const green = byId(container, 'rtl#00ff00')
    green.focus()
    await key(green, 'ArrowLeft')
    expect(byId(container, 'rtl#0000ff').getAttribute('aria-checked')).toBe('true')
  })

  it('checks the focused item with Space and does nothing on Enter', async () => {
    const changes: [string | null, string][] = []
    const container = mount(() =>
      picker({
        onValueChange: (value: string | null, details: { reason: string }) =>
          changes.push([value, details.reason]),
      }),
    )
    await settle()
    const red = byId(container, '#ff0000')
    red.focus()
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    red.dispatchEvent(enter)
    expect(enter.defaultPrevented).toBe(true)
    expect(changes).toEqual([])
    await key(red, ' ')
    expect(changes).toEqual([['#ff0000', 'keyboard']])
    expect(checked(container)).toEqual(['#ff0000'])
  })

  it('skips and ignores a disabled item', async () => {
    const changes: (string | null)[] = []
    const container = mount(() =>
      picker(
        { defaultValue: '#ff0000', onValueChange: (value: string | null) => changes.push(value) },
        { '#00ff00': { disabled: true } },
      ),
    )
    await settle()
    const green = byId(container, '#00ff00')
    expect(green.hasAttribute('data-disabled')).toBe(true)
    expect(green.getAttribute('aria-disabled')).toBe('true')
    await press(green)
    expect(changes).toEqual([])
    const red = byId(container, '#ff0000')
    red.focus()
    await key(red, 'ArrowRight')
    expect(checked(container)).toEqual(['#0000ff'])
  })

  it('changes nothing while read only, and stays focusable', async () => {
    const changes: (string | null)[] = []
    const container = mount(() =>
      picker({
        defaultValue: '#ff0000',
        readOnly: true,
        onValueChange: (value: string | null) => changes.push(value),
      }),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.getAttribute('aria-readonly')).toBe('true')
    expect(root.hasAttribute('data-readonly')).toBe(true)
    await press(byId(container, '#00ff00'))
    const red = byId(container, '#ff0000')
    red.focus()
    expect(document.activeElement).toBe(red)
    await key(red, 'ArrowRight')
    await key(red, ' ')
    expect(changes).toEqual([])
    expect(checked(container)).toEqual(['#ff0000'])
  })

  it('changes nothing while disabled and has no tab stop', async () => {
    const changes: (string | null)[] = []
    const container = mount(() =>
      picker({
        defaultValue: '#ff0000',
        disabled: true,
        onValueChange: (value: string | null) => changes.push(value),
      }),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.getAttribute('aria-disabled')).toBe('true')
    for (const value of COLORS) {
      expect(byId(container, value).getAttribute('tabindex')).toBe('-1')
      expect(byId(container, value).getAttribute('aria-disabled')).toBe('true')
    }
    await press(byId(container, '#00ff00'))
    expect(changes).toEqual([])
  })

  it('renders a button item with nativeButton and takes aria-label and aria-labelledby over the name', async () => {
    const container = mount(() => [
      h('span', { id: 'token' }, 'Token'),
      picker(
        {},
        {
          '#ff0000': { nativeButton: true, 'aria-label': 'Brand red' },
          '#00ff00': { 'aria-labelledby': 'token' },
        },
      ),
    ])
    await settle()
    const red = byId(container, '#ff0000')
    expect(red.tagName).toBe('BUTTON')
    expect(red.getAttribute('type')).toBe('button')
    expect(red.getAttribute('aria-label')).toBe('Brand red')
    const green = byId(container, '#00ff00')
    expect(green.hasAttribute('aria-label')).toBe(false)
    expect(green.getAttribute('aria-labelledby')).toBe('token')
    expect(byId(container, '#0000ff').tagName).toBe('SPAN')
  })

  it('names the items with getColorName and labels', async () => {
    const container = mount(() => [
      picker({ getColorName: (color: unknown) => (color ? 'Brand' : 'none') }),
      h(
        ColorSwatchPicker.Root,
        {
          'aria-label': 'Labelled',
          locale: 'en-US',
          labels: { transparentColorName: '{color} / {percent} clear' },
        },
        () => h(ColorSwatchPicker.Item, { value: 'rgb(255 0 0 / 0.5)', 'data-testid': 'half' }),
      ),
    ])
    await settle()
    expect(byId(container, '#ff0000').getAttribute('aria-label')).toBe('Brand')
    expect(byId(container, 'half').getAttribute('aria-label')).toMatch(/ \/ 50% clear$/)
  })

  it('submits the value under the name from a hidden input, and nothing while disabled', async () => {
    const container = mount(() => [
      h('form', { 'data-testid': 'form' }, [
        picker({ name: 'preset', form: 'outside', defaultValue: '#ff0000' }),
        h('input', { name: 'plain', value: 'x' }),
      ]),
    ])
    await settle()
    const input = hiddenInput(container)!
    expect(input.tagName).toBe('INPUT')
    expect(input.name).toBe('preset')
    expect(input.getAttribute('form')).toBe('outside')
    expect(input.value).toBe('#ff0000')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.getAttribute('tabindex')).toBe('-1')
    await press(byId(container, '#0000ff'))
    expect(input.value).toBe('#0000ff')
  })

  it('submits an empty string for none, and disables the hidden input with the group', async () => {
    const container = mount(() => [
      h('div', { 'data-testid': 'a' }, picker({ name: 'preset' })),
      h('div', { 'data-testid': 'b' }, [
        h(
          ColorSwatchPicker.Root,
          {
            'aria-label': 'D',
            name: 'off',
            disabled: true,
            defaultValue: '#ff0000',
            'data-testid': 'off',
          },
          () => h(ColorSwatchPicker.Item, { value: '#ff0000' }),
        ),
      ]),
    ])
    await settle()
    const input = hiddenInput(byId(container, 'a'))!
    expect(input.value).toBe('')
    expect(input.disabled).toBe(false)
    const off = byId(container, 'off').nextElementSibling as HTMLInputElement
    expect(off.disabled).toBe(true)
  })

  it('takes the colors an autofill writes into the hidden input, as reason none', async () => {
    const changes: [string | null, string][] = []
    const container = mount(() =>
      picker({
        name: 'preset',
        onValueChange: (value: string | null, details: { reason: string }) =>
          changes.push([value, details.reason]),
      }),
    )
    await settle()
    const input = hiddenInput(container)!
    input.value = 'rgb(0 0 255)'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(changes).toEqual([['rgb(0 0 255)', 'none']])
    expect(checked(container)).toEqual(['#0000ff'])
    input.value = 'nope'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(changes.length).toBe(1)
  })

  it('gives the hidden input to inputRef', async () => {
    const element = ref<HTMLInputElement | null>(null)
    const holder = { current: null as HTMLInputElement | null }
    const container = mount(() => [
      picker({ name: 'a', inputRef: (input: HTMLInputElement | null) => (element.value = input) }),
      h('div', { 'data-testid': 'b' }, [
        h(
          ColorSwatchPicker.Root,
          { 'aria-label': 'B', name: 'b', inputRef: holder, 'data-testid': 'rb' },
          () => h(ColorSwatchPicker.Item, { value: '#ff0000' }),
        ),
      ]),
    ])
    await settle()
    expect(element.value).toBe(hiddenInput(container))
    expect(holder.current).toBe(byId(container, 'rb').nextElementSibling)
  })

  it('restores defaultValue on the form reset, as reason none', async () => {
    const changes: [string | null, string][] = []
    const container = mount(() =>
      h('form', { 'data-testid': 'form' }, [
        picker({
          name: 'preset',
          defaultValue: '#ff0000',
          onValueChange: (value: string | null, details: { reason: string }) =>
            changes.push([value, details.reason]),
        }),
      ]),
    )
    await settle()
    await press(byId(container, '#00ff00'))
    expect(checked(container)).toEqual(['#00ff00'])
    ;(byId(container, 'form') as HTMLFormElement).reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await settle()
    expect(checked(container)).toEqual(['#ff0000'])
    expect(changes.at(-1)).toEqual(['#ff0000', 'none'])
    expect(hiddenInput(container)!.value).toBe('#ff0000')
  })

  it('is named by the Field label, takes the Field name and touches and dirties its Field', async () => {
    const container = mount(() =>
      h(Field.Root, { 'data-testid': 'field', name: 'accent' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Accent'),
        h(
          ColorSwatchPicker.Root,
          { name: 'own', 'data-testid': 'root', defaultValue: '#00ff00' },
          () =>
            COLORS.map((value) =>
              h(ColorSwatchPicker.Item, { key: value, value, 'data-testid': value }),
            ),
        ),
        h('button', { 'data-testid': 'outside' }),
      ]),
    )
    await settle()
    const field = byId(container, 'field')
    expect(byId(container, 'root').getAttribute('aria-labelledby')).toContain(
      byId(container, 'label').id,
    )
    expect(hiddenInput(container)!.name).toBe('accent')
    expect(field.hasAttribute('data-filled')).toBe(true)
    const green = byId(container, '#00ff00')
    green.focus()
    await key(green, 'ArrowRight')
    expect(field.hasAttribute('data-dirty')).toBe(true)
    expect(field.hasAttribute('data-touched')).toBe(false)
    byId(container, 'outside').focus()
    await settle()
    expect(field.hasAttribute('data-touched')).toBe(true)
  })

  it('registers items that come and go, and an item whose color changes', async () => {
    const colors = ref(['#ff0000', '#00ff00'])
    const container = mount(() =>
      h(
        ColorSwatchPicker.Root,
        { 'aria-label': 'Dynamic', defaultValue: '#00ff00', 'data-testid': 'root' },
        () =>
          colors.value.map((value) =>
            h(ColorSwatchPicker.Item, { key: value, value, 'data-testid': value }),
          ),
      ),
    )
    await settle()
    colors.value = ['#ff0000', '#00ff00', '#0000ff']
    await settle()
    const green = byId(container, '#00ff00')
    green.focus()
    await key(green, 'ArrowRight')
    expect(byId(container, '#0000ff').getAttribute('aria-checked')).toBe('true')
    colors.value = ['#ff0000', '#0000ff']
    await settle()
    expect(byId(container, '#0000ff').getAttribute('tabindex')).toBe('0')
    await key(byId(container, '#0000ff'), 'ArrowRight')
    expect(byId(container, '#ff0000').getAttribute('aria-checked')).toBe('true')
  })

  describe('inside ColorPicker.Root', () => {
    it("checks the item equal to the picker's value and sets the picker's color on a press, with reason item-press", async () => {
      const changes: [string | null, string][] = []
      const commits: string[] = []
      const container = mount(() =>
        inPicker({
          defaultValue: '#FF0000',
          onValueChange: (value: string | null, details: { reason: string }) =>
            changes.push([value, details.reason]),
          onValueCommitted: (value: string | null) => commits.push(String(value)),
        }),
      )
      await settle()
      expect(checked(container)).toEqual(['#ff0000'])
      await press(byId(container, '#00ff00'))
      expect(changes.length).toBe(1)
      expect(changes[0]![1]).toBe('item-press')
      expect(commits.length).toBe(1)
      expect(checked(container)).toEqual(['#00ff00'])
    })

    it('renders no hidden input of its own and no field state on the group', async () => {
      const container = mount(() => inPicker({ defaultValue: '#ff0000' }))
      await settle()
      const root = byId(container, 'root')
      expect(root.nextElementSibling?.getAttribute('tabindex') ?? null).not.toBe('-1')
      expect(root.querySelectorAll('input').length).toBe(0)
    })
  })

  it('uses the author id on the group', async () => {
    const container = mount(() => picker({ id: 'mine' }))
    await settle()
    expect(byId(container, 'root').id).toBe('mine')
  })

  it('takes class, style, render and ref like any part, and exposes the group as $el', async () => {
    const element = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(
        ColorSwatchPicker.Root,
        {
          'aria-label': 'Parts',
          'data-testid': 'root',
          ref: element,
          defaultValue: '#ff0000',
          className: ({ disabled }: { disabled: boolean }) => (disabled ? 'off' : 'on'),
          style: { opacity: '0.5' },
        },
        () => [
          h(ColorSwatchPicker.Item, {
            value: '#ff0000',
            'data-testid': 'red',
            className: (state: { checked: boolean }) => (state.checked ? 'yes' : 'no'),
          }),
          h(ColorSwatchPicker.Item, {
            value: '#00ff00',
            'data-testid': 'green',
            render: (props: Record<string, unknown>, state: { checked: boolean }) =>
              h('i', { ...props, 'data-state': String(state.checked) }),
          }),
        ],
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.className).toBe('on')
    expect(root.style.opacity).toBe('0.5')
    expect(element.value?.$el).toBe(root)
    expect(byId(container, 'red').className).toBe('yes')
    const green = byId(container, 'green')
    expect(green.tagName).toBe('I')
    expect(green.getAttribute('role')).toBe('radio')
    expect(green.getAttribute('data-state')).toBe('false')
  })

  it('throws for an Item outside a Root', () => {
    const app = createApp({ render: () => h(ColorSwatchPicker.Item, { value: '#ff0000' }) })
    const container = document.createElement('div')
    const error = vi.fn()
    app.config.errorHandler = error
    app.config.warnHandler = () => {}
    app.mount(container)
    app.unmount()
    expect(String(error.mock.calls[0]?.[0])).toContain('ColorSwatchPickerRootContext is missing')
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('aria-checked="true"')
    expect(html).toContain('name="preset"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(checked(container)).toEqual(['#00ff00'])
    await press(byId(container, '#0000ff'))
    expect(checked(container)).toEqual(['#0000ff'])
    expect(hiddenInput(container)!.value).toBe('#0000ff')
  })
})
