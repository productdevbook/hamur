import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ColorPicker } from '../src/color-picker'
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
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  element.dispatchEvent(
    new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const type = async (input: HTMLInputElement, text: string) => {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}

const editor = () => [
  h(ColorPicker.Area, { 'data-testid': 'area' }, () =>
    h(ColorPicker.AreaThumb, { 'data-testid': 'area-thumb' }),
  ),
  h(ColorPicker.ChannelSlider, { channel: 'hue', 'data-testid': 'hue' }, () =>
    h(ColorPicker.ChannelSliderThumb, { 'data-testid': 'hue-thumb' }),
  ),
  h(ColorPicker.ChannelSlider, { channel: 'alpha', 'data-testid': 'alpha' }, () =>
    h(ColorPicker.ChannelSliderThumb, { 'data-testid': 'alpha-thumb' }),
  ),
  h(ColorPicker.Wheel, { 'data-testid': 'wheel' }, () =>
    h(ColorPicker.WheelThumb, { 'data-testid': 'wheel-thumb' }),
  ),
  h(ColorPicker.Input, { 'data-testid': 'input' }),
  h(ColorPicker.ChannelInput, { channel: 'red', 'data-testid': 'red' }),
  h(ColorPicker.Swatch, { 'data-testid': 'swatch' }),
  h(ColorPicker.Value, { 'data-testid': 'value' }),
  h(ColorPicker.EyeDropper, { 'data-testid': 'eye' }),
]

const picker = (rootProps: Record<string, unknown> = {}) =>
  h(
    ColorPicker.Root,
    { 'aria-label': 'Background', 'data-testid': 'root', name: 'color', ...rootProps },
    editor,
  )

const popupPicker = (rootProps: Record<string, unknown> = {}) =>
  h(
    ColorPicker.Root,
    { 'aria-label': 'Background', 'data-testid': 'root', name: 'color', ...rootProps },
    () => [
      h(ColorPicker.Trigger, { 'data-testid': 'trigger' }, () => h(ColorPicker.Swatch)),
      h(ColorPicker.Portal, null, () =>
        h(ColorPicker.Positioner, null, () =>
          h(ColorPicker.Popup, { 'data-testid': 'popup' }, () => [
            h(ColorPicker.Area, null, () =>
              h(ColorPicker.AreaThumb, { 'data-testid': 'popup-thumb' }),
            ),
            h(ColorPicker.Input, { 'data-testid': 'popup-input' }),
            h(ColorPicker.Close, { 'data-testid': 'close' }, () => 'Done'),
          ]),
        ),
      ),
    ],
  )

const hiddenInput = (container: Element) =>
  byId(container, 'root').nextElementSibling as HTMLInputElement | null
const rangeInputs = (thumb: Element) => [...thumb.querySelectorAll('input')] as HTMLInputElement[]
const textOf = (container: Element, id: string) => byId(container, id).textContent

const render = () => h('div', [picker({ defaultValue: '#6699cc' })])

describe('ColorPicker: the idioms of the ColorPicker before the primitive', () => {
  it('renders a group div with the color variables, then the hidden input after it', async () => {
    const container = mount(() => picker({ defaultValue: '#6699cc' }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Background')
    expect(root.style.getPropertyValue('--color')).not.toBe('')
    expect(root.style.getPropertyValue('--color-opaque')).not.toBe('')
    expect(root.hasAttribute('data-empty')).toBe(false)
    const input = hiddenInput(container)!
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.tabIndex).toBe(-1)
    expect(input.name).toBe('color')
    expect(input.value).toBe('#6699cc')
  })

  it('is empty without a value and submits an empty string', async () => {
    const container = mount(() => picker())
    await settle()
    expect(byId(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect(hiddenInput(container)!.value).toBe('')
    expect(byId(container, 'swatch').hasAttribute('data-empty')).toBe(true)
    expect(textOf(container, 'value')).toBe('')
  })

  it('shows the color as text in the format, or in its own, and gives the default slot the value and the color', async () => {
    const seen: [unknown, unknown][] = []
    const container = mount(() => [
      picker({ defaultValue: '#6699cc', format: 'rgb' }),
      h(ColorPicker.Root, { 'aria-label': 'Other', defaultValue: '#6699cc' }, () => [
        h(ColorPicker.Value, { 'data-testid': 'hex', format: 'hex' }),
        h(ColorPicker.Value, { 'data-testid': 'slot' }, (value: unknown, color: unknown) => {
          seen.push([value, color])
          return `slot:${String(value)}`
        }),
      ]),
    ])
    await settle()
    expect(textOf(container, 'value')).toMatch(/^rgb\(/)
    expect(hiddenInput(container)!.value).toMatch(/^rgb\(/)
    expect(textOf(container, 'hex')).toBe('#6699cc')
    expect(textOf(container, 'slot')).toBe('slot:#6699cc')
    expect(seen[0][0]).toBe('#6699cc')
    expect(typeof seen[0][1]).toBe('object')
  })

  it('sets the color from the Input with valueChange, then update:value, then valueCommitted', async () => {
    const calls: string[] = []
    const changes: [string | null, string][] = []
    const updates: (string | null)[] = []
    const commits: [string | null, string][] = []
    const container = mount(() =>
      picker({
        defaultValue: '#6699cc',
        onValueChange: (value: string | null, details: { reason: string }) => {
          calls.push('change')
          changes.push([value, details.reason])
        },
        'onUpdate:value': (value: string | null) => {
          calls.push('update')
          updates.push(value)
        },
        onValueCommitted: (value: string | null, details: { reason: string }) => {
          calls.push('commit')
          commits.push([value, details.reason])
        },
      }),
    )
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    await type(input, '#ff0000')
    await key(input, 'Enter')
    expect(changes).toEqual([['#ff0000', 'keyboard']])
    expect(updates).toEqual(['#ff0000'])
    expect(commits).toEqual([['#ff0000', 'keyboard']])
    expect(calls).toEqual(['change', 'update', 'commit'])
    expect(hiddenInput(container)!.value).toBe('#ff0000')
    expect(textOf(container, 'value')).toBe('#ff0000')
    expect(input.value).toBe('#ff0000')
  })

  it('clears with empty text, restores text that does not parse on blur, and Escape restores edits', async () => {
    const changes: (string | null)[] = []
    const container = mount(() =>
      picker({
        defaultValue: '#6699cc',
        onValueChange: (value: string | null) => changes.push(value),
      }),
    )
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    await type(input, 'nope')
    input.blur()
    await settle()
    expect(input.value).toBe('#6699cc')
    expect(changes).toEqual([])
    input.focus()
    await type(input, '#00ff00')
    await key(input, 'Escape')
    expect(input.value).toBe('#6699cc')
    await type(input, '')
    await key(input, 'Enter')
    expect(changes).toEqual([null])
    expect(hiddenInput(container)!.value).toBe('')
    expect(byId(container, 'root').hasAttribute('data-empty')).toBe(true)
  })

  it('holds a controlled value, honors a canceled change and follows a new value', async () => {
    const value = ref<string | null>('#6699cc')
    const container = mount(() => [
      picker({ value: value.value, onValueChange: () => {} }),
      h(
        ColorPicker.Root,
        {
          'aria-label': 'Canceled',
          defaultValue: '#6699cc',
          onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
        },
        () => [
          h(ColorPicker.Input, { 'data-testid': 'canceled-input' }),
          h(ColorPicker.Value, { 'data-testid': 'canceled-value' }),
        ],
      ),
    ])
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    await type(input, '#ff0000')
    await key(input, 'Enter')
    expect(textOf(container, 'value')).toBe('#6699cc')
    const canceled = byId(container, 'canceled-input') as HTMLInputElement
    canceled.focus()
    await type(canceled, '#ff0000')
    await key(canceled, 'Enter')
    expect(textOf(container, 'canceled-value')).toBe('#6699cc')
    value.value = '#00ff00'
    await settle()
    expect(textOf(container, 'value')).toBe('#00ff00')
    expect(hiddenInput(container)!.value).toBe('#00ff00')
  })

  it('follows v-model:value', async () => {
    const model = ref<string | null>('#6699cc')
    const container = mount(() =>
      picker({
        value: model.value,
        'onUpdate:value': (next: string | null) => (model.value = next),
      }),
    )
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    await type(input, '#ff0000')
    await key(input, 'Enter')
    expect(model.value).toBe('#ff0000')
    expect(textOf(container, 'value')).toBe('#ff0000')
    model.value = '#0000ff'
    await settle()
    expect(textOf(container, 'value')).toBe('#0000ff')
  })

  it('gives the Area thumb two range inputs, one tab stop, and moves with the arrows', async () => {
    const changes: [string | null, string][] = []
    const commits: string[] = []
    const container = mount(() =>
      picker({
        defaultValue: '#ff0000',
        onValueChange: (value: string | null, details: { reason: string }) =>
          changes.push([value, details.reason]),
        onValueCommitted: (_: unknown, details: { reason: string }) => commits.push(details.reason),
      }),
    )
    await settle()
    const thumb = byId(container, 'area-thumb')
    const [x, y] = rangeInputs(thumb)
    expect(thumb.tagName).toBe('DIV')
    expect(rangeInputs(thumb).length).toBe(2)
    expect(x.type).toBe('range')
    expect(x.tabIndex).toBe(0)
    expect(y.tabIndex).toBe(-1)
    expect(x.getAttribute('aria-label')).toBeTruthy()
    expect(x.getAttribute('aria-valuetext')).toBeTruthy()
    expect(thumb.style.left).not.toBe('')
    x.focus()
    await settle()
    expect(thumb.hasAttribute('data-focused')).toBe(true)
    await key(x, 'ArrowLeft')
    expect(changes.length).toBe(1)
    expect(changes[0][1]).toBe('keyboard')
    expect(changes[0][0]).not.toBe('#ff0000')
    expect(commits).toEqual(['keyboard'])
    await key(x, 'ArrowDown')
    expect(document.activeElement).toBe(y)
    expect(changes.length).toBe(2)
  })

  it('gives each slider and the Wheel thumb one range input that changes its channel', async () => {
    const changes: [string | null, string | undefined][] = []
    const container = mount(() =>
      picker({
        defaultValue: '#ff0000',
        onValueChange: (value: string | null, details: { reason: string; channel?: string }) =>
          changes.push([value, details.channel]),
      }),
    )
    await settle()
    for (const id of ['hue-thumb', 'alpha-thumb', 'wheel-thumb']) {
      const inputs = rangeInputs(byId(container, id))
      expect(inputs.length).toBe(1)
      expect(inputs[0].type).toBe('range')
      expect(byId(container, id).tagName).toBe('DIV')
    }
    expect(byId(container, 'hue').style.getPropertyValue('--channel-gradient')).not.toBe('')
    expect(byId(container, 'wheel').style.getPropertyValue('--wheel-gradient')).not.toBe('')
    expect(byId(container, 'wheel-thumb').style.getPropertyValue('--wheel-angle')).not.toBe('')
    const [alpha] = rangeInputs(byId(container, 'alpha-thumb'))
    alpha.focus()
    await key(alpha, 'ArrowLeft')
    expect(changes.length).toBe(1)
    expect(changes[0][1]).toBe('alpha')
    expect(textOf(container, 'value')).not.toBe('#ff0000')
    const [hue] = rangeInputs(byId(container, 'hue-thumb'))
    hue.focus()
    await key(hue, 'ArrowRight')
    expect(changes.at(-1)![1]).toBe('hue')
  })

  it('changes a channel from the ChannelInput with the keyboard and its text on blur', async () => {
    const changes: [string | null, string][] = []
    const container = mount(() =>
      picker({
        defaultValue: '#ff0000',
        onValueChange: (value: string | null, details: { reason: string }) =>
          changes.push([value, details.reason]),
      }),
    )
    await settle()
    const red = byId(container, 'red') as HTMLInputElement
    expect(red.tagName).toBe('INPUT')
    expect(red.getAttribute('aria-label')).toBeTruthy()
    expect(red.value).toBe('255')
    red.focus()
    await key(red, 'ArrowDown')
    expect(changes.length).toBe(1)
    expect(changes[0][1]).toBe('keyboard')
    expect(red.value).toBe('254')
    await type(red, '100')
    red.blur()
    await settle()
    expect(changes.at(-1)![1]).toBe('input-blur')
    expect(red.value).toBe('100')
    expect(hiddenInput(container)!.value).toBe('#640000')
  })

  it('is disabled with the picker: the surfaces, the inputs, the hidden input and the buttons', async () => {
    const container = mount(() => picker({ defaultValue: '#ff0000', disabled: true }))
    await settle()
    expect(byId(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'area').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'hue').hasAttribute('data-disabled')).toBe(true)
    expect(byId(container, 'wheel').hasAttribute('data-disabled')).toBe(true)
    expect(rangeInputs(byId(container, 'area-thumb'))[0].disabled).toBe(true)
    expect((byId(container, 'input') as HTMLInputElement).disabled).toBe(true)
    expect((byId(container, 'red') as HTMLInputElement).disabled).toBe(true)
    expect(hiddenInput(container)!.disabled).toBe(true)
    expect(byId(container, 'eye').getAttribute('aria-disabled')).toBe('true')
  })

  it('is read-only with the picker: it keeps the inputs focusable and changes nothing', async () => {
    const changes: unknown[] = []
    const container = mount(() =>
      picker({
        defaultValue: '#ff0000',
        readOnly: true,
        required: true,
        onValueChange: (value: unknown) => changes.push(value),
      }),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.hasAttribute('data-required')).toBe(true)
    const input = byId(container, 'input') as HTMLInputElement
    expect(input.readOnly).toBe(true)
    expect(input.disabled).toBe(false)
    const [x] = rangeInputs(byId(container, 'area-thumb'))
    expect(x.disabled).toBe(false)
    expect(x.getAttribute('aria-readonly')).toBe('true')
    x.focus()
    await key(x, 'ArrowLeft')
    expect(changes).toEqual([])
    expect(hiddenInput(container)!.readOnly).toBe(true)
    expect(hiddenInput(container)!.required).toBe(true)
  })

  it('names the EyeDropper, keeps it focusable where the browser lacks the API, and names it by its text', async () => {
    const container = mount(() => [
      picker({ labels: { eyeDropper: 'Pick from screen' } }),
      h(ColorPicker.Root, { 'aria-label': 'Text' }, () =>
        h(ColorPicker.EyeDropper, { 'data-testid': 'text-eye' }, () => 'Pipette'),
      ),
    ])
    await settle()
    const eye = byId(container, 'eye')
    expect(eye.tagName).toBe('BUTTON')
    expect(eye.getAttribute('type')).toBe('button')
    expect(eye.getAttribute('aria-label')).toBe('Pick from screen')
    const supported = 'EyeDropper' in window
    expect(eye.hasAttribute('data-unsupported')).toBe(!supported)
    expect(eye.getAttribute('aria-disabled')).toBe(supported ? null : 'true')
    expect(eye.hasAttribute('disabled')).toBe(false)
    expect(byId(container, 'text-eye').hasAttribute('aria-label')).toBe(false)
  })

  it('opens the popup from the Trigger, names both, reports openChange and update:open, and closes with Close', async () => {
    const opens: [boolean, string][] = []
    const updates: boolean[] = []
    const container = mount(() =>
      popupPicker({
        defaultValue: '#6699cc',
        onOpenChange: (open: boolean, details: { reason: string }) =>
          opens.push([open, details.reason]),
        'onUpdate:open': (open: boolean) => updates.push(open),
      }),
    )
    await settle()
    const trigger = byId(container, 'trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('aria-label')).toMatch(/^Choose color/)
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.hasAttribute('data-empty')).toBe(false)
    expect(document.querySelector('[data-testid="popup"]')).toBeNull()
    await press(trigger)
    await wait(30)
    const popup = document.querySelector('[data-testid="popup"]') as HTMLElement
    expect(popup).toBeTruthy()
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('aria-label')).toBe('Background')
    expect(opens).toEqual([[true, 'trigger-press']])
    expect(updates).toEqual([true])
    await wait(30)
    expect(popup.contains(document.activeElement)).toBe(true)
    expect(document.activeElement!.getAttribute('type')).toBe('range')
    await press(document.querySelector('[data-testid="close"]')!)
    await wait(30)
    expect(opens.at(-1)).toEqual([false, 'close-press'])
    expect(updates).toEqual([true, false])
    expect(document.querySelector('[data-testid="popup"]')).toBeNull()
  })

  it('does not open while disabled, and cancels the open', async () => {
    const opens: boolean[] = []
    const container = mount(() =>
      popupPicker({
        defaultValue: '#6699cc',
        disabled: true,
        onOpenChange: (open: boolean) => opens.push(open),
      }),
    )
    await settle()
    const trigger = byId(container, 'trigger')
    expect(
      trigger.hasAttribute('disabled') || trigger.getAttribute('aria-disabled') === 'true',
    ).toBe(true)
    await press(trigger)
    await wait(30)
    expect(document.querySelector('[data-testid="popup"]')).toBeNull()
  })

  it('commits pending Input text before the popup closes', async () => {
    const changes: [string | null, string][] = []
    const container = mount(() =>
      popupPicker({
        defaultValue: '#6699cc',
        defaultOpen: true,
        onValueChange: (value: string | null, details: { reason: string }) =>
          changes.push([value, details.reason]),
      }),
    )
    await wait(50)
    const input = document.querySelector('[data-testid="popup-input"]') as HTMLInputElement
    expect(input).toBeTruthy()
    input.focus()
    await type(input, '#ff0000')
    await press(document.querySelector('[data-testid="close"]')!)
    await wait(30)
    expect(changes).toEqual([['#ff0000', 'input-blur']])
    expect(hiddenInput(container)!.value).toBe('#ff0000')
  })

  it('names the Trigger by its text or aria-label in place of "Choose color"', async () => {
    const container = mount(() =>
      h(ColorPicker.Root, { 'aria-label': 'Named', defaultValue: '#6699cc' }, () => [
        h(ColorPicker.Trigger, { 'data-testid': 'text' }, () => 'Pick'),
        h(ColorPicker.Trigger, { 'data-testid': 'label', 'aria-label': 'Mine' }),
        h(ColorPicker.Trigger, { 'data-testid': 'swatch' }, () => h(ColorPicker.Swatch)),
      ]),
    )
    await settle()
    expect(byId(container, 'text').hasAttribute('aria-label')).toBe(false)
    expect(byId(container, 'label').getAttribute('aria-label')).toBe('Mine')
    expect(byId(container, 'swatch').getAttribute('aria-label')).toMatch(/^Choose color/)
  })

  it('is named by the Field label, takes the Field name and touches and dirties its Field', async () => {
    const container = mount(() =>
      h(Field.Root, { 'data-testid': 'field', name: 'accent' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Accent'),
        h(ColorPicker.Root, { name: 'own', 'data-testid': 'root', defaultValue: '#6699cc' }, () => [
          h(ColorPicker.Input, { 'data-testid': 'input' }),
          h(ColorPicker.Area, null, () =>
            h(ColorPicker.AreaThumb, { 'data-testid': 'area-thumb' }),
          ),
        ]),
        h('button', { 'data-testid': 'outside' }),
      ]),
    )
    await settle()
    const field = byId(container, 'field')
    const root = byId(container, 'root')
    expect(root.getAttribute('aria-labelledby')).toBe(byId(container, 'label').id)
    expect(hiddenInput(container)!.name).toBe('accent')
    expect(field.hasAttribute('data-filled')).toBe(true)
    const [x] = rangeInputs(byId(container, 'area-thumb'))
    expect(x.getAttribute('aria-labelledby')).toContain(byId(container, 'label').id)
    x.focus()
    await settle()
    expect(field.hasAttribute('data-focused')).toBe(true)
    await key(x, 'ArrowLeft')
    expect(field.hasAttribute('data-dirty')).toBe(true)
    expect(field.hasAttribute('data-touched')).toBe(false)
    byId(container, 'outside').focus()
    await settle()
    expect(field.hasAttribute('data-touched')).toBe(true)
    expect(field.hasAttribute('data-focused')).toBe(false)
  })

  it('resets to its default value with the form', async () => {
    const changes: [string | null, string][] = []
    const container = mount(() =>
      h('form', { 'data-testid': 'form' }, [
        picker({
          defaultValue: '#6699cc',
          onValueChange: (value: string | null, details: { reason: string }) =>
            changes.push([value, details.reason]),
        }),
      ]),
    )
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    await type(input, '#ff0000')
    await key(input, 'Enter')
    expect(hiddenInput(container)!.value).toBe('#ff0000')
    ;(byId(container, 'form') as HTMLFormElement).reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await settle()
    expect(hiddenInput(container)!.value).toBe('#6699cc')
    expect(changes.at(-1)).toEqual(['#6699cc', 'none'])
  })

  it('takes class, style, render and ref like any part, and exposes the group as $el', async () => {
    const element = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(
        ColorPicker.Root,
        {
          'aria-label': 'Parts',
          'data-testid': 'root',
          ref: element,
          defaultValue: '#6699cc',
          className: ({ empty }: { empty: boolean }) => (empty ? 'empty' : 'filled'),
          style: { opacity: '0.5' },
          id: 'mine',
        },
        () => [
          h(ColorPicker.Value, {
            'data-testid': 'value',
            render: (props: Record<string, unknown>, state: { empty: boolean }) =>
              h('output', { ...props, 'data-state': String(state.empty) }),
          }),
          h(ColorPicker.Input, {
            'data-testid': 'input',
            className: (state: { invalid: boolean }) => (state.invalid ? 'bad' : 'good'),
          }),
        ],
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.className).toBe('filled')
    expect(root.style.opacity).toBe('0.5')
    expect(root.id).toBe('mine')
    expect(element.value?.$el).toBe(root)
    expect(byId(container, 'value').tagName).toBe('OUTPUT')
    expect(byId(container, 'value').getAttribute('data-state')).toBe('false')
    expect(byId(container, 'input').className).toBe('good')
  })

  it('throws for a part outside a Root', () => {
    const app = createApp({ render: () => h(ColorPicker.Value) })
    const container = document.createElement('div')
    const error = vi.fn()
    app.config.errorHandler = error
    app.config.warnHandler = () => {}
    app.mount(container)
    app.unmount()
    expect(String(error.mock.calls[0]?.[0])).toContain('ColorPickerRootContext is missing')
  })

  it('throws for a thumb outside its surface', () => {
    const app = createApp({
      render: () => h(ColorPicker.Root, { 'aria-label': 'x' }, () => h(ColorPicker.AreaThumb)),
    })
    const container = document.createElement('div')
    const error = vi.fn()
    app.config.errorHandler = error
    app.config.warnHandler = () => {}
    app.mount(container)
    app.unmount()
    expect(String(error.mock.calls[0]?.[0])).toContain('ColorPickerAreaContext is missing')
  })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="group"')
    expect(html).toContain('name="color"')
    expect(html).toContain('type="range"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(textOf(container, 'value')).toBe('#6699cc')
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    await type(input, '#ff0000')
    await key(input, 'Enter')
    expect(hiddenInput(container)!.value).toBe('#ff0000')
    expect(textOf(container, 'value')).toBe('#ff0000')
  })
})
