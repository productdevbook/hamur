import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Input } from '../src/input'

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
    input: container.querySelector('input') as HTMLInputElement,
    rerender: (next: React.ReactElement) => act(async () => root.render(next)),
  }
}

const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
/** What a keystroke does: the element's value changes, then `input` bubbles. */
const type = (input: HTMLInputElement, value: string) =>
  act(async () => {
    setValue.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
  })
const fire = (element: Element, event: Event) => act(async () => void element.dispatchEvent(event))

function Controlled({ accept }: { accept: boolean }) {
  const [value, setState] = React.useState('x')
  return <Input value={value} onValueChange={(next) => accept && setState(next)} />
}

describe('Input: the idioms of the Input before the primitive', () => {
  it('renders an input that keeps its own value while uncontrolled', async () => {
    const onValueChange = vi.fn()
    let renders = 0
    const { input } = await render(
      <Input
        defaultValue="a"
        onValueChange={onValueChange}
        render={(props) => {
          renders += 1
          return <input {...props} />
        }}
      />,
    )
    expect(input.value).toBe('a')
    expect(input.getAttribute('value')).toBe('a')
    const before = renders
    await type(input, 'ab')
    await type(input, 'abc')
    expect(input.value).toBe('abc')
    expect(renders).toBe(before)
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(onValueChange.mock.lastCall![0]).toBe('abc')
    expect(onValueChange.mock.lastCall![1]).toMatchObject({ reason: 'none' })
    expect(onValueChange.mock.lastCall![1].event.type).toBe('input')
  })

  it('follows a controlled value and keeps it when the change is not taken', async () => {
    const accepted = await render(<Controlled accept />)
    await type(accepted.input, 'xy')
    expect(accepted.input.value).toBe('xy')
    const rejected = await render(<Controlled accept={false} />)
    await type(rejected.input, 'xy')
    expect(rejected.input.value).toBe('x')
  })

  it('takes a number value and a changing defaultValue with no warning', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const numeric = await render(<Input value={5} onValueChange={() => {}} />)
      expect(numeric.input.value).toBe('5')
      const { input, rerender } = await render(<Input defaultValue="" />)
      await rerender(<Input defaultValue="next" />)
      expect(input.value).toBe('next')
      await type(input, 'typed')
      await rerender(<Input defaultValue="other" />)
      expect(input.value).toBe('typed')
      expect(error).not.toHaveBeenCalled()
    } finally {
      error.mockRestore()
    }
  })

  it('calls the native handlers first, and `preventBaseUIHandler()` skips onValueChange', async () => {
    const order: string[] = []
    const { input, rerender } = await render(
      <Input
        onChange={() => order.push('onChange')}
        onInput={() => order.push('onInput')}
        onValueChange={() => order.push('onValueChange')}
        onKeyDown={() => order.push('onKeyDown')}
        onFocus={() => order.push('onFocus')}
        onBlur={() => order.push('onBlur')}
      />,
    )
    await act(async () => input.focus())
    await fire(input, new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    await type(input, 'a')
    await act(async () => input.blur())
    expect(order).toEqual([
      'onFocus',
      'onKeyDown',
      'onInput',
      'onChange',
      'onValueChange',
      'onBlur',
    ])

    const onValueChange = vi.fn()
    await rerender(
      <Input
        onChange={(event: any) => event.preventBaseUIHandler()}
        onValueChange={onValueChange}
      />,
    )
    await type(input, 'ab')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('passes the native input props through', async () => {
    const { input } = await render(
      <Input
        type="email"
        placeholder="Email"
        required
        readOnly
        maxLength={4}
        autoComplete="email"
        form="other"
        aria-label="Email"
        data-testid="input"
        id="own"
        name="email"
      />,
    )
    expect(input.type).toBe('email')
    expect(input.placeholder).toBe('Email')
    expect(input.required).toBe(true)
    expect(input.readOnly).toBe(true)
    expect(input.maxLength).toBe(4)
    expect(input.getAttribute('autocomplete')).toBe('email')
    expect(input.getAttribute('form')).toBe('other')
    expect(input.getAttribute('aria-label')).toBe('Email')
    expect(input.getAttribute('data-testid')).toBe('input')
    expect(input.id).toBe('own')
    expect(input.name).toBe('email')
  })

  it('takes a ref as an object, a function and a callback with a cleanup', async () => {
    const object = React.createRef<HTMLElement>()
    const fn = vi.fn()
    const cleanup = vi.fn()
    const { input, rerender } = await render(<Input ref={object} />)
    expect(object.current).toBe(input)
    await rerender(<Input ref={fn} />)
    expect(fn).toHaveBeenLastCalledWith(input)
    await rerender(<Input ref={() => cleanup} />)
    await rerender(<Input />)
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('renders `render` as an element or a function, and className and style from the state', async () => {
    const { container } = await render(
      <Input
        disabled
        render={<textarea data-own="" />}
        className={(state) => (state.disabled ? 'off' : 'on')}
        style={(state) => ({ opacity: state.disabled ? 0.5 : 1 })}
      />,
    )
    const area = container.querySelector('textarea')!
    expect(area.hasAttribute('data-own')).toBe(true)
    expect(area.className).toBe('off')
    expect(area.style.opacity).toBe('0.5')
    expect(area.hasAttribute('data-disabled')).toBe(true)
    const state = vi.fn()
    await render(
      <Input
        render={(props, s) => {
          state(s)
          return <input {...props} />
        }}
      />,
    )
    expect(state.mock.lastCall![0]).toEqual({
      disabled: false,
      touched: false,
      dirty: false,
      valid: null,
      filled: false,
      focused: false,
    })
  })

  it('is labelled and described by its Field, beside the author ids', async () => {
    const { container, input } = await render(
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Input aria-describedby="own" />
        <Field.Description>Help</Field.Description>
      </Field.Root>,
    )
    const label = container.querySelector('label')!
    const description = container.querySelector('p')!
    expect(label.htmlFor).toBe(input.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(new Set(input.getAttribute('aria-describedby')!.split(' '))).toEqual(
      new Set(['own', description.id]),
    )
  })

  it("keeps the Field label's `aria-labelledby` beside an author `aria-label`", async () => {
    const { container, input } = await render(
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Input aria-label="Full name" />
      </Field.Root>,
    )
    expect(input.getAttribute('aria-label')).toBe('Full name')
    expect(input.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id)
  })

  it('writes the Field state as data attributes', async () => {
    const { container, input } = await render(
      <Field.Root validationMode="onBlur">
        <Input required />
        <Field.Error match="valueMissing">Required</Field.Error>
      </Field.Root>,
    )
    expect(input.hasAttribute('data-filled')).toBe(false)
    await act(async () => input.focus())
    expect(input.hasAttribute('data-focused')).toBe(true)
    await type(input, 'a')
    expect(input.hasAttribute('data-dirty')).toBe(true)
    expect(input.hasAttribute('data-filled')).toBe(true)
    await type(input, '')
    await act(async () => input.blur())
    expect(input.hasAttribute('data-touched')).toBe(true)
    expect(input.hasAttribute('data-focused')).toBe(false)
    expect(input.hasAttribute('data-invalid')).toBe(true)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(container.textContent).toContain('Required')
    await type(input, 'b')
    await act(async () => input.focus())
    await act(async () => input.blur())
    expect(input.hasAttribute('data-valid')).toBe(true)
  })

  it('takes its name and disabled state from its Field, and submits its value', async () => {
    const onFormSubmit = vi.fn()
    const { container, input, rerender } = await render(
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="city">
          <Input name="own" defaultValue="Rome" />
        </Field.Root>
        <button type="submit">Send</button>
      </Form>,
    )
    expect(input.name).toBe('city')
    await type(input, 'Oslo')
    await act(async () => container.querySelector('button')!.click())
    expect(onFormSubmit.mock.lastCall![0]).toEqual({ city: 'Oslo' })
    await rerender(
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="city" disabled>
          <Input name="own" defaultValue="Rome" />
        </Field.Root>
      </Form>,
    )
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
  })

  it('validates on Enter', async () => {
    const validate = vi.fn(() => null)
    const { input } = await render(
      <Field.Root validationMode="onBlur" validate={validate}>
        <Input />
      </Field.Root>,
    )
    await type(input, 'v')
    await fire(input, new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(validate.mock.lastCall![0]).toBe('v')
  })

  it('renders on the server and hydrates in a Field with no warning', async () => {
    const tree = (
      <Field.Root name="news">
        <Field.Label>News</Field.Label>
        <Input defaultValue="hello" disabled />
        <Field.Description>Weekly</Field.Description>
      </Field.Root>
    )
    const html = renderToString(tree)
    expect(html).toContain('value="hello"')
    expect(html).toContain('name="news"')
    expect(html).toContain('data-disabled=""')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const root = await act(async () => hydrateRoot(container, tree))
      cleanups.push(() => {
        act(() => root.unmount())
        container.remove()
      })
      expect(error).not.toHaveBeenCalled()
      const input = container.querySelector('input')!
      expect(input.value).toBe('hello')
      expect(input.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id)
      expect(input.getAttribute('aria-describedby')).toBe(container.querySelector('p')!.id)
    } finally {
      error.mockRestore()
    }
  })
})
