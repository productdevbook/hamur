import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { ColorPicker } from '../src/color-picker'
import { ColorSwatchPicker } from '../src/color-swatch-picker'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const itemsOf = (container: Element) =>
  Array.from(container.querySelectorAll<HTMLElement>('[role="radio"]'))
const rootOf = (container: Element) => container.querySelector<HTMLElement>('[role="radiogroup"]')!
const hiddenOf = (container: Element) =>
  container.querySelector<HTMLInputElement>('input[aria-hidden="true"]')
const press = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: HTMLElement, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  await settle()
}

const RED = '#ff0000'
const GREEN = '#00ff00'
const BLUE = '#0000ff'

type Props = Record<string, unknown> | (() => Record<string, unknown>)
const resolve = (props: Props) =>
  typeof props === 'function' ? (props as () => Record<string, unknown>)() : props
function picker(rootProps: Props = {}, itemProps: Props = {}) {
  return (
    <ColorSwatchPicker.Root aria-label="Colors" {...resolve(rootProps)}>
      <ColorSwatchPicker.Item value={RED} {...resolve(itemProps)} />
      <ColorSwatchPicker.Item value={GREEN} />
      <ColorSwatchPicker.Item value={BLUE} />
    </ColorSwatchPicker.Root>
  )
}

describe('ColorSwatchPicker idioms', () => {
  it('renders a radio group of radios named by their colors, with the color variable', async () => {
    const { container } = render(() => picker({ defaultValue: GREEN }))
    await settle()
    const root = rootOf(container)
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('aria-label')).toBe('Colors')
    const items = itemsOf(container)
    expect(items.map((item) => item.tagName)).toEqual(['SPAN', 'SPAN', 'SPAN'])
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ])
    expect(items.map((item) => item.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
    expect(items[1].hasAttribute('data-checked')).toBe(true)
    expect(items[0].hasAttribute('data-unchecked')).toBe(true)
    for (const item of items) {
      expect(item.getAttribute('aria-label')).toBeTruthy()
      expect(item.style.getPropertyValue('--color')).not.toBe('')
    }
    const hidden = hiddenOf(container)!
    expect(hidden.value).toBe(GREEN)
  })

  it('keeps the first item as the tab stop with no value', async () => {
    const { container } = render(() => picker())
    await settle()
    expect(itemsOf(container).map((item) => item.getAttribute('tabindex'))).toEqual([
      '0',
      '-1',
      '-1',
    ])
    expect(itemsOf(container).every((item) => item.getAttribute('aria-checked') === 'false')).toBe(
      true,
    )
  })

  it('checks a pressed item and reports the change with its reason, uncontrolled', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => picker({ onValueChange }))
    await settle()
    await press(itemsOf(container)[2])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.lastCall![0]).toBe(BLUE)
    expect(onValueChange.mock.lastCall![1].reason).toBe('item-press')
    expect(onValueChange.mock.lastCall![1].event).toBeInstanceOf(Event)
    expect(itemsOf(container)[2].getAttribute('aria-checked')).toBe('true')
    expect(hiddenOf(container)!.value).toBe(BLUE)
  })

  it('moves with the arrow keys, wraps with loopFocus and stops without it', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => picker({ defaultValue: BLUE, onValueChange }))
    await settle()
    const items = itemsOf(container)
    items[2].focus()
    await key(items[2], 'ArrowRight')
    expect(onValueChange.mock.lastCall![0]).toBe(RED)
    expect(onValueChange.mock.lastCall![1].reason).toBe('keyboard')
    expect(document.activeElement).toBe(items[0])
    const flat = render(() => picker({ defaultValue: BLUE, loopFocus: false }))
    await settle()
    const last = itemsOf(flat.container)[2]
    last.focus()
    await key(last, 'ArrowRight')
    expect(last.getAttribute('aria-checked')).toBe('true')
  })

  it('follows the arrow keys with the direction', async () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">{picker({ defaultValue: GREEN })}</DirectionProvider>
    ))
    await settle()
    const items = itemsOf(container)
    items[1].focus()
    await key(items[1], 'ArrowRight')
    expect(items[0].getAttribute('aria-checked')).toBe('true')
  })

  it('follows a controlled value signal and keeps it when the change is canceled', async () => {
    const [value, setValue] = createSignal<string | null>(RED)
    const { container } = render(() =>
      picker(() => ({
        value: value(),
        onValueChange: (next: string | null, details: { cancel(): void }) => {
          if (next === BLUE) details.cancel()
          else setValue(next)
        },
      })),
    )
    await settle()
    await press(itemsOf(container)[2])
    expect(itemsOf(container)[0].getAttribute('aria-checked')).toBe('true')
    expect(hiddenOf(container)!.value).toBe(RED)
    await press(itemsOf(container)[1])
    expect(itemsOf(container)[1].getAttribute('aria-checked')).toBe('true')
    setValue(null)
    await settle()
    expect(itemsOf(container).every((item) => item.getAttribute('aria-checked') === 'false')).toBe(
      true,
    )
    expect(hiddenOf(container)!.value).toBe('')
    setValue('rgb(0 0 255)')
    await settle()
    expect(itemsOf(container)[2].getAttribute('aria-checked')).toBe('true')
  })

  it('skips a disabled item with the arrow keys and ignores its press', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <ColorSwatchPicker.Root aria-label="Colors" defaultValue={RED} onValueChange={onValueChange}>
        <ColorSwatchPicker.Item value={RED} />
        <ColorSwatchPicker.Item value={GREEN} disabled data-testid="off" />
        <ColorSwatchPicker.Item value={BLUE} />
      </ColorSwatchPicker.Root>
    ))
    await settle()
    const items = itemsOf(container)
    expect(items[1].getAttribute('aria-disabled')).toBe('true')
    expect(items[1].hasAttribute('data-disabled')).toBe(true)
    await press(items[1])
    expect(onValueChange).not.toHaveBeenCalled()
    items[0].focus()
    await key(items[0], 'ArrowRight')
    expect(onValueChange.mock.lastCall![0]).toBe(BLUE)
  })

  it('disables every item and the hidden input with the Root', async () => {
    const onValueChange = vi.fn()
    const [disabled, setDisabled] = createSignal(true)
    const { container } = render(() => picker(() => ({ disabled: disabled(), onValueChange })))
    await settle()
    const root = rootOf(container)
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(itemsOf(container).every((item) => item.hasAttribute('data-disabled'))).toBe(true)
    expect(hiddenOf(container)!.disabled).toBe(true)
    await press(itemsOf(container)[0])
    expect(onValueChange).not.toHaveBeenCalled()
    setDisabled(false)
    await settle()
    expect(root.hasAttribute('data-disabled')).toBe(false)
    await press(itemsOf(container)[0])
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('keeps a read-only picker focusable but unchangeable, and marks a required one', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => picker({ readOnly: true, required: true, onValueChange }))
    await settle()
    const root = rootOf(container)
    expect(root.getAttribute('aria-readonly')).toBe('true')
    expect(root.getAttribute('aria-required')).toBe('true')
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.hasAttribute('data-required')).toBe(true)
    expect(hiddenOf(container)!.required).toBe(true)
    await press(itemsOf(container)[1])
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('renders a native button for nativeButton, and follows the prop', async () => {
    const [native, setNative] = createSignal(true)
    const { container } = render(() => picker({}, () => ({ nativeButton: native() })))
    await settle()
    const first = () => itemsOf(container)[0]
    expect(first().tagName).toBe('BUTTON')
    expect(first().getAttribute('type')).toBe('button')
    setNative(false)
    await settle()
    expect(first().tagName).toBe('SPAN')
  })

  it('names items with labels and getColorName, an author aria-label first', async () => {
    const named = render(() => (
      <ColorSwatchPicker.Root aria-label="Colors" getColorName={(color) => `c${color.alpha}`}>
        <ColorSwatchPicker.Item value={RED} />
        <ColorSwatchPicker.Item value={GREEN} aria-label="Go" />
        <ColorSwatchPicker.Item value={BLUE} aria-labelledby="note" />
      </ColorSwatchPicker.Root>
    ))
    await settle()
    const [a, b, c] = itemsOf(named.container)
    expect(a.getAttribute('aria-label')).toBe('c1')
    expect(b.getAttribute('aria-label')).toBe('Go')
    expect(c.hasAttribute('aria-label')).toBe(false)
    expect(c.getAttribute('aria-labelledby')).toBe('note')
  })

  it('takes class, style, children and render as functions of the state on Root and Item', async () => {
    const { container } = render(() => (
      <ColorSwatchPicker.Root
        aria-label="Colors"
        defaultValue={RED}
        data-testid="root"
        className={(state) => (state.disabled ? 'off' : 'on')}
      >
        <ColorSwatchPicker.Item
          value={RED}
          className={(state) => (state.checked ? 'checked' : 'unchecked')}
          style={(state) => ({ opacity: state.checked ? '1' : '0.5' })}
        >
          {(state: { checked: boolean }) => <b>{String(state.checked)}</b>}
        </ColorSwatchPicker.Item>
        <ColorSwatchPicker.Item
          value={GREEN}
          render={(props, state) => <li {...props} data-checked-state={String(state.checked)} />}
        />
      </ColorSwatchPicker.Root>
    ))
    await settle()
    expect(rootOf(container).className).toBe('on')
    const [a, b] = itemsOf(container)
    expect(a.className).toBe('checked')
    expect(a.style.opacity).toBe('1')
    expect(a.textContent).toBe('true')
    expect(b.tagName).toBe('LI')
    expect(b.getAttribute('data-checked-state')).toBe('false')
  })

  it('submits the value with name and form, and takes inputRef', async () => {
    let input: HTMLInputElement | undefined
    const { container } = render(() =>
      picker({
        name: 'color',
        form: 'f',
        defaultValue: BLUE,
        inputRef: (el: HTMLInputElement) => (input = el),
      }),
    )
    await settle()
    const hidden = hiddenOf(container)!
    expect(input).toBe(hidden)
    expect(hidden.name).toBe('color')
    expect(hidden.getAttribute('form')).toBe('f')
    expect(hidden.value).toBe(BLUE)
  })

  it('puts the Field state on the Root and the Field name on the input, named by the Field label', async () => {
    const { container } = render(() => (
      <Field.Root name="fromField">
        <Field.Label data-testid="label">Brand</Field.Label>
        <ColorSwatchPicker.Root defaultValue={RED} name="own" data-testid="root">
          <ColorSwatchPicker.Item value={RED} />
          <ColorSwatchPicker.Item value={GREEN} />
        </ColorSwatchPicker.Root>
        <Field.Description data-testid="description">Pick one</Field.Description>
      </Field.Root>
    ))
    await settle()
    const root = rootOf(container)
    const hidden = hiddenOf(container)!
    expect(hidden.name).toBe('fromField')
    expect(root.getAttribute('aria-labelledby')).toBe(
      container.querySelector('[data-testid="label"]')!.id,
    )
    expect(hidden.getAttribute('aria-describedby')).toBe(
      container.querySelector('[data-testid="description"]')!.id,
    )
    expect(root.hasAttribute('data-dirty')).toBe(false)
    await press(itemsOf(container)[1])
    expect(root.hasAttribute('data-dirty')).toBe(true)
    itemsOf(container)[1].focus()
    await settle()
    itemsOf(container)[1].blur()
    await settle()
    expect(root.hasAttribute('data-touched')).toBe(true)
  })

  it('is named by a Fieldset legend', async () => {
    const { container } = render(() => (
      <Fieldset.Root>
        <Fieldset.Legend data-testid="legend">Palette</Fieldset.Legend>
        {picker({ 'aria-label': undefined })}
      </Fieldset.Root>
    ))
    await settle()
    expect(rootOf(container).getAttribute('aria-labelledby')).toBe(
      container.querySelector('[data-testid="legend"]')!.id,
    )
  })

  it('returns an uncontrolled picker to its default value when its form resets, with reason none', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <Form>
        <ColorSwatchPicker.Root
          aria-label="Colors"
          name="c"
          defaultValue={RED}
          onValueChange={onValueChange}
        >
          <ColorSwatchPicker.Item value={RED} />
          <ColorSwatchPicker.Item value={GREEN} />
        </ColorSwatchPicker.Root>
      </Form>
    ))
    await settle()
    await press(itemsOf(container)[1])
    expect(hiddenOf(container)!.value).toBe(GREEN)
    onValueChange.mockClear()
    container.querySelector('form')!.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.lastCall![0]).toBe(RED)
    expect(onValueChange.mock.lastCall![1].reason).toBe('none')
    expect(itemsOf(container)[0].getAttribute('aria-checked')).toBe('true')
  })

  it('checks an autofilled color on the hidden input, and focuses the tab stop when it is focused', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => picker({ name: 'c', onValueChange }))
    await settle()
    const hidden = hiddenOf(container)!
    hidden.value = 'rgb(0 255 0)'
    hidden.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    expect(onValueChange.mock.lastCall![0]).toBe('rgb(0 255 0)')
    expect(onValueChange.mock.lastCall![1].reason).toBe('none')
    hidden.focus()
    await settle()
    expect(document.activeElement).toBe(itemsOf(container)[1])
  })

  it('reads and sets the color of a ColorPicker.Root and renders no hidden input', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <ColorPicker.Root aria-label="Background" defaultValue={RED}>
        <ColorSwatchPicker.Root aria-label="Presets" onValueChange={onValueChange}>
          <ColorSwatchPicker.Item value={RED} />
          <ColorSwatchPicker.Item value={GREEN} />
        </ColorSwatchPicker.Root>
      </ColorPicker.Root>
    ))
    await settle()
    expect(rootOf(container).getAttribute('aria-labelledby')).toBeNull()
    expect(container.querySelectorAll('[role="radio"]').length).toBe(2)
    expect(itemsOf(container)[0].getAttribute('aria-checked')).toBe('true')
    await press(itemsOf(container)[1])
    expect(itemsOf(container)[1].getAttribute('aria-checked')).toBe('true')
    expect(itemsOf(container)[0].getAttribute('aria-checked')).toBe('false')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('gives its element to ref, and passes id and attributes through', async () => {
    let root: HTMLElement | undefined
    const { container } = render(() =>
      picker({ ref: (el: HTMLElement) => (root = el), id: 'mine', title: 'palette' }),
    )
    await settle()
    expect(root).toBe(rootOf(container))
    expect(root!.id).toBe('mine')
    expect(root!.getAttribute('title')).toBe('palette')
  })

  it('throws for an Item outside a Root, naming the missing context', () => {
    expect(() => render(() => <ColorSwatchPicker.Item value={RED} />)).toThrow(
      /ColorSwatchPickerRootContext is missing/,
    )
  })
})
