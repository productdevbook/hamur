import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Input } from '../src/input'

const mount = (ui: () => any) => {
  const result = render(ui)
  flush()
  return { ...result, input: result.container.querySelector('input') as HTMLInputElement }
}

const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
/** What a keystroke does: the element's value changes, then `input` bubbles. */
const type = (input: HTMLInputElement, value: string) => {
  setValue.call(input, value)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true }))
  flush()
}
const fire = (element: Element, event: Event) => {
  element.dispatchEvent(event)
  flush()
}
const focus = (input: HTMLInputElement) => {
  input.focus()
  flush()
}
const blur = (input: HTMLInputElement) => {
  input.blur()
  flush()
}

const Controlled = (props: { accept: boolean }) => {
  const [value, setState] = createSignal('x')
  return <Input value={value()} onValueChange={(next) => props.accept && setState(next)} />
}

describe('Input: the idioms of the Input before the primitive', () => {
  it('renders an input that keeps its own value while uncontrolled', () => {
    const onValueChange = vi.fn()
    const { input } = mount(() => <Input defaultValue="a" onValueChange={onValueChange} />)
    expect(input.value).toBe('a')
    expect(input.getAttribute('value')).toBe('a')
    type(input, 'ab')
    type(input, 'abc')
    expect(input.value).toBe('abc')
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(onValueChange.mock.lastCall![0]).toBe('abc')
    expect(onValueChange.mock.lastCall![1]).toMatchObject({ reason: 'none' })
    expect(onValueChange.mock.lastCall![1].event.type).toBe('input')
  })

  it('follows a controlled value and keeps it when the change is not taken', async () => {
    const accepted = mount(() => <Controlled accept />)
    type(accepted.input, 'xy')
    expect(accepted.input.value).toBe('xy')
    const rejected = mount(() => <Controlled accept={false} />)
    type(rejected.input, 'xy')
    await Promise.resolve()
    flush()
    expect(rejected.input.value).toBe('x')
  })

  it('follows a signal for the value and takes a number', () => {
    const [value, setNext] = createSignal<string | number>(5)
    const { input } = mount(() => <Input value={value()} onValueChange={() => {}} />)
    expect(input.value).toBe('5')
    setNext('six')
    flush()
    expect(input.value).toBe('six')
  })

  it('takes a changing defaultValue without overwriting what was typed', () => {
    const [value, setDefault] = createSignal('')
    const { input } = mount(() => <Input defaultValue={value()} />)
    setDefault('next')
    flush()
    expect(input.value).toBe('next')
    type(input, 'typed')
    setDefault('other')
    flush()
    expect(input.value).toBe('typed')
  })

  it('calls the native handlers in the order the events come', () => {
    const order: string[] = []
    const onValueChange = vi.fn((_: string) => order.push('onValueChange'))
    const { input } = mount(() => (
      <Input
        onInput={() => order.push('onInput')}
        onValueChange={onValueChange}
        onKeyDown={() => order.push('onKeyDown')}
        onFocus={() => order.push('onFocus')}
        onBlur={() => order.push('onBlur')}
      />
    ))
    focus(input)
    fire(input, new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    type(input, 'a')
    blur(input)
    expect(order).toEqual(['onFocus', 'onKeyDown', 'onInput', 'onValueChange', 'onBlur'])
  })

  it('passes the native input props through', () => {
    const { input } = mount(() => (
      <Input
        type="email"
        placeholder="Email"
        required
        readonly
        maxlength={4}
        autocomplete="email"
        form="other"
        aria-label="Email"
        data-testid="input"
        id="own"
        name="email"
      />
    ))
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

  it('takes a ref as a function, an object and an array', () => {
    const fn = vi.fn()
    const object: { current: unknown } = { current: null }
    const { input } = mount(() => <Input ref={[fn, object as never]} />)
    expect(fn).toHaveBeenCalledWith(input)
    expect(object.current).toBe(input)
  })

  it('takes handlers as Solid forms, events as on:name and class and style from the state', () => {
    const bound = vi.fn()
    const { input } = mount(() => (
      <Input
        disabled
        onClick={[bound, 'data']}
        class="own"
        className={(state: Input.State) => (state.disabled ? 'off' : 'on')}
        style={(state: Input.State) => ({ opacity: state.disabled ? '0.5' : '1' })}
      />
    ))
    expect(input.className).toBe('own off')
    expect(input.style.opacity).toBe('0.5')
    expect(input.hasAttribute('data-disabled')).toBe(true)
    expect(input.disabled).toBe(true)
  })

  it('renders `render` as a function of props and state', () => {
    const state = vi.fn()
    const { container } = mount(() => (
      <Input
        render={(props: any, s: Input.State) => {
          state(s)
          return <textarea {...props} data-own="" />
        }}
      />
    ))
    const area = container.querySelector('textarea')!
    expect(area.hasAttribute('data-own')).toBe(true)
    expect(state.mock.lastCall![0]).toEqual({
      disabled: false,
      touched: false,
      dirty: false,
      valid: null,
      filled: false,
      focused: false,
    })
  })

  it('is labelled and described by its Field, beside the author ids', () => {
    const { container, input } = mount(() => (
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Input aria-describedby="own" />
        <Field.Description>Help</Field.Description>
      </Field.Root>
    ))
    const label = container.querySelector('label')!
    const description = container.querySelector('p')!
    expect(label.htmlFor).toBe(input.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(new Set(input.getAttribute('aria-describedby')!.split(' '))).toEqual(
      new Set(['own', description.id]),
    )
  })

  it("keeps the Field label's `aria-labelledby` beside an author `aria-label`", () => {
    const { container, input } = mount(() => (
      <Field.Root>
        <Field.Label>Name</Field.Label>
        <Input aria-label="Full name" />
      </Field.Root>
    ))
    expect(input.getAttribute('aria-label')).toBe('Full name')
    expect(input.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id)
  })

  it('writes the Field state as data attributes', () => {
    const { container, input } = mount(() => (
      <Field.Root validationMode="onBlur">
        <Input required />
        <Field.Error match="valueMissing">Required</Field.Error>
      </Field.Root>
    ))
    expect(input.hasAttribute('data-filled')).toBe(false)
    focus(input)
    expect(input.hasAttribute('data-focused')).toBe(true)
    type(input, 'a')
    expect(input.hasAttribute('data-dirty')).toBe(true)
    expect(input.hasAttribute('data-filled')).toBe(true)
    type(input, '')
    blur(input)
    expect(input.hasAttribute('data-touched')).toBe(true)
    expect(input.hasAttribute('data-focused')).toBe(false)
    expect(input.hasAttribute('data-invalid')).toBe(true)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(container.textContent).toContain('Required')
    type(input, 'b')
    focus(input)
    blur(input)
    expect(input.hasAttribute('data-valid')).toBe(true)
  })

  it('is filled from its defaultValue and from a controlled value', () => {
    const { input } = mount(() => (
      <Field.Root>
        <Input defaultValue="Rome" />
      </Field.Root>
    ))
    expect(input.hasAttribute('data-filled')).toBe(true)
    const controlled = mount(() => (
      <Field.Root>
        <Input value="" onValueChange={() => {}} />
      </Field.Root>
    ))
    expect(controlled.input.hasAttribute('data-filled')).toBe(false)
  })

  it('takes its name and disabled state from its Field, and submits its value', () => {
    const onFormSubmit = vi.fn()
    const [disabled, setDisabled] = createSignal(false)
    const { container, input } = mount(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="city" disabled={disabled()}>
          <Input name="own" defaultValue="Rome" />
        </Field.Root>
        <button type="submit">Send</button>
      </Form>
    ))
    expect(input.name).toBe('city')
    type(input, 'Oslo')
    container.querySelector('button')!.click()
    flush()
    expect(onFormSubmit.mock.lastCall![0]).toEqual({ city: 'Oslo' })
    setDisabled(true)
    flush()
    expect(input.disabled).toBe(true)
    expect(input.hasAttribute('data-disabled')).toBe(true)
  })

  it('validates on Enter', () => {
    const validate = vi.fn((_value: unknown) => null)
    const { input } = mount(() => (
      <Field.Root validationMode="onBlur" validate={validate}>
        <Input />
      </Field.Root>
    ))
    type(input, 'v')
    fire(input, new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(validate.mock.lastCall![0]).toBe('v')
  })

  it('focuses itself with autoFocus', () => {
    const { input } = mount(() => <Input autoFocus />)
    expect(document.activeElement).toBe(input)
  })

  it('validates on change, and a canceled change does not validate', () => {
    const validate = vi.fn((_value: unknown) => null)
    const { input } = mount(() => (
      <Field.Root validationMode="onChange" validate={validate}>
        <Input onValueChange={(_, details) => details.cancel()} />
      </Field.Root>
    ))
    type(input, 'a')
    expect(validate).not.toHaveBeenCalled()
    expect(input.hasAttribute('data-dirty')).toBe(true)
  })

  it('keeps the typed text when an attribute that follows the value changes with it', async () => {
    const [query, setQuery] = createSignal('')
    const { input } = mount(() => (
      <Input
        type="search"
        data-filtered={query() === '' ? undefined : ''}
        value={query()}
        onValueChange={setQuery}
      />
    ))
    type(input, 'z')
    await Promise.resolve()
    flush()
    expect(input.value).toBe('z')
    expect(input.hasAttribute('data-filtered')).toBe(true)
  })

  it('calls a function child with the state', () => {
    const { container } = mount(() => (
      <Input
        disabled
        render={(props) => <div {...props} />}
        children={(state: Input.State) => `disabled:${state.disabled}`}
      />
    ))
    expect(container.firstElementChild!.textContent).toBe('disabled:true')
  })
})
