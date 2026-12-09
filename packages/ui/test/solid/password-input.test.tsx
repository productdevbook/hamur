import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
import {
  PasswordInput,
  PasswordInputIndicator,
  PasswordInputInput,
  PasswordInputToggle,
} from '../../solid/password-input.tsx'
import * as styles from '../../styles/password-input.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example() {
  return (
    <PasswordInput class="mt-7">
      <PasswordInputInput aria-label="Password" />
      <PasswordInputToggle />
    </PasswordInput>
  )
}

describe('PasswordInput', () => {
  it('renders every part with its classes', async () => {
    await render(() => <Example />)
    expect(slot('password-input')!.getAttribute('class')).toBe(
      cn(styles.passwordInputClassName, 'mt-7'),
    )
    const input = slot('password-input-input')!
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('type')).toBe('password')
    expect(input.getAttribute('class')).toBe(styles.passwordInputInputClassName)
    expect(input.getAttribute('class')).toContain('pe-10')
    expect(input.getAttribute('class')).toContain('[&::-ms-reveal]:hidden')
    const toggle = slot('password-input-toggle')!
    expect(toggle.getAttribute('type')).toBe('button')
    expect(toggle.getAttribute('class')).toBe(
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        styles.passwordInputToggleClassName,
      ),
    )
    expect(toggle.getAttribute('class')).toContain('size-6')
    expect(slot('password-input-indicator')!.getAttribute('class')).toBe(
      styles.passwordInputIndicatorClassName,
    )
  })

  it('draws the Eye and the EyeOff in the indicator', async () => {
    await render(() => <Example />)
    const indicator = slot('password-input-indicator')!
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    const [eye, eyeOff] = indicator.querySelectorAll('svg')
    expect(eye.getAttribute('class')).toBe(styles.passwordInputIndicatorEyeClassName)
    expect(eye.getAttribute('aria-hidden')).toBe('true')
    expect(eye.querySelector('circle')!.getAttribute('r')).toBe('3')
    expect(eyeOff.getAttribute('class')).toBe(styles.passwordInputIndicatorEyeOffClassName)
    expect(eyeOff.querySelector('path:last-of-type')!.getAttribute('d')).toBe('m2 2 20 20')
  })

  it('shows the password and marks the parts visible on a Toggle press', async () => {
    await render(() => <Example />)
    const input = slot('password-input-input')!
    const toggle = slot('password-input-toggle')!
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(input.hasAttribute('data-visible')).toBe(false)
    expect(slot('password-input-indicator')!.hasAttribute('data-visible')).toBe(false)
    await interact(() => toggle.click())
    expect(input.getAttribute('type')).toBe('text')
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(input.hasAttribute('data-visible')).toBe(true)
    expect(slot('password-input-indicator')!.hasAttribute('data-visible')).toBe(true)
  })

  it('renders the content it is given in place of the icons', async () => {
    await render(() => (
      <PasswordInput>
        <PasswordInputInput aria-label="Password" />
        <PasswordInputToggle>
          <PasswordInputIndicator>Show</PasswordInputIndicator>
        </PasswordInputToggle>
      </PasswordInput>
    ))
    expect(slot('password-input-indicator')!.textContent).toBe('Show')
    expect(slot('password-input-indicator')!.querySelector('svg')).toBeNull()
  })
})
