import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NumberField } from '../src/number-field'
import { Field } from '../src/field'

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

const input = (container: Element) =>
  container.querySelector('input[type="text"]') as HTMLInputElement
const hidden = (container: Element) =>
  container.querySelector('input[type="number"]') as HTMLInputElement
const button = (container: Element, label: string) =>
  container.querySelector(`[aria-label="${label}"]`) as HTMLElement
const keyDown = (element: Element, key: string) =>
  act(async () => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
const type = (element: HTMLInputElement, text: string) =>
  act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(element, text)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })

function Amount(props: NumberField.Root.Props) {
  return (
    <NumberField.Root {...props}>
      <NumberField.Group>
        <NumberField.Decrement />
        <NumberField.Input />
        <NumberField.Increment />
      </NumberField.Group>
    </NumberField.Root>
  )
}

describe('NumberField: the idioms of the NumberField before the primitive', () => {
  it('is controlled by value and onValueChange, with the reason, the event and the direction', async () => {
    const calls: [number | null, string, string | undefined, number | undefined][] = []
    function Controlled() {
      const [value, setValue] = React.useState<number | null>(1)
      return (
        <Amount
          value={value}
          onValueChange={(next, details) => {
            calls.push([next, details.reason, details.event?.type, details.direction])
            setValue(next)
          }}
        />
      )
    }
    const { container } = await render(<Controlled />)
    expect(input(container).value).toBe('1')
    await act(async () => button(container, 'Increase').click())
    expect(input(container).value).toBe('2')
    await keyDown(input(container), 'ArrowDown')
    expect(input(container).value).toBe('1')
    expect(calls).toEqual([
      [2, 'increment-press', 'click', 1],
      [1, 'keyboard', 'keydown', -1],
    ])
  })

  it('stays at a controlled value that onValueChange does not update, and a cancel keeps it', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(<Amount value={3} onValueChange={onValueChange} />)
    await keyDown(input(container), 'ArrowUp')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(input(container).value).toBe('3')
    const canceled = await render(
      <Amount defaultValue={3} onValueChange={(_, details) => details.cancel()} />,
    )
    await keyDown(input(canceled.container), 'ArrowUp')
    expect(input(canceled.container).value).toBe('3')
  })

  it('starts at defaultValue, keeps typed text until blur and commits it on blur', async () => {
    const onValueCommitted = vi.fn()
    const { container } = await render(
      <Amount defaultValue={5} locale="en-US" onValueCommitted={onValueCommitted} />,
    )
    expect(input(container).value).toBe('5')
    await act(async () => input(container).focus())
    await type(input(container), '1234')
    expect(input(container).value).toBe('1234')
    expect(onValueCommitted).not.toHaveBeenCalled()
    await act(async () => input(container).blur())
    expect(input(container).value).toBe('1,234')
    expect(onValueCommitted.mock.calls[0][0]).toBe(1234)
    expect(onValueCommitted.mock.calls[0][1].reason).toBe('input-blur')
  })

  it('forwards the refs of every part and the hidden input', async () => {
    const root = React.createRef<HTMLDivElement>()
    const field = React.createRef<HTMLInputElement>()
    const inputRef = React.createRef<HTMLInputElement>()
    const increment = React.createRef<HTMLButtonElement>()
    const group = React.createRef<HTMLDivElement>()
    const area = React.createRef<HTMLSpanElement>()
    await render(
      <NumberField.Root ref={root} inputRef={inputRef} name="n">
        <NumberField.Group ref={group}>
          <NumberField.Input ref={field} />
          <NumberField.Increment ref={increment} />
        </NumberField.Group>
        <NumberField.ScrubArea ref={area} />
      </NumberField.Root>,
    )
    expect(root.current?.tagName).toBe('DIV')
    expect(group.current?.getAttribute('role')).toBe('group')
    expect(field.current?.getAttribute('type')).toBe('text')
    expect(inputRef.current?.getAttribute('type')).toBe('number')
    expect(increment.current?.tagName).toBe('BUTTON')
    expect(area.current?.getAttribute('role')).toBe('presentation')
  })

  it('passes the state to className, style and render, and renders the render element', async () => {
    const { container } = await render(
      <NumberField.Root defaultValue={4} readOnly className={(state) => `v${state.value}`}>
        <NumberField.Input
          style={(state) => ({ opacity: state.readOnly ? 0.5 : 1 })}
          className={(state) => `text-${state.inputValue}`}
        />
        <NumberField.Increment render={<span />} nativeButton={false} />
        <NumberField.Decrement
          nativeButton={false}
          render={(props, state) => <i {...props} data-v={state.value} />}
        />
      </NumberField.Root>,
    )
    expect(container.firstElementChild!.className).toBe('v4')
    expect(input(container).className).toBe('text-4')
    expect(input(container).style.opacity).toBe('0.5')
    expect(button(container, 'Increase').tagName).toBe('SPAN')
    expect(button(container, 'Increase').getAttribute('role')).toBe('button')
    expect(button(container, 'Decrease').tagName).toBe('I')
    expect(button(container, 'Decrease').getAttribute('data-v')).toBe('4')
  })

  it("runs the user's handler first, and preventBaseUIHandler skips the field's", async () => {
    const order: string[] = []
    const { container } = await render(
      <NumberField.Root defaultValue={1} onValueChange={() => order.push('change')}>
        <NumberField.Input
          onKeyDown={(event) => {
            order.push('user')
            if (event.key === 'ArrowDown') event.preventBaseUIHandler()
          }}
        />
      </NumberField.Root>,
    )
    await keyDown(input(container), 'ArrowUp')
    await keyDown(input(container), 'ArrowDown')
    expect(order).toEqual(['user', 'change', 'user'])
    expect(input(container).value).toBe('2')
  })

  it('submits its number under the name, and the Field names and describes the input', async () => {
    const { container } = await render(
      <Field.Root name="price">
        <Field.Label>Price</Field.Label>
        <Amount defaultValue={12} />
        <Field.Description>In euros</Field.Description>
      </Field.Root>,
    )
    expect(hidden(container).name).toBe('price')
    expect(hidden(container).value).toBe('12')
    const label = container.querySelector('label')!
    expect(label.htmlFor).toBe(input(container).id)
    const description = container.querySelector('p')!
    expect(input(container).getAttribute('aria-describedby')).toBe(description.id)
    await act(async () => input(container).focus())
    expect(input(container).hasAttribute('data-focused')).toBe(true)
    await act(async () => input(container).blur())
    expect(input(container).hasAttribute('data-touched')).toBe(true)
  })

  it('hydrates its server HTML without a warning', async () => {
    const element = (
      <Field.Root name="price">
        <Field.Label>Price</Field.Label>
        <Amount defaultValue={12} />
      </Field.Root>
    )
    const html = renderToString(element)
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    cleanups.push(() => {
      act(() => root!.unmount())
      container.remove()
    })
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
    expect(input(container).value).toBe('12')
  })
})
