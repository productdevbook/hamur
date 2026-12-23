import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Slider } from '../src/slider'
import { Field } from '../src/field'
import { DirectionProvider } from '../src/direction-provider'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return {
    container,
    rerender: (next: React.ReactElement) => act(async () => root.render(next)),
  }
}

const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const inputs = (container: Element) =>
  Array.from(container.querySelectorAll('input[type="range"]')) as HTMLInputElement[]
const press = (element: Element, key: string) =>
  act(async () => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })

function Range({ thumbs = [{}], ...props }: Slider.Root.Props & { thumbs?: Slider.Thumb.Props[] }) {
  return (
    <Slider.Root data-testid="root" {...props}>
      <Slider.Label data-testid="label">Volume</Slider.Label>
      <Slider.Value data-testid="value" />
      <Slider.Control data-testid="control">
        <Slider.Track data-testid="track">
          <Slider.Indicator data-testid="indicator" />
          {thumbs.map((thumb, index) => (
            <Slider.Thumb key={index} data-testid={`thumb-${index}`} {...thumb} />
          ))}
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}

describe('Slider: the idioms of the Slider before the primitive', () => {
  it('steps on a key, reporting the value, the reason, the thumb and the event, and commits', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const { container } = await render(
      <Range defaultValue={10} onValueChange={onValueChange} onValueCommitted={onValueCommitted} />,
    )
    const [input] = inputs(container)
    await press(input, 'ArrowRight')
    expect(onValueChange.mock.calls[0][0]).toBe(11)
    const details = onValueChange.mock.calls[0][1] as Slider.Root.ChangeEventDetails
    expect(details.reason).toBe('keyboard')
    expect(details.activeThumbIndex).toBe(0)
    expect(details.event.type).toBe('keydown')
    expect(onValueCommitted.mock.calls[0][0]).toBe(11)
    expect(onValueCommitted.mock.calls[0][1].reason).toBe('keyboard')
    expect(input.value).toBe('11')
    expect(input.getAttribute('aria-valuenow')).toBe('11')
    expect(byId(container, 'value').textContent).toBe(new Intl.NumberFormat().format(11))
  })

  it('follows a controlled `value`, and a cancel keeps an uncontrolled one', async () => {
    const onValueChange = vi.fn()
    const { container, rerender } = await render(<Range value={30} onValueChange={onValueChange} />)
    const [input] = inputs(container)
    await press(input, 'ArrowRight')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('30')
    await rerender(<Range value={45} onValueChange={onValueChange} />)
    expect(input.value).toBe('45')
    expect(input.getAttribute('aria-valuenow')).toBe('45')
    const canceling = await render(
      <Range defaultValue={5} onValueChange={(_, details) => details.cancel()} />,
    )
    await press(inputs(canceling.container)[0], 'ArrowRight')
    expect(inputs(canceling.container)[0].value).toBe('5')
  })

  it('orders range thumbs, labels and formats each input, and lists them in the output', async () => {
    const { container } = await render(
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
      />,
    )
    const [start, end] = inputs(container)
    expect(byId(container, 'thumb-0').getAttribute('data-index')).toBe('0')
    expect(byId(container, 'thumb-1').getAttribute('data-index')).toBe('1')
    expect(start.value).toBe('1')
    expect(start.getAttribute('aria-label')).toBe('Thumb 0')
    expect(start.getAttribute('aria-valuetext')).toBe('100% start range')
    expect(end.getAttribute('aria-label')).toBe('End')
    expect(end.getAttribute('aria-valuetext')).toBe('100%|1|1')
    expect(byId(container, 'value').getAttribute('for')).toBe(`${start.id} ${end.id}`)
    expect(byId(container, 'value').textContent).toBe('100% – 100%')
  })

  it('names the thumbs by the Slider.Label, which keeps its own id and focuses the input', async () => {
    const { container } = await render(<Range defaultValue={3} />)
    const label = byId(container, 'label')
    const [input] = inputs(container)
    expect(byId(container, 'root').getAttribute('aria-labelledby')).toBe(label.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(label.id).toBe(`${byId(container, 'root').id}-label`)
    await act(async () => label.click())
    expect(document.activeElement).toBe(input)
    const authored = await render(
      <Slider.Root id="volume">
        <Slider.Label {...({ id: 'ignored' } as object)}>Volume</Slider.Label>
      </Slider.Root>,
    )
    expect(authored.container.querySelector('#volume-label')).not.toBe(null)
  })

  it('forwards the thumb`s focus, blur and key handlers and tab index to its input', async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const onKeyDown = vi.fn()
    const { container } = await render(
      <Range defaultValue={1} thumbs={[{ onFocus, onBlur, onKeyDown, tabIndex: -1 }]} />,
    )
    const [input] = inputs(container)
    expect(input.tabIndex).toBe(-1)
    await act(async () => input.focus())
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(byId(container, 'thumb-0').style.zIndex).toBe('1')
    await press(input, 'ArrowUp')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    await act(async () => input.blur())
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('passes the state to `render`, `className` and `style` functions, and refs to each part', async () => {
    const states: Slider.Root.State[] = []
    const rootRef = React.createRef<HTMLDivElement>()
    const inputRef = React.createRef<HTMLInputElement>()
    const thumbRef = vi.fn()
    const { container } = await render(
      <Slider.Root
        ref={rootRef}
        defaultValue={[2, 4]}
        disabled
        className={(state) => {
          states.push(state)
          return `values-${state.values.join('-')}`
        }}
        style={(state) => ({ opacity: state.disabled ? 0.5 : 1 })}
      >
        <Slider.Control>
          <Slider.Thumb
            index={0}
            ref={thumbRef}
            inputRef={inputRef}
            render={(props, state) => (
              <span {...props} data-orientation-state={state.orientation} />
            )}
          />
          <Slider.Thumb index={1} className={(state) => (state.disabled ? 'off' : 'on')} />
        </Slider.Control>
      </Slider.Root>,
    )
    expect(rootRef.current!.className).toBe('values-2-4')
    expect(rootRef.current!.style.opacity).toBe('0.5')
    expect(states.at(-1)).toMatchObject({ disabled: true, orientation: 'horizontal', min: 0 })
    expect(thumbRef.mock.calls[0][0].tagName).toBe('SPAN')
    expect(thumbRef.mock.calls[0][0].getAttribute('data-orientation-state')).toBe('horizontal')
    expect(inputRef.current).toBe(inputs(container)[0])
    expect(container.querySelector('.off')).not.toBe(null)
    expect(inputs(container).every((input) => input.disabled)).toBe(true)
  })

  it('takes the Field`s name, label and disabled state, and marks it dirty and touched', async () => {
    const { container, rerender } = await render(
      <Field.Root name="volume">
        <Field.Label data-testid="field-label">Volume</Field.Label>
        <Slider.Root data-testid="root" defaultValue={[4, 8]}>
          <Slider.Thumb index={0} />
          <Slider.Thumb index={1} />
        </Slider.Root>
      </Field.Root>,
    )
    const [start] = inputs(container)
    expect(start.name).toBe('volume')
    expect(byId(container, 'root').getAttribute('aria-labelledby')).toBe(
      byId(container, 'field-label').id,
    )
    await act(async () => start.focus())
    expect(byId(container, 'root').hasAttribute('data-focused')).toBe(true)
    await press(start, 'ArrowRight')
    expect(byId(container, 'root').hasAttribute('data-dirty')).toBe(true)
    await act(async () => start.blur())
    expect(byId(container, 'root').hasAttribute('data-touched')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-focused')).toBe(false)
    await rerender(
      <Field.Root name="volume" disabled>
        <Slider.Root data-testid="root" defaultValue={[4, 8]}>
          <Slider.Thumb index={0} />
        </Slider.Root>
      </Field.Root>,
    )
    expect(byId(container, 'root').hasAttribute('data-disabled')).toBe(true)
  })

  it.each([
    { name: 'centered', thumbAlignment: 'center' as const, script: false },
    { name: 'edge-aligned', thumbAlignment: 'edge' as const, script: true },
  ])('renders a $name slider on the server and hydrates it without a warning', async (row) => {
    const element = (
      <DirectionProvider direction="rtl">
        <Range
          defaultValue={[20, 70]}
          thumbAlignment={row.thumbAlignment}
          thumbs={[{ index: 0 }, { index: 1 }]}
        />
      </DirectionProvider>
    )
    const html = renderToString(element)
    expect(html.includes('<script>')).toBe(row.script)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const served = inputs(container).map((input) => input.getAttribute('aria-labelledby'))
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const root = await act(async () => hydrateRoot(container, element))
    cleanups.push(() => {
      act(() => root.unmount())
      container.remove()
    })
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
    expect(byId(container, 'thumb-1').getAttribute('data-index')).toBe('1')
    expect(inputs(container)[1].getAttribute('aria-valuetext')).toBe('70 end range')
    expect(served).toEqual([byId(container, 'label').id, byId(container, 'label').id])
  })
})

describe('Slider.Root CSS variables', () => {
  const range = (element: HTMLElement) => [
    element.style.getPropertyValue('--slider-range-start'),
    element.style.getPropertyValue('--slider-range-end'),
    element.style.color,
  ]

  it('carries the range beside an author style, in the server markup and on a controlled value', async () => {
    const style = { color: 'red' }
    const served = document.createElement('div')
    served.innerHTML = renderToString(<Range value={[20, 60]} style={style} />)
    expect(range(served.firstElementChild as HTMLElement)).toEqual(['20%', '60%', 'red'])

    const { container, rerender } = await render(<Range value={[20, 60]} style={style} />)
    expect(range(byId(container, 'root'))).toEqual(['20%', '60%', 'red'])
    await rerender(<Range value={[30, 90]} style={style} />)
    expect(range(byId(container, 'root'))).toEqual(['30%', '90%', 'red'])
  })
})
