import { afterEach, describe, expect, it } from 'vitest'
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '../../solid/input-otp.tsx'
import * as styles from '../../styles/input-otp.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { disabled?: boolean }) {
  return (
    <InputOTP length={6} disabled={props.disabled} class="mt-7">
      <InputOTPGroup>
        <InputOTPSlot />
        <InputOTPSlot />
        <InputOTPSlot />
      </InputOTPGroup>
      <InputOTPSeparator />
      <InputOTPGroup>
        <InputOTPSlot />
        <InputOTPSlot />
        <InputOTPSlot />
      </InputOTPGroup>
    </InputOTP>
  )
}

function slots() {
  return [...document.querySelectorAll<HTMLInputElement>('[data-slot="input-otp-slot"]')]
}

// A typed character: the input's value is set, then `input` is dispatched.
function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(
    new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }),
  )
}

describe('Input OTP', () => {
  it('renders the Base UI root with one input per slot, groups and the separator', async () => {
    await render(() => <Example />)
    const root = slot('input-otp')!
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('class')).toBe(cn(styles.inputOtpClassName, 'mt-7'))
    expect(root.getAttribute('spellcheck')).toBe('false')
    expect(slots()).toHaveLength(6)
    for (const input of slots()) {
      expect(input.tagName).toBe('INPUT')
      expect(input.getAttribute('class')).toBe(styles.inputOtpSlotClassName)
    }
    const groups = document.querySelectorAll('[data-slot="input-otp-group"]')
    expect(groups).toHaveLength(2)
    expect(groups[0].getAttribute('class')).toBe(styles.inputOtpGroupClassName)
    const separator = slot('input-otp-separator')!
    expect(separator.getAttribute('role')).toBe('separator')
    expect(separator.getAttribute('class')).toBe(styles.inputOtpSeparatorClassName)
    expect(separator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('fills the slots in order as the user types, moving focus to the next slot', async () => {
    await render(() => <Example />)
    const [first, second] = slots()
    await interact(() => first.focus())
    expect(document.activeElement).toBe(first)
    expect(slots().map((input) => input.value)).toEqual(['', '', '', '', '', ''])

    await interact(() => type(first, '1'))
    expect(document.activeElement).toBe(second)
    await interact(() => type(second, '2'))
    expect(slots().map((input) => input.value)).toEqual(['1', '2', '', '', '', ''])
    expect(slots()[0].hasAttribute('data-filled')).toBe(true)
    expect(slots()[2].hasAttribute('data-filled')).toBe(false)
  })

  it('marks the root data-complete once every slot is filled', async () => {
    await render(() => <Example />)
    expect(slot('input-otp')!.hasAttribute('data-complete')).toBe(false)
    for (const [index, digit] of ['1', '2', '3', '4', '5', '6'].entries()) {
      await interact(() => type(slots()[index], digit))
    }
    expect(
      slots()
        .map((input) => input.value)
        .join(''),
    ).toBe('123456')
    expect(slot('input-otp')!.hasAttribute('data-complete')).toBe(true)
  })

  it('disables every slot when disabled', async () => {
    await render(() => <Example disabled />)
    expect(slots().every((input) => input.disabled)).toBe(true)
    expect(slot('input-otp')!.hasAttribute('data-disabled')).toBe(true)
  })

  itRendersParts([
    {
      name: 'InputOTPGroup',
      Component: InputOTPGroup,
      slot: 'input-otp-group',
      tag: 'div',
      className: styles.inputOtpGroupClassName,
    },
    {
      name: 'InputOTPSlot',
      Component: InputOTPSlot,
      wrap: (child) => <InputOTP length={1}>{child()}</InputOTP>,
      slot: 'input-otp-slot',
      tag: 'input',
      className: styles.inputOtpSlotClassName,
    },
    {
      name: 'InputOTPSeparator',
      Component: InputOTPSeparator,
      wrap: (child) => <InputOTP length={1}>{child()}</InputOTP>,
      slot: 'input-otp-separator',
      tag: 'div',
      className: styles.inputOtpSeparatorClassName,
    },
  ])
})
