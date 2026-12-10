import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { MaskedInput } from '../src/masked-input'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const PHONE = '(999) 999-9999'

let warnSpy: ReturnType<typeof vi.spyOn>
let errorSpy: ReturnType<typeof vi.spyOn>
let cleanup: (() => void) | undefined

beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup?.()
  cleanup = undefined
  warnSpy.mockRestore()
  errorSpy.mockRestore()
  reset()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanup = () => {
    act(() => root.unmount())
    container.remove()
  }
  const input = container.querySelector<HTMLInputElement>('input:not([aria-hidden])')!
  const hidden = container.querySelector<HTMLInputElement>('input[aria-hidden]')!
  return { container, root, input, hidden }
}

function fire(input: HTMLInputElement, inputType: string, data: string | null = null) {
  const event = new InputEvent('beforeinput', { inputType, data, bubbles: true, cancelable: true })
  let prevented = false
  act(() => {
    prevented = !input.dispatchEvent(event)
  })
  return prevented
}

function type(input: HTMLInputElement, text: string) {
  for (const char of Array.from(text)) {
    fire(input, 'insertText', char)
  }
}

function Phone(props: Partial<MaskedInput.Root.Props> & { inputProps?: MaskedInput.Input.Props }) {
  const { inputProps, ...rootProps } = props
  return (
    <Field.Root>
      <Field.Label>Phone number</Field.Label>
      <MaskedInput.Root name="phone" mask={PHONE} {...rootProps}>
        <MaskedInput.Input {...inputProps} />
        <MaskedInput.Guide />
      </MaskedInput.Root>
      <Field.Description>10-digit phone number</Field.Description>
    </Field.Root>
  )
}

