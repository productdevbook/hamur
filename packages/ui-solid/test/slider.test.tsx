import { createSignal, flush } from 'solid-js'
import { vi } from 'vitest'
import { Portal } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Slider } from '../src/slider'

// Upstream's shadow root tests use `ReactDOM.createPortal`, which renders React nodes; Solid's
// `Portal` takes its place, with the same assertions on what the label focuses.
function createShadowContainer() {
  const host = document.createElement('div')
  const shadowRoot = host.attachShadow({ mode: 'open' })
  const container = document.createElement('div')
  shadowRoot.appendChild(container)
  document.body.appendChild(host)
  return { host, shadowRoot, container }
}

describe('Slider.Label in a shadow root', () => {
  it('focuses the thumb in its shadow root when the outer document has a matching ID', () => {
    const { host, shadowRoot, container } = createShadowContainer()
    const view = render(() => (
      <>
        <input aria-label="Unrelated control" />
        <Portal mount={container}>
          <Field.Root>
            <Slider.Root defaultValue={50}>
              <Slider.Label>Volume</Slider.Label>
              <Slider.Control>
                <Slider.Thumb />
              </Slider.Control>
            </Slider.Root>
          </Field.Root>
        </Portal>
      </>
    ))
    flush()
    try {
      const thumb = container.querySelector('input[type="range"]') as HTMLInputElement
      const unrelated = view.container.querySelector('input') as HTMLInputElement
      expect(thumb.id).not.toBe('')
      unrelated.id = thumb.id

      const label = container.querySelector('[id$="-label"]') as HTMLElement
      label.click()
      flush()

      expect(shadowRoot.activeElement).toBe(thumb)
      expect(document.activeElement).not.toBe(unrelated)
    } finally {
      view.unmount()
      host.remove()
    }
  })

  it('focuses a thumb in the light DOM from a label in a shadow root', () => {
    const { host, container } = createShadowContainer()
    const view = render(() => (
      <Field.Root>
        <Slider.Root defaultValue={50}>
          <Portal mount={container}>
            <Slider.Label>Volume</Slider.Label>
          </Portal>
          <Slider.Control>
            <input aria-label="Unrelated range" type="range" />
            <Slider.Thumb />
          </Slider.Control>
        </Slider.Root>
      </Field.Root>
    ))
    flush()
    try {
      const label = container.querySelector('[id$="-label"]') as HTMLElement
      label.click()
      flush()

      const thumb = view.container.querySelector(
        '[data-index] input[type="range"]',
      ) as HTMLInputElement
      expect(document.activeElement).toBe(thumb)
    } finally {
      view.unmount()
      host.remove()
    }
  })
})

const byTestId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const rangeInputs = (container: Element) =>
  Array.from(container.querySelectorAll('input[type="range"]')) as HTMLInputElement[]
const key = (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  flush()
}

