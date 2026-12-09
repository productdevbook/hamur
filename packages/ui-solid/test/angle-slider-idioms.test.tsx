import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { AngleSlider } from '../src/angle-slider'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const inputOf = (container: Element) => container.querySelector<HTMLInputElement>('input')!
const key = async (element: HTMLElement, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const type = async (input: HTMLInputElement, value: number) => {
  input.value = String(value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await settle()
}
const SIZE = { left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0 }
const pointerDown = async (element: HTMLElement, clientX: number, clientY: number) => {
  element.getBoundingClientRect = () => ({ ...SIZE, toJSON() {} }) as DOMRect
  element.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      button: 0,
      pointerId: 1,
      pointerType: 'mouse',
      clientX,
      clientY,
    }),
  )
  await settle()
  document.dispatchEvent(
    new PointerEvent('pointerup', {
      bubbles: true,
      pointerId: 1,
      pointerType: 'mouse',
      clientX,
      clientY,
    }),
  )
  await settle()
}

type Props = Record<string, unknown> | (() => Record<string, unknown>)
const resolve = (props: Props) =>
  typeof props === 'function' ? (props as () => Record<string, unknown>)() : props
function slider(rootProps: Props = {}, thumbProps: Props = {}) {
  return (
    <AngleSlider.Root data-testid="root" {...resolve(rootProps)}>
      <AngleSlider.Label data-testid="label">Rotation</AngleSlider.Label>
      <AngleSlider.Value data-testid="value" />
      <AngleSlider.Control data-testid="control">
        <AngleSlider.Indicator data-testid="indicator" />
        <AngleSlider.Marker data-testid="marker0" value={0} />
        <AngleSlider.Marker data-testid="marker90" value={90} />
        <AngleSlider.Thumb data-testid="thumb" {...resolve(thumbProps)} />
      </AngleSlider.Control>
    </AngleSlider.Root>
  )
}

