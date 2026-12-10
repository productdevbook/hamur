import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { NumberField } from '../src/number-field'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const inputOf = (container: HTMLElement) =>
  container.querySelector('input[type="text"]') as HTMLInputElement
const hiddenOf = (container: HTMLElement) =>
  container.querySelector('input[type="number"]') as HTMLInputElement
const key = async (input: HTMLElement, name: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  })
  input.dispatchEvent(event)
  await settle()
  return event
}
const type = async (input: HTMLInputElement, value: string) => {
  input.value = value
  input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  await settle()
}
const blur = async (input: HTMLInputElement) => {
  input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  input.dispatchEvent(new FocusEvent('blur'))
  await settle()
}
const press = async (element: HTMLElement) => {
  element.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      button: 0,
      pointerType: 'mouse',
    }),
  )
  element.dispatchEvent(
    new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      button: 0,
      pointerType: 'mouse',
    }),
  )
  element.click()
  await settle()
}

describe('NumberField idioms', () => {
  it('formats the value, uncontrolled and from defaultValue, with format and locale', async () => {
    const { container } = render(() => (
      <>
        <NumberField.Root defaultValue={1234.5}>
          <NumberField.Input />
        </NumberField.Root>
        <NumberField.Root defaultValue={0.25} format={{ style: 'percent' }}>
          <NumberField.Input />
        </NumberField.Root>
        <NumberField.Root defaultValue={1234.5} locale="de-DE">
          <NumberField.Input />
        </NumberField.Root>
        <NumberField.Root>
          <NumberField.Input />
        </NumberField.Root>
      </>
    ))
    await settle()
    const inputs = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="text"]'))
    expect(inputs[0].value).toBe(new Intl.NumberFormat(undefined).format(1234.5))
    expect(inputs[1].value).toBe(
      new Intl.NumberFormat(undefined, { style: 'percent' }).format(0.25),
    )
    expect(inputs[2].value).toBe(new Intl.NumberFormat('de-DE').format(1234.5))
    expect(inputs[3].value).toBe('')
    expect(inputs[0].getAttribute('aria-roledescription')).toBe('Number field')
    expect(inputs[0].autocomplete).toBe('off')
  })

  it('steps with the arrow keys, reporting the value, the reason, the direction and the event', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <NumberField.Root defaultValue={5} onValueChange={onValueChange} min={0} max={10} step={2}>
        <NumberField.Input />
      </NumberField.Root>
    ))
    await settle()
    const input = inputOf(container)
    input.focus()
    await key(input, 'ArrowUp')
    expect(input.value).toBe('7')
    expect(hiddenOf(container).value).toBe('7')
    const [value, details] = onValueChange.mock.lastCall!
    expect(value).toBe(7)
    expect(details.reason).toBe('keyboard')
    expect(details.direction).toBe(1)
    expect(details.event).toBeInstanceOf(KeyboardEvent)
    await key(input, 'ArrowDown')
    await key(input, 'ArrowDown')
    expect(input.value).toBe('3')
    await key(input, 'Home')
    expect(input.value).toBe('0')
    await key(input, 'End')
    expect(input.value).toBe('10')
    await key(input, 'ArrowUp')
    expect(input.value).toBe('10')
  })

  it('uses largeStep with Shift, smallStep with Alt, and snaps with snapOnStep', async () => {
    const { container } = render(() => (
      <NumberField.Root defaultValue={3} step={1} largeStep={10} smallStep={0.1}>
        <NumberField.Input />
      </NumberField.Root>
    ))
    await settle()
    const input = inputOf(container)
    input.focus()
    await key(input, 'ArrowUp', { shiftKey: true })
    expect(input.value).toBe('13')
    await key(input, 'ArrowDown', { altKey: true })
    expect(input.value).toBe(
      new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(12.9),
    )
  })

  it('keeps the value when the change is canceled, and follows a controlled value', async () => {
    const [value, setValue] = createSignal<number | null>(5)
    const { container } = render(() => (
      <>
        <NumberField.Root value={value()}>
          <NumberField.Input />
        </NumberField.Root>
        <NumberField.Root defaultValue={5} onValueChange={(_, details) => details.cancel()}>
          <NumberField.Input />
        </NumberField.Root>
      </>
    ))
    await settle()
    const [controlled, canceled] = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="text"]'),
    )
    controlled.focus()
    await key(controlled, 'ArrowUp')
    expect(controlled.value).toBe('5')
    canceled.focus()
    await key(canceled, 'ArrowUp')
    expect(canceled.value).toBe('5')
    setValue(8)
    await settle()
    expect(controlled.value).toBe('8')
    setValue(null)
    await settle()
    expect(controlled.value).toBe('')
  })

  it('keeps typed text until blur, then formats and commits it', async () => {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const { container } = render(() => (
      <NumberField.Root onValueChange={onValueChange} onValueCommitted={onValueCommitted}>
        <NumberField.Input />
      </NumberField.Root>
    ))
    await settle()
    const input = inputOf(container)
    input.focus()
    await type(input, '1234.5')
    expect(input.value).toBe('1234.5')
    expect(onValueChange.mock.lastCall![0]).toBe(1234.5)
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-change')
    expect(onValueCommitted).not.toHaveBeenCalled()
    await blur(input)
    expect(input.value).toBe(new Intl.NumberFormat(undefined).format(1234.5))
    expect(onValueCommitted).toHaveBeenCalledTimes(1)
    expect(onValueCommitted.mock.lastCall![0]).toBe(1234.5)
    expect(onValueCommitted.mock.lastCall![1].reason).toBe('input-blur')
    await type(input, '')
    expect(onValueChange.mock.lastCall![0]).toBe(null)
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-clear')
  })

  it('steps with the Increment and Decrement buttons, which stop at the boundary', async () => {
    const onValueCommitted = vi.fn()
    const { container } = render(() => (
      <NumberField.Root defaultValue={1} min={0} max={2} onValueCommitted={onValueCommitted}>
        <NumberField.Group>
          <NumberField.Decrement />
          <NumberField.Input />
          <NumberField.Increment />
        </NumberField.Group>
      </NumberField.Root>
    ))
    await settle()
    const input = inputOf(container)
    const [decrement, increment] = Array.from(container.querySelectorAll<HTMLElement>('button'))
    expect(container.querySelector('[role="group"]')).not.toBe(null)
    expect(increment.getAttribute('aria-label')).toBe('Increase')
    expect(decrement.getAttribute('aria-label')).toBe('Decrease')
    expect(increment.getAttribute('aria-controls')).toBe(input.id)
    expect(increment.getAttribute('tabindex')).toBe('-1')
    await press(increment)
    expect(input.value).toBe('2')
    expect(
      increment.hasAttribute('disabled') || increment.getAttribute('aria-disabled') === 'true',
    ).toBe(true)
    expect(onValueCommitted.mock.lastCall![1].reason).toBe('increment-press')
    await press(decrement)
    await press(decrement)
    expect(input.value).toBe('0')
    expect(
      decrement.hasAttribute('disabled') || decrement.getAttribute('aria-disabled') === 'true',
    ).toBe(true)
  })

  it('renders a non-native stepper as a button role, and takes disabled per stepper', async () => {
    const { container } = render(() => (
      <NumberField.Root defaultValue={1}>
        <NumberField.Increment nativeButton={false} render={(props) => <span {...props} />} />
        <NumberField.Decrement disabled />
        <NumberField.Input />
      </NumberField.Root>
    ))
    await settle()
    const increment = container.querySelector('span[role="button"]') as HTMLElement
    expect(increment).not.toBe(null)
    const decrement = container.querySelector('button') as HTMLButtonElement
    expect(decrement.hasAttribute('data-disabled')).toBe(true)
    await press(increment)
    expect(inputOf(container).value).toBe('2')
  })

  it('exposes disabled, readOnly and required, and ignores keys while disabled or read-only', async () => {
    const { container } = render(() => (
      <>
        <NumberField.Root defaultValue={1} disabled>
          <NumberField.Input />
        </NumberField.Root>
        <NumberField.Root defaultValue={1} readOnly>
          <NumberField.Input />
        </NumberField.Root>
        <NumberField.Root required>
          <NumberField.Input />
        </NumberField.Root>
      </>
    ))
    await settle()
    const inputs = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="text"]'))
    const roots = Array.from(
      container.querySelectorAll<HTMLElement>('input[type="text"] ~ *'),
    ).length
    expect(roots).toBeGreaterThanOrEqual(0)
    expect(inputs[0].disabled).toBe(true)
    expect(inputs[0].hasAttribute('data-disabled')).toBe(true)
    expect(inputs[1].readOnly).toBe(true)
    expect(inputs[1].hasAttribute('data-readonly')).toBe(true)
    expect(inputs[2].required).toBe(true)
    expect(inputs[2].hasAttribute('data-required')).toBe(true)
    await key(inputs[1], 'ArrowUp')
    expect(inputs[1].value).toBe('1')
  })

  it('submits the name and the value with a native form, and takes form and inputRef', async () => {
    const submitted: Array<[string, string]> = []
    let hidden: HTMLInputElement | null = null
    const { container } = render(() => (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          for (const [name, value] of new FormData(event.currentTarget)) {
            submitted.push([name, String(value)])
          }
        }}
      >
        <NumberField.Root
          name="qty"
          defaultValue={3}
          inputRef={(element: HTMLInputElement | null) => {
            hidden = element
          }}
        >
          <NumberField.Input />
        </NumberField.Root>
        <button type="submit" />
      </form>
    ))
    await settle()
    expect(hidden).toBe(hiddenOf(container))
    ;(container.querySelector('button[type="submit"]') as HTMLButtonElement).click()
    await settle()
    expect(submitted).toEqual([['qty', '3']])
  })

  it('works with a Field: label, description, data attributes and validation on blur', async () => {
    const { container } = render(() => (
      <Field.Root name="amount" validationMode="onBlur">
        <Field.Label>Amount</Field.Label>
        <NumberField.Root min={1} required>
          <NumberField.Input />
        </NumberField.Root>
        <Field.Description>How many</Field.Description>
        <Field.Error match="valueMissing">Required</Field.Error>
      </Field.Root>
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    const input = inputOf(container)
    const label = container.querySelector('label')!
    expect(label.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(input.getAttribute('aria-describedby')).toBe(container.querySelector('p')!.id)
    input.focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    await type(input, '4')
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
    await blur(input)
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(container.textContent).not.toContain('Required')
    input.focus()
    await type(input, '')
    expect(root.hasAttribute('data-filled')).toBe(false)
    await blur(input)
    expect(container.textContent).toContain('Required')
    expect(input.getAttribute('aria-invalid')).toBe('true')
  })

  it('shows the Field error from the Form and focuses the input on submit', async () => {
    const { container } = render(() => (
      <Form>
        <Field.Root name="amount">
          <NumberField.Root required>
            <NumberField.Input />
          </NumberField.Root>
          <Field.Error match="valueMissing">Required</Field.Error>
        </Field.Root>
        <button type="submit" />
      </Form>
    ))
    await settle()
    ;(container.querySelector('button[type="submit"]') as HTMLButtonElement).click()
    await settle()
    expect(container.textContent).toBe('Required')
    expect(document.activeElement).toBe(inputOf(container))
  })

  it('scrubs with the wheel only with allowWheelScrub', async () => {
    const { container } = render(() => (
      <>
        <NumberField.Root defaultValue={5} allowWheelScrub>
          <NumberField.Input />
        </NumberField.Root>
        <NumberField.Root defaultValue={5}>
          <NumberField.Input />
        </NumberField.Root>
      </>
    ))
    await settle()
    const [scrubbed, plain] = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="text"]'),
    )
    for (const input of [scrubbed, plain]) {
      input.focus()
      input.dispatchEvent(new WheelEvent('wheel', { deltaY: -1, bubbles: true, cancelable: true }))
      await settle()
    }
    expect(scrubbed.value).toBe('6')
    expect(plain.value).toBe('5')
  })

  it('renders the ScrubArea as a presentation span with its direction, and no cursor while idle', async () => {
    const { container } = render(() => (
      <NumberField.Root defaultValue={5}>
        <NumberField.ScrubArea direction="vertical" data-testid="area">
          <NumberField.ScrubAreaCursor data-testid="cursor" />
        </NumberField.ScrubArea>
        <NumberField.Input />
      </NumberField.Root>
    ))
    await settle()
    const area = container.querySelector('[data-testid="area"]') as HTMLElement
    expect(area.tagName).toBe('SPAN')
    expect(area.getAttribute('role')).toBe('presentation')
    expect(area.style.touchAction).toBe('none')
    expect(document.querySelector('[data-testid="cursor"]')).toBe(null)
  })

  it('takes render, ref, and class and style as functions of the state on each part', async () => {
    const refs: Record<string, HTMLElement | null> = {}
    const ref = (name: string) => (element: HTMLElement | null) => {
      refs[name] = element
    }
    const { container } = render(() => (
      <NumberField.Root
        defaultValue={5}
        ref={ref('root')}
        className={(state) => (state.value === 5 ? 'five' : 'other')}
        style={(state) => ({ color: state.value === 5 ? 'red' : 'blue' })}
      >
        <NumberField.Group ref={ref('group')} data-testid="group" />
        <NumberField.Input
          ref={ref('input')}
          render={(props) => <input {...props} data-custom="" />}
        />
        <NumberField.Increment ref={ref('increment')} />
        <NumberField.Decrement ref={ref('decrement')} />
      </NumberField.Root>
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    expect(refs.root).toBe(root)
    expect(refs.group).toBe(container.querySelector('[data-testid="group"]'))
    expect(refs.input).toBe(inputOf(container))
    expect(refs.increment).not.toBe(null)
    expect(refs.decrement).not.toBe(null)
    expect(inputOf(container).hasAttribute('data-custom')).toBe(true)
    expect(root.className).toBe('five')
    expect(root.style.color).toBe('red')
    const input = inputOf(container)
    input.focus()
    await key(input, 'ArrowUp')
    expect(root.className).toBe('other')
    expect(root.style.color).toBe('blue')
  })

  it('takes an explicit id on the input', async () => {
    const { container } = render(() => (
      <NumberField.Root id="amount">
        <NumberField.Input />
      </NumberField.Root>
    ))
    await settle()
    expect(inputOf(container).id).toBe('amount')
  })
})
