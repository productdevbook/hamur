import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { OTPField } from '../src/otp-field'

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
    inputs: () => [...container.querySelectorAll<HTMLInputElement>('input:not([aria-hidden])')],
    rerender: (next: React.ReactElement) => act(async () => root.render(next)),
  }
}

const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
const type = (input: HTMLInputElement, value: string) =>
  act(async () => {
    setValue.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
  })
const key = (input: HTMLInputElement, k: string) =>
  act(async () => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
  })

function Code(props: OTPField.Root.Props & { inputProps?: OTPField.Input.Props }) {
  const { inputProps, ...rootProps } = props
  return (
    <OTPField.Root length={4} {...rootProps}>
      {Array.from({ length: 4 }, (_, index) => (
        <OTPField.Input key={index} {...inputProps} />
      ))}
    </OTPField.Root>
  )
}

describe('OTPField: the idioms of the OTPField before the primitive', () => {
  it('sets object and callback refs on the Root and each Input', async () => {
    const root = React.createRef<HTMLDivElement>()
    const inputs: (HTMLInputElement | null)[] = []
    await render(
      <OTPField.Root ref={root} length={2}>
        <OTPField.Input ref={(el: HTMLInputElement | null) => void inputs.push(el)} />
        <OTPField.Input ref={(el: HTMLInputElement | null) => void inputs.push(el)} />
      </OTPField.Root>,
    )
    expect(root.current?.getAttribute('role')).toBe('group')
    expect(inputs.filter(Boolean).map((el) => el!.tagName)).toEqual(['INPUT', 'INPUT'])
  })

  it('passes the state to `render`, `className` and `style` functions of each part', async () => {
    const { container, inputs } = await render(
      <Code
        defaultValue="12"
        data-testid="root"
        className={(state) => `filled-${state.filled} length-${state.length}`}
        style={(state) => ({ opacity: state.complete ? 1 : 0.5 })}
        inputProps={{
          className: (state) => `index-${state.index} value-${state.value || 'none'}`,
          render: (props, state) => <input {...props} data-slot-filled={String(state.filled)} />,
        }}
      />,
    )
    const root = container.querySelector<HTMLElement>('[data-testid="root"]')!
    expect(root.className).toBe('filled-true length-4')
    expect(root.style.opacity).toBe('0.5')
    expect(inputs().map((input) => input.className)).toEqual([
      'index-0 value-1',
      'index-1 value-2',
      'index-2 value-none',
      'index-3 value-none',
    ])
    expect(inputs().map((input) => input.getAttribute('data-slot-filled'))).toEqual([
      'true',
      'true',
      'false',
      'false',
    ])
  })

  it('takes typed characters uncontrolled, reporting each change and the complete value', async () => {
    const onValueChange = vi.fn()
    const onValueComplete = vi.fn()
    const { inputs } = await render(
      <Code onValueChange={onValueChange} onValueComplete={onValueComplete} />,
    )
    await type(inputs()[0], '1')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('1')
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(onValueComplete).not.toHaveBeenCalled()
    await type(inputs()[1], '234')
    expect(inputs().map((input) => input.value)).toEqual(['1', '2', '3', '4'])
    expect(onValueComplete).toHaveBeenCalledTimes(1)
    expect(onValueComplete.mock.calls[0][0]).toBe('1234')
  })

  it('keeps a controlled value until the parent passes the next one', async () => {
    const onValueChange = vi.fn()
    const { inputs, rerender } = await render(<Code value="1" onValueChange={onValueChange} />)
    await type(inputs()[1], '2')
    expect(onValueChange.mock.calls[0][0]).toBe('12')
    expect(inputs()[1].value).toBe('')
    await rerender(<Code value="12" onValueChange={onValueChange} />)
    expect(inputs()[1].value).toBe('2')
  })

  it('runs the author`s `onChange` before the commit, with the change event', async () => {
    const seen: string[] = []
    const { inputs } = await render(
      <Code
        onValueChange={(value) => seen.push(`value ${value}`)}
        inputProps={{ onChange: (event) => seen.push(`change ${event.target.value}`) }}
      />,
    )
    await type(inputs()[0], '7')
    expect(seen).toEqual(['change 7', 'value 7'])
  })

  it('skips the slot`s key handling after the author`s `preventBaseUIHandler()`', async () => {
    const onValueChange = vi.fn()
    const { inputs, rerender } = await render(
      <Code
        defaultValue="12"
        onValueChange={onValueChange}
        inputProps={{ onKeyDown: (event) => event.preventBaseUIHandler() }}
      />,
    )
    await key(inputs()[1], 'Backspace')
    expect(onValueChange).not.toHaveBeenCalled()
    await rerender(<Code defaultValue="12" onValueChange={onValueChange} />)
    await key(inputs()[1], 'Backspace')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('submits the whole value through the hidden input of a named field', async () => {
    const { container } = await render(<Code name="code" defaultValue="1234" />)
    const hidden = container.querySelector<HTMLInputElement>('input[name="code"]')!
    expect(hidden.value).toBe('1234')
    expect(hidden.getAttribute('aria-hidden')).toBe('true')
  })

  it('labels the first input by the Field label', async () => {
    const { container, inputs } = await render(
      <Field.Root>
        <Field.Label>Code</Field.Label>
        <Code />
      </Field.Root>,
    )
    const label = container.querySelector('label')!
    expect(inputs()[0].getAttribute('aria-labelledby')).toBe(label.id)
  })

  it('renders on the server, and hydrates with no warning', async () => {
    const element = <Code defaultValue="12" name="code" />
    const html = renderToString(element)
    expect(html).toContain('role="group"')
    expect(html).toContain('name="code"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const values = [...container.querySelectorAll('input:not([aria-hidden])')].map((input) =>
      input.getAttribute('value'),
    )
    expect(values).toEqual(['1', '2', '', ''])
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    error.mockRestore()
    warn.mockRestore()
    act(() => root!.unmount())
    container.remove()
  })
})
