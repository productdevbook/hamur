import { afterEach, describe, expect, it } from 'vitest'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from '../../angular/input-otp/input-otp.ts'
import * as styles from '../../styles/input-otp.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot]

const example = (attributes = '') => `
  <div uiInputOTP [length]="6" [class]="'mt-7'"${attributes}>
    <div uiInputOTPGroup>
      <input uiInputOTPSlot />
      <input uiInputOTPSlot />
      <input uiInputOTPSlot />
    </div>
    <div uiInputOTPSeparator></div>
    <div uiInputOTPGroup>
      <input uiInputOTPSlot />
      <input uiInputOTPSlot />
      <input uiInputOTPSlot />
    </div>
  </div>`

function slots() {
  return [...document.querySelectorAll<HTMLInputElement>('[data-slot="input-otp-slot"]')]
}

// A typed character: the input listens for `input` after the value changed.
function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(
    new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }),
  )
}

async function interact(action: () => void) {
  action()
  await flush()
}

describe('Input OTP', () => {
  it('renders the Base UI root with one input per slot, groups and the separator', async () => {
    await renderTemplate(parts, example())
    const root = slot('input-otp')!
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('spellcheck')).toBe('false')
    expect(classes(root)).toEqual(classesOf(cn(styles.inputOtpClassName, 'mt-7')))
    expect(slots()).toHaveLength(6)
    for (const input of slots()) {
      expect(input.tagName).toBe('INPUT')
      expect(classes(input)).toEqual(classesOf(styles.inputOtpSlotClassName))
    }
    const groups = document.querySelectorAll('[data-slot="input-otp-group"]')
    expect(groups).toHaveLength(2)
    expect(classes(groups[0])).toEqual(classesOf(styles.inputOtpGroupClassName))
    const separator = slot('input-otp-separator')!
    expect(separator.getAttribute('role')).toBe('separator')
    expect(classes(separator)).toEqual(classesOf(styles.inputOtpSeparatorClassName))
    expect(separator.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('fills the slots in order as the user types, moving focus to the next slot', async () => {
    await renderTemplate(parts, example())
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
    await renderTemplate(parts, example())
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
    await renderTemplate(parts, example(' disabled'))
    expect(slots().every((input) => input.disabled)).toBe(true)
    expect(slot('input-otp')!.hasAttribute('data-disabled')).toBe(true)
  })

  itRendersParts([
    {
      name: 'InputOTP',
      imports: parts,
      template: `<div uiInputOTP [length]="1" class="mt-7"><input uiInputOTPSlot /></div>`,
      slot: 'input-otp',
      tag: 'div',
      className: styles.inputOtpClassName,
    },
    {
      name: 'InputOTPGroup',
      imports: parts,
      template: `<div uiInputOTPGroup class="mt-7"></div>`,
      slot: 'input-otp-group',
      tag: 'div',
      className: styles.inputOtpGroupClassName,
    },
    {
      name: 'InputOTPSlot',
      imports: parts,
      template: `<div uiInputOTP [length]="1"><input uiInputOTPSlot class="mt-7" /></div>`,
      slot: 'input-otp-slot',
      tag: 'input',
      className: styles.inputOtpSlotClassName,
    },
    {
      name: 'InputOTPSeparator',
      imports: parts,
      template: `<div uiInputOTP [length]="1"><div uiInputOTPSeparator class="mt-7"></div></div>`,
      slot: 'input-otp-separator',
      tag: 'div',
      className: styles.inputOtpSeparatorClassName,
    },
  ])
})