function Range(props: Slider.Root.Props & { thumbs?: Slider.Thumb.Props[] }) {
  return (
    <Slider.Root data-testid="root" {...props}>
      <Slider.Label data-testid="label">Volume</Slider.Label>
      <Slider.Value data-testid="value" />
      <Slider.Control data-testid="control">
        <Slider.Track data-testid="track">
          <Slider.Indicator data-testid="indicator" />
          {(props.thumbs ?? [{}]).map((thumb, index) => (
            <Slider.Thumb data-testid={`thumb-${index}`} {...thumb} />
          ))}
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}

describe('Slider: the idioms of the Slider before the primitive', () => {
  it('steps on a key, reporting the value, the reason, the thumb and the event, and commits', () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const { container } = render(() => (
      <Range defaultValue={10} onValueChange={onValueChange} onValueCommitted={onValueCommitted} />
    ))
    flush()
    const [input] = rangeInputs(container)
    key(input, 'ArrowRight')
    expect(onValueChange.mock.calls[0][0]).toBe(11)
    const details = onValueChange.mock.calls[0][1] as Slider.Root.ChangeEventDetails
    expect(details.reason).toBe('keyboard')
    expect(details.activeThumbIndex).toBe(0)
    expect(details.event.type).toBe('keydown')
    expect(onValueCommitted.mock.calls[0][0]).toBe(11)
    expect(onValueCommitted.mock.calls[0][1].reason).toBe('keyboard')
    expect(input.value).toBe('11')
    expect(input.getAttribute('aria-valuenow')).toBe('11')
    expect(byTestId(container, 'value').textContent).toBe(new Intl.NumberFormat().format(11))
  })

  it('follows a controlled `value`, and a cancel keeps an uncontrolled one', () => {
    const [value, setValue] = createSignal(30)
    const onValueChange = vi.fn()
    const { container } = render(() => <Range value={value()} onValueChange={onValueChange} />)
    flush()
    const [input] = rangeInputs(container)
    key(input, 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('30')
    setValue(45)
    flush()
    expect(input.value).toBe('45')
    const canceling = render(() => (
      <Range defaultValue={5} onValueChange={(_, details) => details.cancel()} />
    ))
    flush()
    key(rangeInputs(canceling.container)[0], 'ArrowRight')
    expect(rangeInputs(canceling.container)[0].value).toBe('5')
  })

  it('orders range thumbs, labels and formats each input, and lists them in the output', () => {
    const { container } = render(() => (
      <Range
        defaultValue={[60, 20]}
        format={{ style: 'percent' }}
        locale="en-US"
        max={1}
        step={0.01}
        thumbs={[
          { getAriaLabel: (index) => `Thumb ${index}` },
          {
            'aria-label': 'End',
            getAriaValueText: (text, value, index) => `${text}|${value}|${index}`,
          },
        ]}
      />
    ))
    flush()
    const [start, end] = rangeInputs(container)
    expect(start.value).toBe('1')
    expect(start.getAttribute('aria-label')).toBe('Thumb 0')
    expect(start.getAttribute('aria-valuetext')).toBe('100% start range')
    expect(end.getAttribute('aria-label')).toBe('End')
    expect(end.getAttribute('aria-valuetext')).toBe('100%|1|1')
    expect(byTestId(container, 'value').getAttribute('for')).toBe(`${start.id} ${end.id}`)
    expect(byTestId(container, 'value').textContent).toBe('100% – 100%')
  })

  it('names the thumbs by the Slider.Label, which keeps its own id and focuses the input', () => {
    const { container } = render(() => <Range defaultValue={3} />)
    flush()
    const label = byTestId(container, 'label')
    const [input] = rangeInputs(container)
    expect(byTestId(container, 'root').getAttribute('aria-labelledby')).toBe(label.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(label.id).toBe(`${byTestId(container, 'root').id}-label`)
    label.click()
    flush()
    expect(document.activeElement).toBe(input)
    const authored = render(() => (
      <Slider.Root id="volume">
        <Slider.Label {...({ id: 'ignored' } as object)}>Volume</Slider.Label>
      </Slider.Root>
    ))
    flush()
    expect(authored.container.querySelector('#volume-label')).not.toBe(null)
  })

  it('forwards the thumb`s focus, blur and key handlers and tab index to its input', () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const onKeyDown = vi.fn()
    const { container } = render(() => (
      <Range defaultValue={1} thumbs={[{ onFocus, onBlur, onKeyDown, tabIndex: -1 }]} />
    ))
    flush()
    const [input] = rangeInputs(container)
    expect(input.tabIndex).toBe(-1)
    input.focus()
    flush()
    expect(onFocus).toHaveBeenCalledTimes(1)
    key(input, 'ArrowUp')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    input.blur()
    flush()
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('passes the state to `render`, `class` and `style` functions, and refs to each part', () => {
    let rootEl: HTMLElement | undefined
    let inputEl: HTMLInputElement | undefined
    const thumbRef = vi.fn()
    const { container } = render(() => (
      <Slider.Root
        ref={(element) => (rootEl = element)}
        defaultValue={[2, 4]}
        disabled
        className={(state) => `values-${state.values.join('-')}`}
        style={(state) => ({ opacity: state.disabled ? 0.5 : 1 })}
      >
        <Slider.Control>
          <Slider.Thumb
            index={0}
            ref={thumbRef}
            inputRef={(element) => (inputEl = element!)}
            render={(props, state) => (
              <span {...props} data-orientation-state={state.orientation} />
            )}
          />
          <Slider.Thumb index={1} className={(state) => (state.disabled ? 'off' : 'on')} />
        </Slider.Control>
      </Slider.Root>
    ))
    flush()
    expect(rootEl!.className).toBe('values-2-4')
    expect(rootEl!.style.opacity).toBe('0.5')
    expect(thumbRef.mock.calls[0][0].tagName).toBe('SPAN')
    expect(thumbRef.mock.calls[0][0].getAttribute('data-orientation-state')).toBe('horizontal')
    expect(inputEl).toBe(rangeInputs(container)[0])
    expect(container.querySelector('.off')).not.toBe(null)
    expect(rangeInputs(container).every((input) => input.disabled)).toBe(true)
  })

  it('takes the Field`s name, label and disabled state, and marks it dirty and touched', () => {
    const [disabled, setDisabled] = createSignal(false)
    const { container } = render(() => (
      <Field.Root name="volume" disabled={disabled()}>
        <Field.Label data-testid="field-label">Volume</Field.Label>
        <Slider.Root data-testid="root" defaultValue={[4, 8]}>
          <Slider.Thumb index={0} />
          <Slider.Thumb index={1} />
        </Slider.Root>
      </Field.Root>
    ))
    flush()
    const [start] = rangeInputs(container)
    const root = byTestId(container, 'root')
    expect(start.name).toBe('volume')
    expect(root.getAttribute('aria-labelledby')).toBe(byTestId(container, 'field-label').id)
    start.focus()
    flush()
    expect(root.hasAttribute('data-focused')).toBe(true)
    key(start, 'ArrowRight')
    expect(root.hasAttribute('data-dirty')).toBe(true)
    start.blur()
    flush()
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(root.hasAttribute('data-focused')).toBe(false)
    setDisabled(true)
    flush()
    expect(root.hasAttribute('data-disabled')).toBe(true)
  })
})

describe('Slider.Root CSS variables', () => {
  it('carries the range beside an author style and follows a controlled value', () => {
    const [value, setValue] = createSignal([20, 60])
    const { container } = render(() => (
      <Slider.Root data-testid="root" value={value()} style={{ color: 'red' }} />
    ))
    flush()
    const root = byTestId(container, 'root') as HTMLElement
    const range = () => [
      root.style.getPropertyValue('--slider-range-start'),
      root.style.getPropertyValue('--slider-range-end'),
      root.style.color,
    ]
    expect(range()).toEqual(['20%', '60%', 'red'])
    setValue([30, 90])
    flush()
    expect(range()).toEqual(['30%', '90%', 'red'])
  })
})