describe('AngleSlider idioms', () => {
  it('renders the group, the label, the output, the control, the markers and the thumb with its input', async () => {
    const { container } = render(() => slider({ defaultValue: 90 }))
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.style.getPropertyValue('--angle-slider-angle')).toBe('90deg')
    const label = q(container, 'label')
    expect(label.id).toBe(`${root.id}-label`)
    expect(root.getAttribute('aria-labelledby')).toBe(label.id)
    const value = q(container, 'value')
    expect(value.tagName).toBe('OUTPUT')
    expect(value.textContent).toBe('90°')
    expect(value.getAttribute('aria-live')).toBe('off')
    const marker = q(container, 'marker90')
    expect(marker.getAttribute('aria-hidden')).toBe('true')
    expect(marker.hasAttribute('data-active')).toBe(true)
    expect(marker.hasAttribute('data-filled')).toBe(true)
    expect(q(container, 'marker0').hasAttribute('data-active')).toBe(false)
    expect(q(container, 'indicator').getAttribute('style')).toBeTruthy()
    const thumb = q(container, 'thumb')
    expect(thumb.tagName).toBe('DIV')
    const input = thumb.querySelector('input')!
    expect(input.type).toBe('range')
    expect(input.getAttribute('aria-valuenow')).toBe('90')
    expect(input.getAttribute('aria-valuetext')).toBe('90 degrees')
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(input.min).toBe('0')
    expect(input.max).toBe('359')
    expect(input.step).toBe('1')
    expect(input.value).toBe('90')
  })

  it('moves with a key and reports the change and the commit with their reasons', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const onKeyDown = vi.fn()
    const { container } = render(() =>
      slider({ defaultValue: 10, onValueChange, onValueCommitted }, { onKeyDown }),
    )
    await settle()
    const input = inputOf(container)
    input.focus()
    await key(input, 'ArrowRight')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.lastCall![0]).toBe(11)
    expect(onValueChange.mock.lastCall![1].reason).toBe('keyboard')
    expect(onValueCommitted.mock.lastCall![0]).toBe(11)
    expect(onValueCommitted.mock.lastCall![1].reason).toBe('keyboard')
    expect(q(container, 'value').textContent).toBe('11°')
    expect(input.value).toBe('11')
    await key(input, 'PageUp')
    expect(onValueChange.mock.lastCall![0]).toBe(26)
    await key(input, 'Home')
    expect(onValueChange.mock.lastCall![0]).toBe(0)
    await key(input, 'ArrowLeft')
    expect(onValueChange.mock.lastCall![0]).toBe(359)
  })

  it('reports an input event as input-change and puts back a change the parent did not keep', async () => {
    const onValueChange = vi.fn()
    const [value] = createSignal(40)
    const { container } = render(() => slider(() => ({ value: value(), onValueChange })))
    await settle()
    const input = inputOf(container)
    await type(input, 50)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.lastCall![0]).toBe(50)
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-change')
    expect(onValueChange.mock.lastCall![1].event).toBeInstanceOf(Event)
    expect(input.value).toBe('40')
    expect(q(container, 'value').textContent).toBe('40°')
  })

  it('keeps the value when the change is canceled, and follows a controlled signal', async () => {
    const [value, setValue] = createSignal(0)
    const { container } = render(() =>
      slider(() => ({
        value: value(),
        onValueChange: (next: number, details: { cancel(): void }) => {
          if (next === 1) details.cancel()
          else setValue(next)
        },
      })),
    )
    await settle()
    const input = inputOf(container)
    await key(input, 'ArrowRight')
    expect(q(container, 'value').textContent).toBe('0°')
    expect(input.value).toBe('0')
    setValue(180)
    await settle()
    expect(q(container, 'value').textContent).toBe('180°')
    expect(input.getAttribute('aria-valuenow')).toBe('180')
    expect(q(container, 'root').style.getPropertyValue('--angle-slider-angle')).toBe('180deg')
    expect(q(container, 'marker90').hasAttribute('data-filled')).toBe(true)
    expect(q(container, 'marker90').hasAttribute('data-active')).toBe(false)
  })

  it('normalises a value into one turn and snaps it to step', async () => {
    const { container } = render(() => slider({ value: -90, step: 15 }))
    await settle()
    expect(q(container, 'value').textContent).toBe('270°')
    const input = inputOf(container)
    expect(input.step).toBe('15')
    expect(input.max).toBe('345')
  })

  it('moves to the angle of a press on the control and reports track-press and drag', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => slider({ defaultValue: 0, onValueChange }))
    await settle()
    await pointerDown(q(container, 'control'), 100, 50)
    expect(onValueChange.mock.calls.length).toBeGreaterThan(0)
    expect(onValueChange.mock.calls[0][0]).toBe(90)
    expect(onValueChange.mock.calls[0][1].reason).toBe('track-press')
    expect(q(container, 'value').textContent).toBe('90°')
  })

  it('disables the input and marks every part, and blurs a focused input that becomes disabled', async () => {
    const [disabled, setDisabled] = createSignal(false)
    const { container } = render(() => slider(() => ({ disabled: disabled() })))
    await settle()
    const input = inputOf(container)
    input.focus()
    expect(document.activeElement).toBe(input)
    setDisabled(true)
    await settle()
    expect(input.disabled).toBe(true)
    expect(document.activeElement).not.toBe(input)
    for (const id of ['root', 'label', 'control', 'thumb', 'marker0', 'indicator']) {
      expect(q(container, id).hasAttribute('data-disabled')).toBe(true)
    }
  })

  it('formats the value with format and locale, and takes aria-valuetext or getAriaValueText', async () => {
    const [format, setFormat] = createSignal<Intl.NumberFormatOptions>({
      style: 'unit',
      unit: 'degree',
      unitDisplay: 'long',
    })
    const { container } = render(() =>
      slider(() => ({ defaultValue: 45, format: format(), locale: 'en-US' })),
    )
    await settle()
    expect(q(container, 'value').textContent).toBe('45 degrees')
    setFormat({ style: 'unit', unit: 'degree', unitDisplay: 'short' })
    await settle()
    expect(q(container, 'value').textContent).toBe('45 deg')
    const text = render(() => slider({ defaultValue: 45 }, { 'aria-valuetext': 'Northeast' }))
    await settle()
    expect(inputOf(text.container).getAttribute('aria-valuetext')).toBe('Northeast')
    text.unmount()
    const fn = render(() =>
      slider(
        { defaultValue: 45 },
        { getAriaValueText: (formatted: string, v: number) => `${formatted}/${v}` },
      ),
    )
    await settle()
    expect(inputOf(fn.container).getAttribute('aria-valuetext')).toBe('45°/45')
  })

  it('takes a function child of Value and Thumb, and the state in class, style and render', async () => {
    const { container } = render(() => (
      <AngleSlider.Root defaultValue={30} data-testid="root">
        <AngleSlider.Value data-testid="value">
          {(formatted: string, value: number) => `${formatted} (${value})`}
        </AngleSlider.Value>
        <AngleSlider.Control
          data-testid="control"
          className={(state) => (state.dragging ? 'dragging' : 'idle')}
          style={(state) => ({ 'z-index': String(state.value) })}
        >
          <AngleSlider.Thumb data-testid="thumb">
            {(state: { value: number }) => <i data-testid="child">{state.value}</i>}
          </AngleSlider.Thumb>
          <AngleSlider.Indicator
            data-testid="indicator"
            render={(props, state) => <aside {...props} data-value={String(state.value)} />}
          />
        </AngleSlider.Control>
      </AngleSlider.Root>
    ))
    await settle()
    expect(q(container, 'value').textContent).toBe('30° (30)')
    expect(q(container, 'control').className).toBe('idle')
    expect(q(container, 'control').style.zIndex).toBe('30')
    expect(q(container, 'child').textContent).toBe('30')
    expect(q(container, 'thumb').contains(q(container, 'child'))).toBe(true)
    expect(q(container, 'thumb').querySelector('input')).not.toBeNull()
    expect(q(container, 'indicator').tagName).toBe('ASIDE')
    expect(q(container, 'indicator').getAttribute('data-value')).toBe('30')
  })

  it('follows a marker value signal', async () => {
    const [place, setPlace] = createSignal(0)
    const { container } = render(() => (
      <AngleSlider.Root defaultValue={90}>
        <AngleSlider.Control>
          <AngleSlider.Marker data-testid="marker" value={place()} />
          <AngleSlider.Thumb />
        </AngleSlider.Control>
      </AngleSlider.Root>
    ))
    await settle()
    const marker = q(container, 'marker')
    expect(marker.hasAttribute('data-active')).toBe(false)
    expect(marker.style.getPropertyValue('--angle-slider-marker-angle')).toBe('0deg')
    setPlace(90)
    await settle()
    expect(marker.hasAttribute('data-active')).toBe(true)
    expect(marker.style.getPropertyValue('--angle-slider-marker-angle')).toBe('90deg')
  })

  it('names the input from aria-label, aria-labelledby and aria-describedby of the thumb', async () => {
    const named = render(() => (
      <AngleSlider.Root defaultValue={0}>
        <AngleSlider.Label>Rotation</AngleSlider.Label>
        <AngleSlider.Control>
          <AngleSlider.Thumb aria-label="Angle" aria-describedby="hint" />
        </AngleSlider.Control>
      </AngleSlider.Root>
    ))
    await settle()
    const input = inputOf(named.container)
    expect(input.getAttribute('aria-label')).toBe('Angle')
    expect(input.hasAttribute('aria-labelledby')).toBe(false)
    expect(input.getAttribute('aria-describedby')).toBe('hint')
    named.unmount()
    const by = render(() => (
      <AngleSlider.Root defaultValue={0} aria-labelledby="outside">
        <AngleSlider.Control>
          <AngleSlider.Thumb />
        </AngleSlider.Control>
      </AngleSlider.Root>
    ))
    await settle()
    expect(inputOf(by.container).getAttribute('aria-labelledby')).toBe('outside')
    expect(by.container.firstElementChild!.getAttribute('aria-labelledby')).toBe('outside')
  })

  it('gives inputRef the input, and calls the focus and blur handlers of the input', async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    let input: HTMLInputElement | undefined
    const { container } = render(() =>
      slider(
        {},
        { inputRef: (el: HTMLInputElement) => (input = el), onFocus, onBlur, tabIndex: 3 },
      ),
    )
    await settle()
    expect(input).toBe(inputOf(container))
    expect(input!.tabIndex).toBe(3)
    input!.focus()
    await settle()
    expect(onFocus).toHaveBeenCalledTimes(1)
    input!.blur()
    await settle()
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('does not call the focus and blur handlers while a key restores :focus-visible', async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const { container } = render(() => slider({ defaultValue: 5 }, { onFocus, onBlur }))
    await settle()
    const input = inputOf(container)
    input.focus()
    await settle()
    onFocus.mockClear()
    await key(input, 'ArrowRight')
    expect(onBlur).not.toHaveBeenCalled()
    expect(onFocus).not.toHaveBeenCalled()
  })

  it('submits through name and form, and with Field.Root its name wins', async () => {
    const named = render(() => (
      <Form>
        <AngleSlider.Root name="angle" defaultValue={75} form="other">
          <AngleSlider.Control>
            <AngleSlider.Thumb aria-label="Angle" />
          </AngleSlider.Control>
        </AngleSlider.Root>
      </Form>
    ))
    await settle()
    const input = inputOf(named.container)
    expect(input.name).toBe('angle')
    expect(input.getAttribute('form')).toBe('other')
    named.unmount()
    const field = render(() => (
      <Field.Root name="fromField">
        <AngleSlider.Root name="angle" defaultValue={75}>
          <AngleSlider.Control>
            <AngleSlider.Thumb aria-label="Angle" />
          </AngleSlider.Control>
        </AngleSlider.Root>
      </Field.Root>
    ))
    await settle()
    expect(inputOf(field.container).name).toBe('fromField')
  })

  it('is named by a Field.Label, takes the Field description, and exposes the Field state', async () => {
    const { container } = render(() => (
      <Field.Root>
        <Field.Label data-testid="fieldLabel">Turn</Field.Label>
        <AngleSlider.Root data-testid="root" defaultValue={0}>
          <AngleSlider.Control>
            <AngleSlider.Thumb />
          </AngleSlider.Control>
        </AngleSlider.Root>
        <Field.Description data-testid="description">A hint</Field.Description>
      </Field.Root>
    ))
    await settle()
    const input = inputOf(container)
    const fieldLabel = q(container, 'fieldLabel')
    expect(input.getAttribute('aria-labelledby')).toBe(fieldLabel.id)
    expect(input.getAttribute('aria-describedby')).toBe(q(container, 'description').id)
    expect(input.id).toBeTruthy()
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(false)
    input.focus()
    await settle()
    expect(q(container, 'root').hasAttribute('data-focused')).toBe(true)
    await key(input, 'ArrowRight')
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(true)
    input.blur()
    await settle()
    expect(q(container, 'root').hasAttribute('data-touched')).toBe(true)
    expect(q(container, 'root').hasAttribute('data-focused')).toBe(false)
  })

  it('focuses the input when its Label is pressed', async () => {
    const { container } = render(() => slider({ defaultValue: 0 }))
    await settle()
    q(container, 'label').click()
    await settle()
    expect(document.activeElement).toBe(inputOf(container))
  })

  it('ignores an id given to the Label, and takes the id of the Root', async () => {
    const { container } = render(() => (
      <AngleSlider.Root id="mine" defaultValue={0}>
        <AngleSlider.Label data-testid="label" {...{ id: 'ignored' }}>
          Rotation
        </AngleSlider.Label>
        <AngleSlider.Control>
          <AngleSlider.Thumb />
        </AngleSlider.Control>
      </AngleSlider.Root>
    ))
    await settle()
    expect(container.firstElementChild!.id).toBe('mine')
    expect(q(container, 'label').id).toBe('mine-label')
  })

  it('gives refs and passes attributes and handlers through on the parts', async () => {
    const onClick = vi.fn()
    let root: HTMLElement | undefined
    const { container } = render(() => (
      <AngleSlider.Root
        ref={(el) => (root = el)}
        data-testid="root"
        title="angle"
        onClick={onClick}
      >
        <AngleSlider.Control>
          <AngleSlider.Thumb />
        </AngleSlider.Control>
      </AngleSlider.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(root!.getAttribute('title')).toBe('angle')
    root!.click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('throws outside a Root, naming the missing context', () => {
    expect(() => render(() => <AngleSlider.Thumb />)).toThrow(/AngleSliderRootContext is missing/)
  })
})
