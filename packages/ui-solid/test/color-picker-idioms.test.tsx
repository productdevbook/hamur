import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { ColorPicker } from '../src/color-picker'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const BLUE = '#6699cc'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 0))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const ranges = (element: Element) =>
  Array.from(element.querySelectorAll<HTMLInputElement>('input[type="range"]'))
const hidden = (container: Element) => q(container, 'root').nextElementSibling as HTMLInputElement
const key = async (element: HTMLElement, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const SIZE = { left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0 }
const pointer = (type: string, x: number, y: number) =>
  new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    buttons: type === 'pointerup' ? 0 : 1,
    pointerId: 1,
    pointerType: 'mouse',
    clientX: x,
    clientY: y,
  })
const dragTo = async (element: HTMLElement, from: [number, number], to: [number, number]) => {
  element.getBoundingClientRect = () => ({ ...SIZE, toJSON() {} }) as DOMRect
  element.dispatchEvent(pointer('pointerdown', ...from))
  await settle()
  document.dispatchEvent(pointer('pointermove', ...to))
  await settle()
  document.dispatchEvent(pointer('pointerup', ...to))
  await settle()
}
const type = async (input: HTMLInputElement, text: string) => {
  input.focus()
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}

type Props = Record<string, unknown> | (() => Record<string, unknown>)
const resolve = (props: Props) =>
  typeof props === 'function' ? (props as () => Record<string, unknown>)() : props

function picker(rootProps: Props = {}) {
  return (
    <ColorPicker.Root
      aria-label="Background"
      locale="en-US"
      data-testid="root"
      {...resolve(rootProps)}
    >
      <ColorPicker.Area data-testid="area">
        <ColorPicker.AreaThumb data-testid="area-thumb" />
      </ColorPicker.Area>
      <ColorPicker.ChannelSlider channel="hue" data-testid="hue">
        <ColorPicker.ChannelSliderThumb data-testid="hue-thumb" />
      </ColorPicker.ChannelSlider>
      <ColorPicker.Wheel data-testid="wheel">
        <ColorPicker.WheelThumb data-testid="wheel-thumb" />
      </ColorPicker.Wheel>
      <ColorPicker.Input data-testid="input" />
      <ColorPicker.ChannelInput channel="red" data-testid="red" />
      <ColorPicker.Swatch data-testid="swatch" />
      <ColorPicker.Value data-testid="value" />
      <ColorPicker.EyeDropper data-testid="eye" />
    </ColorPicker.Root>
  )
}