describe('MaskedInput (React mirror)', () => {
  it('formats typed digits and reports the raw value', async () => {
    const onValueChange = vi.fn()
    const { input, hidden } = await render(<Phone onValueChange={onValueChange} />)
    input.focus()
    type(input, '5551234567')
    expect(input.value).toBe('(555) 123-4567')
    expect(hidden.value).toBe('5551234567')
    expect(onValueChange).toHaveBeenCalledTimes(10)
    expect(onValueChange.mock.calls[9][1].complete).toBe(true)
    expect(onValueChange.mock.calls[9][1].formattedValue).toBe('(555) 123-4567')
    expect(input.selectionStart).toBe(14)
  })

  it('names the Input from Field.Label and describes it', async () => {
    const { container, input } = await render(<Phone />)
    const label = container.querySelector('label')!
    expect(label.htmlFor).toBe(input.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    const description = container.querySelector('p')!
    expect(input.getAttribute('aria-describedby')).toContain(description.id)
    expect(input.getAttribute('inputmode')).toBe('numeric')
    expect(input.getAttribute('autocapitalize')).toBe('off')
    expect(input.getAttribute('autocorrect')).toBe('off')
    expect(input.getAttribute('spellcheck')).toBe('false')
    expect(input.hasAttribute('name')).toBe(false)
  })

  it('renders the hidden input last with the pattern', async () => {
    const { container, hidden } = await render(<Phone />)
    const root = container.querySelector('input')!.parentElement!
    expect(root.lastElementChild).toBe(hidden)
    expect(hidden.getAttribute('pattern')).toBe('(?:\\d){10}')
    expect(hidden.tabIndex).toBe(-1)
    expect(hidden.name).toBe('phone')
  })

  it('draws the guide', async () => {
    const { container, input } = await render(<Phone />)
    const guide = container.querySelector('span[aria-hidden]')!
    expect(guide.querySelector('[data-typed]')!.textContent).toBe('')
    expect(guide.querySelector('[data-remaining]')!.textContent).toBe('(___) ___-____')
    input.focus()
    type(input, '555')
    expect(guide.querySelector('[data-typed]')!.textContent).toBe('(555')
    expect(guide.querySelector('[data-remaining]')!.textContent).toBe(') ___-____')
  })

  it('deletes the digit before a literal', async () => {
    const { input } = await render(<Phone defaultValue="555123" />)
    input.focus()
    input.setSelectionRange(6, 6)
    fire(input, 'deleteContentBackward')
    expect(input.value).toBe('(551) 23')
    expect(input.selectionStart).toBe(3)
  })

  it('undoes and redoes with the keyboard', async () => {
    const { input } = await render(<Phone />)
    input.focus()
    type(input, '555')
    input.setSelectionRange(2, 2)
    fire(input, 'insertText', '9')
    expect(input.value).toBe('(595) 5')
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent('keydown', { code: 'KeyZ', key: 'z', ctrlKey: true, bubbles: true }),
      )
    })
    expect(input.value).toBe('(555')
    expect(input.selectionStart).toBe(2)
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent('keydown', {
          code: 'KeyZ',
          key: 'Z',
          ctrlKey: true,
          shiftKey: true,
          bubbles: true,
        }),
      )
    })
    expect(input.value).toBe('(595) 5')
  })

  it('keeps the text when a controlled value is not updated', async () => {
    const { input } = await render(<Phone value="555" onValueChange={() => {}} />)
    input.focus()
    input.setSelectionRange(4, 4)
    fire(input, 'insertText', '1')
    expect(input.value).toBe('(555')
    expect(input.selectionStart).toBe(4)
  })

  it('writes an outside value and reports one that conforms differently', async () => {
    const onValueChange = vi.fn()
    function Controlled() {
      const [value, setValue] = React.useState('5551234567x')
      return (
        <React.Fragment>
          <Phone
            value={value}
            onValueChange={(next, details) => {
              onValueChange(next, details)
              setValue(next)
            }}
          />
          <button type="button" onClick={() => setValue('123')}>
            set
          </button>
        </React.Fragment>
      )
    }
    const { container, input } = await render(<Controlled />)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('5551234567')
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    expect(input.value).toBe('(555) 123-4567')
    await act(async () => container.querySelector('button')!.click())
    expect(input.value).toBe('(123')
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('resets with the form', async () => {
    const onValueChange = vi.fn()
    const { container, input, hidden } = await render(
      <form>
        <Phone defaultValue="555" onValueChange={onValueChange} />
      </form>,
    )
    input.focus()
    type(input, '12')
    expect(input.value).toBe('(555) 12')
    await act(async () => {
      container.querySelector('form')!.reset()
      await Promise.resolve()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(onValueChange.mock.lastCall![1].reason).toBe('form-reset')
    expect(input.value).toBe('(555')
    expect(hidden.value).toBe('555')
  })

  it('submits the raw or formatted value', async () => {
    const { container } = await render(
      <form>
        <Phone defaultValue="5551234567" />
        <MaskedInput.Root name="other" mask={PHONE} defaultValue="5551234567" formValue="formatted">
          <MaskedInput.Input />
        </MaskedInput.Root>
      </form>,
    )
    const data = new FormData(container.querySelector('form')!)
    expect(data.getAll('phone')).toEqual(['5551234567'])
    expect(data.getAll('other')).toEqual(['(555) 123-4567'])
  })

  it('shows the raw value while focused with formatOnBlur', async () => {
    const onValueChange = vi.fn()
    const { input } = await render(
      <Phone defaultValue="5551234567" formatOnBlur onValueChange={onValueChange} />,
    )
    input.setSelectionRange(7, 7)
    act(() => input.focus())
    expect(input.value).toBe('5551234567')
    expect(input.selectionStart).toBe(4)
    act(() => input.blur())
    expect(input.value).toBe('(555) 123-4567')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('validates the hidden input: valueMissing, patternMismatch and validate', async () => {
    const validate = vi.fn(() => null)
    const { container, input } = await render(
      <Form>
        <Field.Root validate={validate} validationMode="onBlur">
          <Field.Label>Phone number</Field.Label>
          <MaskedInput.Root name="phone" mask={PHONE} required>
            <MaskedInput.Input />
          </MaskedInput.Root>
          <Field.Error match="valueMissing">Enter a phone number</Field.Error>
          <Field.Error match="patternMismatch">Enter all 10 digits</Field.Error>
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>,
    )
    expect(input.getAttribute('aria-required')).toBe('true')
    expect(input.hasAttribute('required')).toBe(false)
    await act(async () => container.querySelector('button')!.click())
    expect(container.textContent).toContain('Enter a phone number')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input).toHaveProperty('ownerDocument.activeElement', input)
    type(input, '555')
    await act(async () => container.querySelector('button')!.click())
    expect(container.textContent).toContain('Enter all 10 digits')
    input.setSelectionRange(4, 4)
    type(input, '1234567')
    await act(async () => input.blur())
    await act(async () => container.querySelector('button')!.click())
    expect(input.hasAttribute('aria-invalid')).toBe(false)
    expect(validate).toHaveBeenLastCalledWith('5551234567', expect.anything())
  })

  it('gives Form the raw value under the name', async () => {
    const onFormSubmit = vi.fn()
    const { container } = await render(
      <Form onFormSubmit={onFormSubmit}>
        <Phone defaultValue="5551234567" />
        <button type="submit">Submit</button>
      </Form>,
    )
    await act(async () => container.querySelector('button')!.click())
    expect(onFormSubmit.mock.calls[0][0]).toMatchObject({ phone: '5551234567' })
  })

  it('submits nothing when disabled', async () => {
    const { container, input } = await render(
      <form>
        <Phone defaultValue="555" disabled />
      </form>,
    )
    expect(input.disabled).toBe(true)
    expect([...new FormData(container.querySelector('form')!).keys()]).toEqual([])
  })

  it('sets the data attributes of every part', async () => {
    const { container, input } = await render(<Phone />)
    const root = input.parentElement!
    const guide = container.querySelector('span[aria-hidden]')!
    input.focus()
    act(() => input.dispatchEvent(new FocusEvent('focus')))
    type(input, '5551234567')
    for (const element of [root, input, guide]) {
      expect(element.hasAttribute('data-complete')).toBe(true)
      expect(element.hasAttribute('data-filled')).toBe(true)
      expect(element.hasAttribute('data-focused')).toBe(true)
    }
    expect(guide.querySelector('[data-remaining]')!.textContent).toBe('')
  })

  it('draws the guide with a render function', async () => {
    const { container } = await render(
      <MaskedInput.Root mask={PHONE} defaultValue="555">
        <MaskedInput.Input />
        <MaskedInput.Guide
          render={(props, state) => (
            <span {...props}>
              {state.typed}|{state.remaining}
            </span>
          )}
        />
      </MaskedInput.Root>,
    )
    expect(container.querySelector('span[aria-hidden]')!.textContent).toBe('(555|) ___-____')
  })

  it('types normally after a remount in Strict Mode', async () => {
    const { input } = await render(
      <React.StrictMode>
        <Phone />
      </React.StrictMode>,
    )
    input.focus()
    type(input, '555')
    expect(input.value).toBe('(555')
  })

  it('upper-cases with a token transform and asks for capitals', async () => {
    const { input } = await render(
      <MaskedInput.Root
        mask="AAA-9999"
        tokens={{ A: { pattern: /[A-Z]/, transform: (char) => char.toUpperCase() } }}
      >
        <MaskedInput.Input />
      </MaskedInput.Root>,
    )
    expect(input.getAttribute('inputmode')).toBe('text')
    expect(input.getAttribute('autocapitalize')).toBe('characters')
    input.focus()
    fire(input, 'insertFromPaste', 'abc1234')
    expect(input.value).toBe('ABC-1234')
  })

  it('renders on the server and hydrates', async () => {
    const markup = renderToString(<Phone defaultValue="5551234567" />)
    expect(markup).toContain('value="(555) 123-4567"')
    expect(markup).toContain('inputMode="numeric"')
    expect(markup).toContain('value="5551234567"')
    const container = document.createElement('div')
    container.innerHTML = markup
    document.body.append(container)
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, <Phone defaultValue="5551234567" />)
    })
    cleanup = () => {
      act(() => root!.unmount())
      container.remove()
    }
    expect(errorSpy).not.toHaveBeenCalled()
    expect(container.querySelector('input')!.value).toBe('(555) 123-4567')
  })

  it('warns about the Input props the Root owns', async () => {
    await render(
      <MaskedInput.Root mask={PHONE}>
        <MaskedInput.Input {...({ name: 'x', type: 'email' } as any)} />
      </MaskedInput.Root>,
    )
    const messages = warnSpy.mock.calls.map((call) => String(call.join(' ')))
    expect(messages.some((message) => message.includes('`name`'))).toBe(true)
    expect(messages.some((message) => message.includes('type="email"'))).toBe(true)
  })
})
