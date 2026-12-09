import { createEffect, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { Radio } from '../src/radio'
import { RadioGroup } from '../src/radio-group'

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const rootsOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[role="radio"]'))
const inputsOf = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLInputElement>('input[type="radio"]'))
const press = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: HTMLElement, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}

describe('Radio idioms', () => {
  it('checks the pressed radio, reporting the change with its details, uncontrolled and from defaultValue', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <RadioGroup defaultValue="b" onValueChange={onValueChange}>
        <Radio.Root value="a" />
        <Radio.Root value="b" />
      </RadioGroup>
    ))
    await settle()
    const [a, b] = rootsOf(container)
    expect(a.getAttribute('aria-checked')).toBe('false')
    expect(b.getAttribute('aria-checked')).toBe('true')
    expect(b.hasAttribute('data-checked')).toBe(true)
    expect(a.hasAttribute('data-unchecked')).toBe(true)
    await press(a)
    expect(a.getAttribute('aria-checked')).toBe('true')
    expect(b.getAttribute('aria-checked')).toBe('false')
    expect(inputsOf(container).map((input) => input.checked)).toEqual([true, false])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.lastCall!
    expect(value).toBe('a')
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
  })

  it('keeps the value when the change is canceled, and follows a controlled value', async () => {
    const [value, setValue] = createSignal('a')
    const { container } = render(() => (
      <>
        <RadioGroup value={value()}>
          <Radio.Root value="a" />
          <Radio.Root value="b" />
        </RadioGroup>
        <RadioGroup defaultValue="a" onValueChange={(_, details) => details.cancel()}>
          <Radio.Root value="a" />
          <Radio.Root value="b" />
        </RadioGroup>
      </>
    ))
    await settle()
    const roots = rootsOf(container)
    await press(roots[1])
    expect(roots[0].getAttribute('aria-checked')).toBe('true')
    expect(roots[1].getAttribute('aria-checked')).toBe('false')
    await press(roots[3])
    expect(roots[2].getAttribute('aria-checked')).toBe('true')
    expect(roots[3].getAttribute('aria-checked')).toBe('false')
    expect(inputsOf(container).map((input) => input.checked)).toEqual([true, false, true, false])
    setValue('b')
    await settle()
    expect(roots[0].getAttribute('aria-checked')).toBe('false')
    expect(roots[1].getAttribute('aria-checked')).toBe('true')
  })

  it('writes aria-checked before the effects of the update that changed the value', async () => {
    const [value, setValue] = createSignal('a')
    const seen: Array<string | null> = []
    const App = () => {
      const view = (
        <RadioGroup value={value()}>
          <Radio.Root value="a" />
          <Radio.Root value="b" />
        </RadioGroup>
      )
      createEffect(value, () => {
        seen.push(document.querySelectorAll('[role="radio"]')[1].getAttribute('aria-checked'))
      })
      return view
    }
    render(() => <App />)
    await settle()
    seen.length = 0
    setValue('b')
    await settle()
    expect(seen).toEqual(['true'])
  })

  it('is checked outside a group only with the empty value', async () => {
    const { container } = render(() => (
      <>
        <Radio.Root value="" />
        <Radio.Root value="x" />
      </>
    ))
    await settle()
    const [empty, other] = rootsOf(container)
    expect(empty.getAttribute('aria-checked')).toBe('true')
    expect(other.getAttribute('aria-checked')).toBe('false')
  })

  it('exposes disabled, readOnly and required, and ignores a press while disabled or read-only', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <>
        <RadioGroup onValueChange={onValueChange}>
          <Radio.Root value="a" disabled />
          <Radio.Root value="b" readOnly />
          <Radio.Root value="c" required />
        </RadioGroup>
        <RadioGroup disabled onValueChange={onValueChange}>
          <Radio.Root value="d" />
        </RadioGroup>
      </>
    ))
    await settle()
    const roots = rootsOf(container)
    const inputs = inputsOf(container)
    expect(roots[0].getAttribute('aria-disabled')).toBe('true')
    expect(roots[0].hasAttribute('data-disabled')).toBe(true)
    expect(inputs[0].disabled).toBe(true)
    expect(roots[1].getAttribute('aria-readonly')).toBe(null)
    expect(roots[1].hasAttribute('data-readonly')).toBe(true)
    expect(inputs[1].readOnly).toBe(true)
    expect(roots[2].hasAttribute('data-required')).toBe(true)
    expect(inputs[2].required).toBe(true)
    expect(roots[3].hasAttribute('data-disabled')).toBe(true)
    expect(roots[3].getAttribute('tabindex')).toBe('-1')
    for (const root of roots) await press(root)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('c')
  })

  it('selects with Space and not with Enter', async () => {
    const { container } = render(() => (
      <RadioGroup defaultValue="a">
        <Radio.Root value="a" />
        <Radio.Root value="b" />
      </RadioGroup>
    ))
    await settle()
    const [, b] = rootsOf(container)
    await key(b, 'Enter')
    expect(b.getAttribute('aria-checked')).toBe('false')
    await key(b, ' ')
    expect(b.getAttribute('aria-checked')).toBe('true')
  })

  it('keeps one tab stop in a group and moves selection with the arrow keys', async () => {
    const { container } = render(() => (
      <RadioGroup defaultValue="a">
        <Radio.Root value="a" />
        <Radio.Root value="b" />
        <Radio.Root value="c" />
      </RadioGroup>
    ))
    await settle()
    const roots = rootsOf(container)
    expect(roots.map((root) => root.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    roots[0].focus()
    await settle()
    await key(roots[0], 'ArrowDown')
    await settle()
    expect(document.activeElement).toBe(roots[1])
    expect(roots[1].getAttribute('aria-checked')).toBe('true')
    expect(roots.map((root) => root.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
  })

  it('renders the Indicator only while checked, or with keepMounted', async () => {
    const { container } = render(() => (
      <RadioGroup defaultValue="a">
        <Radio.Root value="a">
          <Radio.Indicator data-testid="ia" />
        </Radio.Root>
        <Radio.Root value="b">
          <Radio.Indicator data-testid="ib" />
          <Radio.Indicator data-testid="ib-kept" keepMounted />
        </Radio.Root>
      </RadioGroup>
    ))
    await settle()
    expect(container.querySelector('[data-testid="ia"]')).not.toBe(null)
    expect(container.querySelector('[data-testid="ib"]')).toBe(null)
    expect(container.querySelector('[data-testid="ib-kept"]')).not.toBe(null)
    expect(container.querySelector('[data-testid="ib-kept"]')!.hasAttribute('data-unchecked')).toBe(
      true,
    )
  })

  it('renders a native button with nativeButton', async () => {
    const { container } = render(() => (
      <RadioGroup defaultValue="a">
        <Radio.Root value="a" nativeButton render={(props) => <button {...props} />} />
      </RadioGroup>
    ))
    await settle()
    const root = rootsOf(container)[0] as HTMLButtonElement
    expect(root.tagName).toBe('BUTTON')
    expect(root.type).toBe('button')
    expect(root.getAttribute('aria-checked')).toBe('true')
  })

  it('takes render, ref, inputRef, and class and style as functions of the state', async () => {
    let root: HTMLElement | null = null
    let input: HTMLInputElement | null = null
    const { container } = render(() => (
      <RadioGroup defaultValue="a">
        <Radio.Root
          value="a"
          ref={(element: HTMLElement) => {
            root = element
          }}
          inputRef={(element: HTMLInputElement | null) => {
            input = element
          }}
          className={(state) => (state.checked ? 'on' : 'off')}
          style={(state) => ({ color: state.checked ? 'red' : 'blue' })}
          render={(props) => <i {...props} data-custom="" />}
        />
        <Radio.Root value="b" />
      </RadioGroup>
    ))
    await settle()
    const element = container.querySelector('[role="radio"]') as HTMLElement
    expect(element.tagName).toBe('I')
    expect(element.hasAttribute('data-custom')).toBe(true)
    expect(root).toBe(element)
    expect(input).toBe(inputsOf(container)[0])
    expect(element.className).toBe('on')
    expect(element.style.color).toBe('red')
    await press(rootsOf(container)[1])
    expect(element.className).toBe('off')
    expect(element.style.color).toBe('blue')
  })

  it('submits the group name and the value of the checked radio with a native form', async () => {
    const submitted: Array<[string, string]> = []
    const { container } = render(() => (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          for (const [name, value] of new FormData(event.currentTarget)) {
            submitted.push([name, String(value)])
          }
        }}
      >
        <RadioGroup name="letter" defaultValue="b">
          <Radio.Root value="a" />
          <Radio.Root value="b" />
        </RadioGroup>
        <button type="submit" />
      </form>
    ))
    await settle()
    ;(container.querySelector('button[type="submit"]') as HTMLButtonElement).click()
    await settle()
    expect(submitted).toEqual([['letter', 'b']])
  })

  it('works with a Field: its label names the group, the pressed radio touches and fills it', async () => {
    const { container } = render(() => (
      <Field.Root name="choice">
        <RadioGroup>
          <Field.Item>
            <Radio.Root value="a" />
            <Field.Label>A</Field.Label>
          </Field.Item>
          <Field.Item disabled>
            <Radio.Root value="b" />
            <Field.Label>B</Field.Label>
          </Field.Item>
        </RadioGroup>
      </Field.Root>
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    const [a, b] = rootsOf(container)
    const labels = container.querySelectorAll('label')
    expect(labels[0].getAttribute('for')).toBe(inputsOf(container)[0].id)
    expect(a.hasAttribute('data-filled')).toBe(false)
    expect(b.hasAttribute('data-disabled')).toBe(true)
    expect(inputsOf(container)[1].disabled).toBe(true)
    await press(a)
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
  })

  it('marks the radios invalid with an invalid Field and validates required on submit', async () => {
    const { container } = render(() => (
      <Form>
        <Field.Root name="choice">
          <RadioGroup required>
            <Radio.Root value="a" />
            <Radio.Root value="b" />
          </RadioGroup>
          <Field.Error match="valueMissing">Pick one</Field.Error>
        </Field.Root>
        <button type="submit" />
      </Form>
    ))
    await settle()
    ;(container.querySelector('button[type="submit"]') as HTMLButtonElement).click()
    await settle()
    expect(container.textContent).toBe('Pick one')
    for (const root of rootsOf(container)) expect(root.getAttribute('aria-invalid')).toBe('true')
    await press(rootsOf(container)[0])
    expect(container.textContent).toBe('')
    for (const root of rootsOf(container)) expect(root.hasAttribute('aria-invalid')).toBe(false)
  })

  it('has no Field state outside a Field, and a radio outside a group only changes nothing', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => <Radio.Root value="" />)
    await settle()
    const [root] = rootsOf(container)
    expect(root.getAttribute('aria-checked')).toBe('true')
    await press(root)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(root.getAttribute('aria-checked')).toBe('true')
  })
})
