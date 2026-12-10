import { createSignal, flush, For } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Field } from '../src/field'
import { OTPField } from '../src/otp-field'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const slotsOf = (container: ParentNode) =>
  Array.from(container.querySelectorAll<HTMLInputElement>('input:not([aria-hidden])'))
const hiddenOf = (container: ParentNode) =>
  container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
const type = async (input: HTMLInputElement, text: string) => {
  input.value = text
  input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  await settle()
}
const key = async (input: HTMLElement, name: string) => {
  input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
  await settle()
}
const Slots = (props: { length: number }) => (
  <For each={Array.from({ length: props.length })}>{() => <OTPField.Input />}</For>
)

describe('OTPField idioms', () => {
  it('fills the slots while typing, moving focus, and reports the value with its reason', async () => {
    const onValueChange = vi.fn()
    const onValueComplete = vi.fn()
    const { container } = render(() => (
      <OTPField.Root length={4} onValueChange={onValueChange} onValueComplete={onValueComplete}>
        <Slots length={4} />
      </OTPField.Root>
    ))
    await settle()
    const slots = slotsOf(container)
    expect(slots).toHaveLength(4)
    slots[0].focus()
    await type(slots[0], '1')
    expect(slots[0].value).toBe('1')
    expect(document.activeElement).toBe(slots[1])
    expect(onValueChange.mock.lastCall![0]).toBe('1')
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-change')
    await type(slots[1], '2')
    await type(slots[2], '3')
    expect(onValueComplete).not.toHaveBeenCalled()
    await type(slots[3], '4')
    expect(slots.map((slot) => slot.value)).toEqual(['1', '2', '3', '4'])
    expect(hiddenOf(container).value).toBe('1234')
    expect(onValueComplete).toHaveBeenCalledTimes(1)
    expect(onValueComplete.mock.lastCall![0]).toBe('1234')
    expect(container.firstElementChild!.hasAttribute('data-complete')).toBe(true)
  })

  it('takes defaultValue, a controlled value, and a canceled change', async () => {
    const [value, setValue] = createSignal('12')
    const { container } = render(() => (
      <>
        <OTPField.Root length={3} defaultValue="9">
          <Slots length={3} />
        </OTPField.Root>
        <OTPField.Root length={3} value={value()}>
          <Slots length={3} />
        </OTPField.Root>
        <OTPField.Root length={3} onValueChange={(_, details) => details.cancel()}>
          <Slots length={3} />
        </OTPField.Root>
      </>
    ))
    await settle()
    const slots = slotsOf(container)
    expect(slots.slice(0, 3).map((slot) => slot.value)).toEqual(['9', '', ''])
    expect(slots.slice(3, 6).map((slot) => slot.value)).toEqual(['1', '2', ''])
    slots[5 - 2].focus()
    await type(slots[5], '7')
    expect(slots[5].value).toBe('')
    slots[6].focus()
    await type(slots[6], '5')
    expect(slots[6].value).toBe('')
    setValue('345')
    await settle()
    expect(slots.slice(3, 6).map((slot) => slot.value)).toEqual(['3', '4', '5'])
  })

  it('rejects characters that fail validationType, and reports them as invalid', async () => {
    const onValueInvalid = vi.fn()
    const { container } = render(() => (
      <OTPField.Root length={3} validationType="numeric" onValueInvalid={onValueInvalid}>
        <Slots length={3} />
      </OTPField.Root>
    ))
    await settle()
    const slots = slotsOf(container)
    slots[0].focus()
    await type(slots[0], 'a')
    expect(slots[0].value).toBe('')
    expect(onValueInvalid).toHaveBeenCalledTimes(1)
    expect(onValueInvalid.mock.lastCall![0]).toBe('a')
    expect(slots[0].getAttribute('inputmode')).toBe('numeric')
    await type(slots[0], '5')
    expect(slots[0].value).toBe('5')
  })

  it('spreads a pasted value over the slots, normalized', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <OTPField.Root
        length={4}
        validationType="alphanumeric"
        normalizeValue={(text) => text.toUpperCase()}
        onValueChange={onValueChange}
      >
        <Slots length={4} />
      </OTPField.Root>
    ))
    await settle()
    const slots = slotsOf(container)
    slots[0].focus()
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    ;(paste as unknown as { clipboardData: unknown }).clipboardData = { getData: () => 'ab12' }
    slots[0].dispatchEvent(paste)
    await settle()
    expect(slots.map((slot) => slot.value)).toEqual(['A', 'B', '1', '2'])
    expect(onValueChange.mock.lastCall![1].reason).toBe('input-paste')
  })

  it('clears with Backspace, moving back, and moves with the arrow keys', async () => {
    const { container } = render(() => (
      <OTPField.Root length={3} defaultValue="12">
        <Slots length={3} />
      </OTPField.Root>
    ))
    await settle()
    const slots = slotsOf(container)
    slots[1].focus()
    await key(slots[1], 'ArrowLeft')
    expect(document.activeElement).toBe(slots[0])
    await key(slots[0], 'ArrowRight')
    expect(document.activeElement).toBe(slots[1])
    await key(slots[1], 'Backspace')
    expect(slots[1].value).toBe('')
    expect(slots[0].value).toBe('1')
    slots[1].focus()
    await key(slots[1], 'Backspace')
    expect(document.activeElement).toBe(slots[0])
  })

  it('exposes the root and slot attributes: group role, autocomplete, roving tab stop and mask', async () => {
    const { container } = render(() => (
      <OTPField.Root length={3} mask autoComplete="one-time-code" defaultValue="1" name="otp">
        <Slots length={3} />
      </OTPField.Root>
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    expect(root.getAttribute('role')).toBe('group')
    const slots = slotsOf(container)
    expect(slots.every((slot) => slot.type === 'password')).toBe(true)
    expect(slots[0].getAttribute('autocomplete')).toBe('one-time-code')
    expect(slots[1].getAttribute('autocomplete')).toBe('off')
    expect(slots[0].maxLength).toBe(3)
    expect(slots.map((slot) => slot.getAttribute('tabindex'))).toEqual(['-1', '0', '-1'])
    expect(hiddenOf(container).name).toBe('otp')
    expect(hiddenOf(container).value).toBe('1')
  })

  it('exposes disabled, readOnly and required, and ignores typing while disabled or read-only', async () => {
    const { container } = render(() => (
      <>
        <OTPField.Root length={2} disabled>
          <Slots length={2} />
        </OTPField.Root>
        <OTPField.Root length={2} readOnly>
          <Slots length={2} />
        </OTPField.Root>
        <OTPField.Root length={2} required>
          <Slots length={2} />
        </OTPField.Root>
      </>
    ))
    await settle()
    const slots = slotsOf(container)
    expect(slots[0].disabled).toBe(true)
    expect(slots[0].hasAttribute('data-disabled')).toBe(true)
    expect(slots[2].readOnly).toBe(true)
    expect(slots[2].hasAttribute('data-readonly')).toBe(true)
    expect(slots[4].required).toBe(true)
    expect(slots[4].hasAttribute('data-required')).toBe(true)
    slots[2].focus()
    await type(slots[2], '1')
    expect(slots[2].value).toBe('')
  })

  it('submits the hidden input value and name with a native form, and takes id and form', async () => {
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
        <OTPField.Root length={2} id="code" name="otp" defaultValue="42">
          <Slots length={2} />
        </OTPField.Root>
        <button type="submit" />
      </form>
    ))
    await settle()
    expect(slotsOf(container)[0].id).toBe('code')
    expect(slotsOf(container)[1].id).toBe('code-2')
    ;(container.querySelector('button[type="submit"]') as HTMLButtonElement).click()
    await settle()
    expect(submitted).toEqual([['otp', '42']])
  })

  it('works with a Field: the label names the first input, and focus and touch reach the Field', async () => {
    const { container } = render(() => (
      <Field.Root name="code">
        <Field.Label>Code</Field.Label>
        <OTPField.Root length={2}>
          <Slots length={2} />
        </OTPField.Root>
        <Field.Description>Six digits</Field.Description>
      </Field.Root>
    ))
    await settle()
    const fieldRoot = container.firstElementChild as HTMLElement
    const slots = slotsOf(container)
    const label = container.querySelector('label')!
    expect(label.getAttribute('for')).toBe(slots[0].id)
    expect(slots[0].getAttribute('aria-labelledby')).toBe(label.id)
    expect(container.querySelector('[role="group"]')!.getAttribute('aria-describedby')).toBe(
      container.querySelector('p')!.id,
    )
    slots[0].focus()
    await settle()
    expect(fieldRoot.hasAttribute('data-focused')).toBe(true)
    await type(slots[0], '1')
    expect(fieldRoot.hasAttribute('data-filled')).toBe(true)
    expect(fieldRoot.hasAttribute('data-dirty')).toBe(true)
    slots[1].focus()
    await settle()
    expect(fieldRoot.hasAttribute('data-focused')).toBe(true)
    slots[1].blur()
    slots[1].dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await settle()
    expect(fieldRoot.hasAttribute('data-touched')).toBe(true)
    expect(fieldRoot.hasAttribute('data-focused')).toBe(false)
  })

  it('takes render, ref and class and style as functions of the state on the root and a slot', async () => {
    let root: HTMLElement | null = null
    let first: HTMLElement | null = null
    const { container } = render(() => (
      <OTPField.Root
        length={2}
        ref={(element: HTMLElement) => {
          root = element
        }}
        className={(state) => (state.complete ? 'done' : 'todo')}
        style={(state) => ({ color: state.complete ? 'red' : 'blue' })}
      >
        <OTPField.Input
          ref={(element: HTMLElement) => {
            first = element
          }}
          className={(state) => (state.filled ? 'on' : 'off')}
          render={(props) => <input {...props} data-custom="" />}
        />
        <OTPField.Input />
      </OTPField.Root>
    ))
    await settle()
    const element = container.firstElementChild as HTMLElement
    const slots = slotsOf(container)
    expect(root).toBe(element)
    expect(first).toBe(slots[0])
    expect(slots[0].hasAttribute('data-custom')).toBe(true)
    expect(element.className).toBe('todo')
    expect(slots[0].className).toBe('off')
    slots[0].focus()
    await type(slots[0], '1')
    await type(slots[1], '2')
    expect(element.className).toBe('done')
    expect(element.style.color).toBe('red')
    expect(slots[0].className).toBe('on')
  })

  it('follows a changed length', async () => {
    const [length, setLength] = createSignal(2)
    const { container } = render(() => (
      <OTPField.Root length={length()} defaultValue="12">
        <Slots length={length()} />
      </OTPField.Root>
    ))
    await settle()
    expect(slotsOf(container)).toHaveLength(2)
    setLength(3)
    await settle()
    const slots = slotsOf(container)
    expect(slots).toHaveLength(3)
    expect(slots.map((slot) => slot.value)).toEqual(['1', '2', ''])
  })
})