describe('ColorPicker idioms', () => {
  it('renders the group, the area, the sliders, the wheel, the inputs, the swatch and the value', async () => {
    const { container } = render(() => picker({ defaultValue: BLUE }))
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Background')
    expect(root.getAttribute('style')).toBeTruthy()
    expect(root.hasAttribute('data-empty')).toBe(false)
    const area = q(container, 'area')
    const areaInputs = ranges(q(container, 'area-thumb'))
    expect(area.contains(q(container, 'area-thumb'))).toBe(true)
    expect(areaInputs.length).toBe(2)
    expect(areaInputs[0].tabIndex).toBe(0)
    expect(areaInputs[1].tabIndex).toBe(-1)
    const hue = ranges(q(container, 'hue-thumb'))
    expect(hue.length).toBe(1)
    expect(hue[0].getAttribute('aria-valuenow')).toBe('210')
    expect(ranges(q(container, 'wheel-thumb')).length).toBe(1)
    const input = q(container, 'input') as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.value).toBe(BLUE)
    const red = q(container, 'red') as HTMLInputElement
    expect(red.tagName).toBe('INPUT')
    expect(red.value).toBe('102')
    expect(q(container, 'swatch').getAttribute('style')).toContain('102')
    expect(q(container, 'value').tagName).toBe('SPAN')
    expect(q(container, 'value').textContent).toBe(BLUE)
    const eye = q(container, 'eye')
    expect(eye.tagName).toBe('BUTTON')
    expect(eye.getAttribute('type')).toBe('button')
    expect(hidden(container).value).toBe(BLUE)
    expect(hidden(container).tagName).toBe('INPUT')
  })

  it('moves the color with a key and reports the change and the commit with their reasons', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const { container } = render(() =>
      picker({ defaultValue: BLUE, onValueChange, onValueCommitted }),
    )
    await settle()
    const [x] = ranges(q(container, 'area-thumb'))
    x.focus()
    await key(x, 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.lastCall!
    expect(typeof value).toBe('string')
    expect(value).not.toBe(BLUE)
    expect(details.reason).toBe('keyboard')
    expect(details.event).toBeInstanceOf(Event)
    expect(details.channel).toBe('saturation')
    expect(details.color).toBeTruthy()
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.lastCall![0]).toBe(value)
    expect(onValueCommitted.mock.lastCall![1].reason).toBe('keyboard')
    expect(q(container, 'value').textContent).toBe(value)
    expect(hidden(container).value).toBe(value)
    const [hueInput] = ranges(q(container, 'hue-thumb'))
    hueInput.focus()
    await key(hueInput, 'ArrowRight')
    expect(onValueChange.mock.lastCall![1].channel).toBe('hue')
  })

  it('moves the color with a press and a drag on the area', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => picker({ defaultValue: BLUE, onValueChange }))
    await settle()
    await dragTo(q(container, 'area'), [10, 10], [80, 40])
    const reasons = onValueChange.mock.calls.map((call) => call[1].reason)
    expect(reasons[0]).toBe('track-press')
    expect(reasons).toContain('drag')
    expect(q(container, 'value').textContent).toBe(onValueChange.mock.lastCall![0])
  })

  it('follows a controlled signal, and keeps the color when the change is canceled', async () => {
    const [value, setValue] = createSignal<string | null>(BLUE)
    const { container } = render(() =>
      picker(() => ({
        value: value(),
        onValueChange: (next: string | null, details: { cancel(): void }) => {
          if (details && next && next.startsWith('#6')) details.cancel()
          else setValue(next)
        },
      })),
    )
    await settle()
    const [x] = ranges(q(container, 'area-thumb'))
    x.focus()
    await key(x, 'ArrowRight')
    expect(q(container, 'value').textContent).toBe(BLUE)
    setValue('#ff0000')
    await settle()
    expect(q(container, 'value').textContent).toBe('#ff0000')
    expect((q(container, 'input') as HTMLInputElement).value).toBe('#ff0000')
    expect(ranges(q(container, 'hue-thumb'))[0].getAttribute('aria-valuenow')).toBe('0')
    expect(hidden(container).value).toBe('#ff0000')
    setValue(null)
    await settle()
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect(hidden(container).value).toBe('')
  })

  it('commits a typed color on blur and marks a text that is not a color as invalid', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => picker({ defaultValue: BLUE, onValueChange }))
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    await type(input, '#ff0000')
    input.blur()
    await settle()
    expect(onValueChange.mock.lastCall![0]).toBe('#ff0000')
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-blur')
    expect(q(container, 'value').textContent).toBe('#ff0000')
    await type(input, 'nope')
    expect(input.hasAttribute('data-invalid')).toBe(true)
    input.blur()
    await settle()
    expect(input.hasAttribute('data-invalid')).toBe(false)
    expect(input.value).toBe('#ff0000')
  })

  it('commits a channel input and shows the channel of the color', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => picker({ defaultValue: BLUE, onValueChange }))
    await settle()
    const red = q(container, 'red') as HTMLInputElement
    await type(red, '255')
    red.blur()
    await settle()
    expect(onValueChange.mock.lastCall![0]).toBe('#ffcc99'.replace('ffcc99', 'ff99cc'))
    expect(onValueChange.mock.lastCall![1].channel).toBe('red')
    expect(red.value).toBe('255')
  })

  it('formats the value with format and takes a function child and Value format', async () => {
    const { container } = render(() => (
      <ColorPicker.Root
        locale="en-US"
        format="rgb"
        defaultValue={BLUE}
        aria-label="x"
        data-testid="root"
      >
        <ColorPicker.Value data-testid="rgb" />
        <ColorPicker.Value data-testid="hex" format="hex" />
        <ColorPicker.Value data-testid="fn">
          {(value: string | null, color: { space: string }) => `${value}|${color.space}`}
        </ColorPicker.Value>
      </ColorPicker.Root>
    ))
    await settle()
    expect(q(container, 'rgb').textContent).toBe('rgb(102 153 204)')
    expect(q(container, 'hex').textContent).toBe(BLUE)
    expect(q(container, 'fn').textContent).toBe('rgb(102 153 204)|hsv')
    expect(hidden(container).value).toBe('rgb(102 153 204)')
  })

  it('disables and sets read-only on every part, and cancels changes', async () => {
    const onValueChange = vi.fn()
    const [disabled, setDisabled] = createSignal(true)
    const { container } = render(() =>
      picker(() => ({ disabled: disabled(), defaultValue: BLUE, onValueChange })),
    )
    await settle()
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(ranges(q(container, 'hue-thumb'))[0].disabled).toBe(true)
    expect((q(container, 'input') as HTMLInputElement).disabled).toBe(true)
    expect(hidden(container).disabled).toBe(true)
    await dragTo(q(container, 'area'), [10, 10], [80, 40])
    expect(onValueChange).not.toHaveBeenCalled()
    setDisabled(false)
    await settle()
    expect(ranges(q(container, 'hue-thumb'))[0].disabled).toBe(false)
    expect(q(container, 'root').hasAttribute('data-disabled')).toBe(false)
  })

  it('does not change while readOnly, keeps the inputs focusable and submits the value', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      picker({ readOnly: true, defaultValue: BLUE, onValueChange, name: 'color' }),
    )
    await settle()
    expect(q(container, 'root').hasAttribute('data-readonly')).toBe(true)
    const [hue] = ranges(q(container, 'hue-thumb'))
    hue.focus()
    expect(document.activeElement).toBe(hue)
    await key(hue, 'ArrowRight')
    await dragTo(q(container, 'area'), [10, 10], [80, 40])
    expect(onValueChange).not.toHaveBeenCalled()
    expect(hidden(container).name).toBe('color')
    expect(hidden(container).value).toBe(BLUE)
  })

  it('puts back a range input change the picker did not keep', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      picker({ readOnly: true, defaultValue: BLUE, onValueChange }),
    )
    await settle()
    const [hue] = ranges(q(container, 'hue-thumb'))
    hue.value = '50'
    hue.dispatchEvent(new Event('input', { bubbles: true }))
    hue.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(hue.value).toBe('210')
    const [x] = ranges(q(container, 'area-thumb'))
    x.value = '10'
    x.dispatchEvent(new Event('input', { bubbles: true }))
    x.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(x.value).toBe('50')
    const wheel = ranges(q(container, 'wheel-thumb'))[0]
    wheel.value = '10'
    wheel.dispatchEvent(new Event('input', { bubbles: true }))
    wheel.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(wheel.value).toBe('210')
  })

  it('submits name, form and required through the hidden input, and gives inputRef', async () => {
    let input: HTMLInputElement | undefined
    const { container } = render(() =>
      picker({
        defaultValue: BLUE,
        name: 'color',
        form: 'other',
        required: true,
        inputRef: (el: HTMLInputElement) => (input = el),
      }),
    )
    await settle()
    const hiddenInput = hidden(container)
    expect(input).toBe(hiddenInput)
    expect(hiddenInput.name).toBe('color')
    expect(hiddenInput.getAttribute('form')).toBe('other')
    expect(hiddenInput.required).toBe(true)
    expect(q(container, 'root').hasAttribute('data-required')).toBe(true)
  })

  it('restores defaultValue on the form reset', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <Form>
        <ColorPicker.Root
          data-testid="root"
          aria-label="x"
          name="color"
          defaultValue={BLUE}
          onValueChange={onValueChange}
        >
          <ColorPicker.Input data-testid="input" />
          <ColorPicker.Value data-testid="value" />
        </ColorPicker.Root>
      </Form>
    ))
    await settle()
    const input = q(container, 'input') as HTMLInputElement
    await type(input, '#ff0000')
    input.blur()
    await settle()
    expect(q(container, 'value').textContent).toBe('#ff0000')
    container.querySelector('form')!.reset()
    await settle()
    expect(q(container, 'value').textContent).toBe(BLUE)
  })

  it('takes labels for the texts and getColorName for the names', async () => {
    const { container } = render(() =>
      picker({
        defaultValue: BLUE,
        labels: { areaRoleDescription: '2D slider' },
        getColorName: () => 'Steel',
      }),
    )
    await settle()
    expect(ranges(q(container, 'area-thumb'))[0].getAttribute('aria-roledescription')).toBe(
      '2D slider',
    )
    expect(q(container, 'swatch').getAttribute('aria-label')).toContain('Steel')
  })

  it('takes the state in class, style and render, and a function child of a thumb', async () => {
    const { container } = render(() => (
      <ColorPicker.Root aria-label="x" defaultValue={BLUE} data-testid="root">
        <ColorPicker.ChannelSlider
          channel="hue"
          data-testid="hue"
          className={(state) => (state.dragging ? 'dragging' : 'idle')}
          style={(state) => ({ 'z-index': state.dragging ? '2' : '1' })}
        >
          <ColorPicker.ChannelSliderThumb data-testid="thumb">
            {(state: { dragging: boolean }) => <i data-testid="child">{String(state.dragging)}</i>}
          </ColorPicker.ChannelSliderThumb>
        </ColorPicker.ChannelSlider>
        <ColorPicker.Swatch
          data-testid="swatch"
          render={(props) => <figure {...props} data-rendered="" />}
        />
      </ColorPicker.Root>
    ))
    await settle()
    expect(q(container, 'hue').className).toBe('idle')
    expect(q(container, 'hue').style.zIndex).toBe('1')
    expect(q(container, 'child').textContent).toBe('false')
    expect(q(container, 'thumb').contains(q(container, 'child'))).toBe(true)
    expect(ranges(q(container, 'thumb')).length).toBe(1)
    expect(q(container, 'swatch').tagName).toBe('FIGURE')
    expect(q(container, 'swatch').hasAttribute('data-rendered')).toBe(true)
  })

  it('gives aria-label, aria-labelledby and getAriaValueText to the thumb inputs', async () => {
    const { container } = render(() => (
      <ColorPicker.Root aria-labelledby="outside" defaultValue={BLUE}>
        <ColorPicker.Area>
          <ColorPicker.AreaThumb
            data-testid="thumb"
            getAriaValueText={(channel: string) => `<${channel}>`}
          />
        </ColorPicker.Area>
      </ColorPicker.Root>
    ))
    await settle()
    const [x] = ranges(q(container, 'thumb'))
    expect(x.getAttribute('aria-labelledby')).toContain('outside')
    expect(x.getAttribute('aria-valuetext')).toMatch(/^<.*>$/)
  })

  it('opens a popup from the Trigger and closes it with Escape and Close, with their reasons', async () => {
    const onOpenChange = vi.fn()
    const { container } = render(() => (
      <ColorPicker.Root aria-label="x" defaultValue={BLUE} onOpenChange={onOpenChange}>
        <ColorPicker.Trigger data-testid="trigger">
          <ColorPicker.Swatch />
        </ColorPicker.Trigger>
        <ColorPicker.Portal>
          <ColorPicker.Positioner>
            <ColorPicker.Popup data-testid="popup">
              <ColorPicker.Input data-testid="input" />
              <ColorPicker.Close data-testid="close">Done</ColorPicker.Close>
            </ColorPicker.Popup>
          </ColorPicker.Positioner>
        </ColorPicker.Portal>
      </ColorPicker.Root>
    ))
    await settle()
    const trigger = q(container, 'trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.querySelector('[data-testid="popup"]')).toBeNull()
    trigger.click()
    await settle()
    expect(onOpenChange.mock.lastCall![0]).toBe(true)
    expect(onOpenChange.mock.lastCall![1].reason).toBe('trigger-press')
    const popup = document.querySelector<HTMLElement>('[data-testid="popup"]')!
    expect(popup).not.toBeNull()
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('aria-label')).toBeTruthy()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    await key(popup, 'Escape')
    expect(onOpenChange.mock.lastCall![0]).toBe(false)
    expect(onOpenChange.mock.lastCall![1].reason).toBe('escape-key')
    await settle()
    expect(document.querySelector('[data-testid="popup"]')).toBeNull()
    trigger.click()
    await settle()
    document.querySelector<HTMLElement>('[data-testid="close"]')!.click()
    await settle()
    expect(onOpenChange.mock.lastCall![1].reason).toBe('close-press')
  })

  it('does not open while disabled, and commits a typed color when the popup closes', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    const [disabled, setDisabled] = createSignal(true)
    const { container } = render(() => (
      <ColorPicker.Root
        aria-label="x"
        defaultValue={BLUE}
        disabled={disabled()}
        onOpenChange={onOpenChange}
        onValueChange={onValueChange}
      >
        <ColorPicker.Trigger data-testid="trigger" />
        <ColorPicker.Portal>
          <ColorPicker.Positioner>
            <ColorPicker.Popup>
              <ColorPicker.Input data-testid="input" />
              <ColorPicker.Close data-testid="close" />
            </ColorPicker.Popup>
          </ColorPicker.Positioner>
        </ColorPicker.Portal>
      </ColorPicker.Root>
    ))
    await settle()
    q(container, 'trigger').click()
    await settle()
    expect(document.querySelector('[data-testid="input"]')).toBeNull()
    setDisabled(false)
    await settle()
    q(container, 'trigger').click()
    await settle()
    const input = document.querySelector<HTMLInputElement>('[data-testid="input"]')!
    await type(input, '#00ff00')
    document.querySelector<HTMLElement>('[data-testid="close"]')!.click()
    await settle()
    expect(onValueChange.mock.lastCall![0]).toBe('#00ff00')
  })

  it('is named by a Field.Label, takes the Field name and exposes the Field state', async () => {
    const { container } = render(() => (
      <Field.Root name="color">
        <Field.Label data-testid="fieldLabel">Color</Field.Label>
        <ColorPicker.Root data-testid="root" defaultValue={BLUE}>
          <ColorPicker.Input data-testid="input" />
        </ColorPicker.Root>
        <Field.Description data-testid="description">Pick</Field.Description>
      </Field.Root>
    ))
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('aria-labelledby')).toBe(q(container, 'fieldLabel').id)
    expect(hidden(container).name).toBe('color')
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(false)
    const input = q(container, 'input') as HTMLInputElement
    input.focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    await type(input, '#ff0000')
    input.blur()
    await settle()
    expect(root.hasAttribute('data-dirty')).toBe(true)
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(root.hasAttribute('data-focused')).toBe(false)
  })

  it('marks the Field focused and touched by focus in the popup, which is outside the Root', async () => {
    const { container } = render(() => (
      <Field.Root name="color">
        <ColorPicker.Root data-testid="root" aria-label="x" defaultValue={BLUE}>
          <ColorPicker.Trigger data-testid="trigger" />
          <ColorPicker.Portal>
            <ColorPicker.Positioner>
              <ColorPicker.Popup>
                <ColorPicker.Input data-testid="input" />
              </ColorPicker.Popup>
            </ColorPicker.Positioner>
          </ColorPicker.Portal>
        </ColorPicker.Root>
      </Field.Root>
    ))
    await settle()
    q(container, 'trigger').click()
    await settle()
    const input = document.querySelector<HTMLInputElement>('[data-testid="input"]')!
    input.focus()
    await settle()
    expect(q(container, 'root').hasAttribute('data-focused')).toBe(true)
    input.blur()
    await settle()
    expect(q(container, 'root').hasAttribute('data-touched')).toBe(true)
    expect(q(container, 'root').hasAttribute('data-focused')).toBe(false)
  })

  it('disables the eyedropper only where the window has no EyeDropper', async () => {
    const { container } = render(() => picker({ defaultValue: BLUE }))
    await settle()
    const eye = q(container, 'eye')
    const unavailable = eye.hasAttribute('disabled') || eye.getAttribute('aria-disabled') === 'true'
    expect(unavailable).toBe(!('EyeDropper' in window))
  })

  it('gives refs, attributes and handlers through on the parts', async () => {
    const onClick = vi.fn()
    let root: HTMLElement | undefined
    const { container } = render(() => (
      <ColorPicker.Root
        ref={(el: HTMLElement) => (root = el)}
        aria-label="x"
        data-testid="root"
        title="picker"
        onClick={onClick}
      />
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(root!.getAttribute('title')).toBe('picker')
    root!.click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('throws outside a Root, naming the missing context', () => {
    expect(() => render(() => <ColorPicker.Area />)).toThrow(/ColorPickerRootContext is missing/)
  })
})
