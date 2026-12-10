import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { platform } from '@hamur/ui-utils/platform'
import { reset } from '@hamur/ui-utils/warn'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { CurrencyInput } from '../src/currency-input'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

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
  vi.restoreAllMocks()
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

function warned(text: string) {
  return warnSpy.mock.calls.some((call) => String(call.join(' ')).includes(text))
}

type PriceProps = Partial<CurrencyInput.Root.Props> & { inputProps?: CurrencyInput.Input.Props }

function Price(props: PriceProps) {
  const { inputProps, ...rootProps } = props
  return (
    <Field.Root>
      <Field.Label>Price</Field.Label>
      <CurrencyInput.Root name="price" currency="USD" locale="en-US" {...rootProps}>
        <CurrencyInput.Input {...inputProps} />
      </CurrencyInput.Root>
      <Field.Description>Up to two decimals</Field.Description>
    </Field.Root>
  )
}

describe('CurrencyInput (React mirror)', () => {
  it('formats typed digits and reports the canonical value', async () => {
    const onValueChange = vi.fn()
    const { input, hidden } = await render(<Price onValueChange={onValueChange} />)
    input.focus()
    type(input, '1234.5')
    expect(input.value).toBe('$1,234.5')
    expect(hidden.value).toBe('1234.5')
    expect(onValueChange.mock.lastCall![0]).toBe('1234.5')
    expect(onValueChange.mock.lastCall![1].formattedValue).toBe('$1,234.5')
    expect(input.selectionStart).toBe(8)
  })

  it('names the Input from Field.Label and writes its attributes', async () => {
    const { container, input } = await render(<Price />)
    const label = container.querySelector('label')!
    expect(label.htmlFor).toBe(input.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    const description = container.querySelector('p')!
    expect(input.getAttribute('aria-describedby')).toContain(description.id)
    expect(input.type).toBe('text')
    expect(input.getAttribute('inputmode')).toBe('decimal')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.getAttribute('autocorrect')).toBe('off')
    expect(input.getAttribute('spellcheck')).toBe('false')
    expect(input.hasAttribute('role')).toBe(false)
    expect(input.hasAttribute('name')).toBe(false)
    expect(input.hasAttribute('aria-valuenow')).toBe(false)
  })

  it('lets the app set autoComplete and inputMode', async () => {
    const { input } = await render(
      <Price inputProps={{ autoComplete: 'transaction-amount', inputMode: 'text' }} />,
    )
    expect(input.getAttribute('autocomplete')).toBe('transaction-amount')
    expect(input.getAttribute('inputmode')).toBe('text')
  })

  it('takes the device inputmode after mounting', async () => {
    vi.spyOn(platform.os, 'ios', 'get').mockReturnValue(true)
    const { input } = await render(<Price />)
    expect(input.getAttribute('inputmode')).toBe('text')
  })

  it('renders the hidden input last with the range', async () => {
    const { container, hidden } = await render(<Price defaultValue="12" min="1" max={5000} />)
    const root = container.querySelector('input')!.parentElement!
    expect(root.lastElementChild).toBe(hidden)
    expect(hidden.type).toBe('number')
    expect(hidden.tabIndex).toBe(-1)
    expect(hidden.name).toBe('price')
    expect(hidden.min).toBe('1')
    expect(hidden.max).toBe('5000')
    expect(hidden.step).toBe('any')
    expect(hidden.value).toBe('12')
  })

  it('pads on blur and commits once', async () => {
    const onValueCommitted = vi.fn()
    const { input } = await render(<Price onValueCommitted={onValueCommitted} />)
    act(() => input.focus())
    type(input, '12.5')
    act(() => input.blur())
    expect(input.value).toBe('$12.50')
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.calls[0][0]).toBe('12.5')
    expect(onValueCommitted.mock.calls[0][1].reason).toBe('input-blur')
  })

  it('reports a refused key', async () => {
    const onValueInvalid = vi.fn()
    const onValueChange = vi.fn()
    const { input } = await render(
      <Price defaultValue="12.34" onValueInvalid={onValueInvalid} onValueChange={onValueChange} />,
    )
    act(() => input.focus())
    input.setSelectionRange(input.value.length, input.value.length)
    expect(fire(input, 'insertText', 'k')).toBe(true)
    expect(input.value).toBe('$12.34')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onValueInvalid.mock.calls[0][0]).toBe('$12.34k')
  })

  it('undoes and redoes with the keyboard', async () => {
    vi.spyOn(platform.os, 'mac', 'get').mockReturnValue(false)
    const { input } = await render(<Price />)
    act(() => input.focus())
    type(input, '123')
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent('keydown', { code: 'KeyZ', key: 'z', ctrlKey: true, bubbles: true }),
      )
    })
    expect(input.value).toBe('$12')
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
    expect(input.value).toBe('$123')
  })

  it('keeps the text when a controlled value is not updated', async () => {
    const { input } = await render(<Price value="5" onValueChange={() => {}} />)
    act(() => input.focus())
    input.setSelectionRange(input.value.length, input.value.length)
    const before = input.value
    fire(input, 'insertText', '1')
    expect(input.value).toBe(before)
  })

  it('writes an outside value and reports one that rounds', async () => {
    const onValueChange = vi.fn()
    function Controlled() {
      const [value, setValue] = React.useState<string | null>('1.005')
      return (
        <React.Fragment>
          <Price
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
    expect(onValueChange.mock.calls[0][0]).toBe('1.01')
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    expect(input.value).toBe('$1.01')
    await act(async () => container.querySelector('button')!.click())
    expect(input.value).toBe('$123.00')
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('rounds the value when the currency changes', async () => {
    const onValueChange = vi.fn()
    function Switch() {
      const [currency, setCurrency] = React.useState('USD')
      const [value, setValue] = React.useState<string | null>('12.5')
      return (
        <React.Fragment>
          <Price
            currency={currency}
            value={value}
            onValueChange={(next, details) => {
              onValueChange(next, details)
              setValue(next)
            }}
          />
          <button type="button" onClick={() => setCurrency('JPY')}>
            yen
          </button>
        </React.Fragment>
      )
    }
    const { container, input } = await render(<Switch />)
    await act(async () => container.querySelector('button')!.click())
    expect(onValueChange.mock.lastCall![0]).toBe('13')
    expect(onValueChange.mock.lastCall![1].reason).toBe('none')
    expect(input.value).toBe('¥13')
  })

  it('resets with the form', async () => {
    const onValueChange = vi.fn()
    const { container, input, hidden } = await render(
      <form>
        <Price defaultValue="1234.5" onValueChange={onValueChange} />
      </form>,
    )
    act(() => input.focus())
    input.setSelectionRange(input.value.length, input.value.length)
    fire(input, 'deleteContentBackward')
    fire(input, 'deleteContentBackward')
    expect(hidden.value).toBe('1234')
    await act(async () => {
      container.querySelector('form')!.reset()
      await Promise.resolve()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(onValueChange.mock.lastCall![1].reason).toBe('form-reset')
    expect(hidden.value).toBe('1234.5')
  })

  it('submits the canonical amount and nothing for an empty one', async () => {
    const { container } = await render(
      <form>
        <Price defaultValue="1234.5" />
        <CurrencyInput.Root name="empty" currency="EUR">
          <CurrencyInput.Input />
        </CurrencyInput.Root>
      </form>,
    )
    const data = new FormData(container.querySelector('form')!)
    expect(data.getAll('price')).toEqual(['1234.5'])
    expect(data.getAll('empty')).toEqual([''])
  })

  it('validates the hidden input and gives Field the value', async () => {
    const validate = vi.fn(() => null)
    const { container, input } = await render(
      <Form>
        <Field.Root validate={validate} validationMode="onBlur">
          <Field.Label>Price</Field.Label>
          <CurrencyInput.Root name="price" currency="USD" locale="en-US" required>
            <CurrencyInput.Input />
          </CurrencyInput.Root>
          <Field.Error match="valueMissing">Enter a price</Field.Error>
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>,
    )
    expect(input.getAttribute('aria-required')).toBe('true')
    expect(input.hasAttribute('required')).toBe(false)
    await act(async () => container.querySelector('button')!.click())
    expect(container.textContent).toContain('Enter a price')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    type(input, '42')
    await act(async () => input.blur())
    await act(async () => container.querySelector('button')!.click())
    expect(input.hasAttribute('aria-invalid')).toBe(false)
    expect(validate).toHaveBeenLastCalledWith('42', expect.anything())
  })

  it('gives Form the value under the name', async () => {
    const onFormSubmit = vi.fn()
    const { container } = await render(
      <Form onFormSubmit={onFormSubmit}>
        <Price defaultValue="99.95" />
        <button type="submit">Submit</button>
      </Form>,
    )
    await act(async () => container.querySelector('button')!.click())
    expect(onFormSubmit.mock.calls[0][0]).toMatchObject({ price: '99.95' })
  })

  it('submits nothing when disabled', async () => {
    const { container, input } = await render(
      <form>
        <Price defaultValue="5" disabled />
      </form>,
    )
    expect(input.disabled).toBe(true)
    expect([...new FormData(container.querySelector('form')!).keys()]).toEqual([])
  })

  it('sets the data attributes of the Root and the Input', async () => {
    const { input } = await render(<Price />)
    const root = input.parentElement!
    act(() => input.focus())
    type(input, '-5')
    for (const element of [root, input]) {
      expect(element.hasAttribute('data-filled')).toBe(true)
      expect(element.hasAttribute('data-focused')).toBe(true)
      expect(element.hasAttribute('data-negative')).toBe(true)
      expect(element.hasAttribute('data-value')).toBe(false)
      expect(element.hasAttribute('data-currency')).toBe(false)
    }
  })

  it('draws the Symbol outside with the locale side', async () => {
    const { container, input } = await render(
      <CurrencyInput.Root
        currency="EUR"
        locale="de-DE"
        currencyPlacement="outside"
        defaultValue="5"
      >
        <CurrencyInput.Input />
        <CurrencyInput.Symbol />
      </CurrencyInput.Root>,
    )
    const symbol = container.querySelector('span')!
    expect(symbol.textContent).toBe('€')
    expect(symbol.getAttribute('aria-hidden')).toBe('true')
    expect(symbol.getAttribute('data-side')).toBe('inline-end')
    expect(input.value).toBe('5,00')
  })

  it('draws the Symbol with a render function and renders none inline', async () => {
    const { container } = await render(
      <React.Fragment>
        <CurrencyInput.Root currency="USD" locale="en-US" currencyPlacement="outside">
          <CurrencyInput.Symbol
            render={(props, state) => (
              <span {...props}>
                {state.symbol}|{state.side}
              </span>
            )}
          />
          <CurrencyInput.Input />
        </CurrencyInput.Root>
        <CurrencyInput.Root currency="USD" locale="en-US">
          <CurrencyInput.Symbol />
          <CurrencyInput.Input />
        </CurrencyInput.Root>
      </React.Fragment>,
    )
    const spans = container.querySelectorAll('span')
    expect(spans).toHaveLength(1)
    expect(spans[0].textContent).toBe('$|inline-start')
    expect(warned('currencyPlacement')).toBe(true)
  })

  it('types normally after a remount in Strict Mode', async () => {
    const { input } = await render(
      <React.StrictMode>
        <Price />
      </React.StrictMode>,
    )
    act(() => input.focus())
    type(input, '55')
    expect(input.value).toBe('$55')
  })

  it('renders on the server and hydrates', async () => {
    const markup = renderToString(<Price defaultValue="1234.5" />)
    expect(markup).toContain('value="$1,234.50"')
    expect(markup).toContain('inputMode="decimal"')
    expect(markup).toContain('value="1234.5"')
    const container = document.createElement('div')
    container.innerHTML = markup
    document.body.append(container)
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, <Price defaultValue="1234.5" />)
    })
    cleanup = () => {
      act(() => root!.unmount())
      container.remove()
    }
    expect(errorSpy).not.toHaveBeenCalled()
    expect(container.querySelector('input')!.value).toBe('$1,234.50')
  })

  it('warns about the Input props the Root owns', async () => {
    await render(
      <CurrencyInput.Root currency="USD">
        <CurrencyInput.Input {...({ name: 'x', type: 'number' } as any)} />
      </CurrencyInput.Root>,
    )
    expect(warned('`name`')).toBe(true)
    expect(warned('type="number"')).toBe(true)
  })

  it('exposes format, parse and getFractionDigits on the namespace', () => {
    expect(CurrencyInput.format('1234.5', { currency: 'USD', locale: 'en-US' })).toBe('$1,234.50')
    expect(CurrencyInput.parse('$1,234.50', { currency: 'USD', locale: 'en-US' })).toBe('1234.5')
    expect(CurrencyInput.getFractionDigits('JPY')).toBe(0)
  })
})
