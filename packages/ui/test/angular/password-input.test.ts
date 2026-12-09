// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  PasswordInput,
  PasswordInputIndicator,
  PasswordInputInput,
  PasswordInputToggle,
} from '../../angular/password-input/password-input.ts'
import * as styles from '../../styles/password-input.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

@Component({
  imports: [PasswordInput, PasswordInputInput, PasswordInputToggle],
  template: `
    <div uiPasswordInput class="mt-7">
      <input uiPasswordInputInput aria-label="Password" />
      <button uiPasswordInputToggle></button>
    </div>
  `,
})
class Example {}

@Component({
  imports: [PasswordInput, PasswordInputIndicator, PasswordInputInput, PasswordInputToggle],
  template: `
    <div uiPasswordInput>
      <input uiPasswordInputInput aria-label="Password" />
      <button uiPasswordInputToggle><span uiPasswordInputIndicator>Show</span></button>
    </div>
  `,
})
class Custom {}

describe('PasswordInput', () => {
  it('renders every part with its classes', async () => {
    await render(Example)
    await flush()
    expect(classes(slot('password-input')!)).toEqual(
      classesOf(cn(styles.passwordInputClassName, 'mt-7')),
    )
    const input = slot('password-input-input')!
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('type')).toBe('password')
    expect(classes(input)).toEqual(classesOf(styles.passwordInputInputClassName))
    expect(classes(input)).toContain('pe-10')
    expect(classes(input)).toContain('[&::-ms-reveal]:hidden')
    const toggle = slot('password-input-toggle')!
    expect(toggle.getAttribute('type')).toBe('button')
    expect(classes(toggle)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
          styles.passwordInputToggleClassName,
        ),
      ),
    )
    expect(classes(toggle)).toContain('size-6')
    expect(classes(slot('password-input-indicator')!)).toEqual(
      classesOf(styles.passwordInputIndicatorClassName),
    )
  })

  it('draws the Eye and the EyeOff in the indicator', async () => {
    await render(Example)
    await flush()
    const indicator = slot('password-input-indicator')!
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    const [eye, eyeOff] = indicator.querySelectorAll('svg')
    expect(classes(eye)).toEqual(classesOf(styles.passwordInputIndicatorEyeClassName))
    expect(eye.getAttribute('aria-hidden')).toBe('true')
    expect(eye.querySelector('circle')!.getAttribute('r')).toBe('3')
    expect(classes(eyeOff)).toEqual(classesOf(styles.passwordInputIndicatorEyeOffClassName))
    expect(eyeOff.querySelector('path:last-of-type')!.getAttribute('d')).toBe('m2 2 20 20')
  })

  it('shows the password and marks the parts visible on a Toggle press', async () => {
    await render(Example)
    await flush()
    const input = slot('password-input-input')!
    const toggle = slot('password-input-toggle')!
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    expect(input.hasAttribute('data-visible')).toBe(false)
    expect(slot('password-input-indicator')!.hasAttribute('data-visible')).toBe(false)
    toggle.click()
    await flush()
    expect(input.getAttribute('type')).toBe('text')
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(input.hasAttribute('data-visible')).toBe(true)
    expect(slot('password-input-indicator')!.hasAttribute('data-visible')).toBe(true)
  })

  it('renders the content it is given in place of the icons', async () => {
    await render(Custom)
    await flush()
    expect(slot('password-input-indicator')!.textContent).toBe('Show')
    expect(slot('password-input-indicator')!.querySelector('svg')).toBeNull()
  })
})
