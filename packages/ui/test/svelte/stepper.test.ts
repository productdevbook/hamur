import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../svelte/button'
import * as styles from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'
import StepperFixture from './fixtures/StepperFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('Stepper', () => {
  it('renders every part with its classes and roles', async () => {
    await mount(StepperFixture, { class: 'mt-7' })
    expect(slot('stepper')!.getAttribute('class')).toBe(cn(styles.stepperClassName, 'mt-7'))
    expect(slot('stepper')!.getAttribute('data-orientation')).toBe('horizontal')
    expect(slot('stepper-list')!.tagName).toBe('OL')
    expect(slot('stepper-list')!.getAttribute('class')).toBe(styles.stepperListClassName)
    const [item] = all('stepper-item')
    expect(item.tagName).toBe('LI')
    expect(item.getAttribute('class')).toBe(styles.stepperItemClassName)
    const [trigger] = all('stepper-trigger')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-current')).toBe('step')
    expect(trigger.getAttribute('class')).toBe(styles.stepperTriggerClassName)
    expect(trigger.getAttribute('aria-labelledby')).toBe(slot('stepper-title')!.id)
    expect(trigger.getAttribute('aria-describedby')).toBe(slot('stepper-description')!.id)
    expect(slot('stepper-title')!.getAttribute('class')).toBe(styles.stepperTitleClassName)
    expect(slot('stepper-description')!.getAttribute('class')).toBe(
      styles.stepperDescriptionClassName,
    )
    expect(slot('stepper-separator')!.getAttribute('class')).toBe(styles.stepperSeparatorClassName)
    expect(slot('stepper-separator')!.getAttribute('aria-hidden')).toBe('true')
    const [panel] = all('stepper-panel')
    expect(panel.getAttribute('role')).toBe('group')
    expect(panel.getAttribute('class')).toBe(styles.stepperPanelClassName)
    expect(slot('stepper-value')!.getAttribute('class')).toBe(styles.stepperValueClassName)
    expect(slot('stepper-value')!.textContent).toBe('Step 1 of 3')
  })

  it('draws the number, the check and the X in the indicator', async () => {
    await mount(StepperFixture, { class: 'mt-7' })
    const [address, , payment] = all('stepper-indicator')
    expect(address.getAttribute('class')).toBe(styles.stepperIndicatorClassName)
    expect(address.getAttribute('aria-hidden')).toBe('true')
    expect(address.querySelector('span')!.getAttribute('class')).toBe(
      styles.stepperIndicatorNumberClassName,
    )
    const [check, error] = address.querySelectorAll('svg')
    expect(check.getAttribute('class')).toBe(styles.stepperIndicatorCheckClassName)
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(error.getAttribute('class')).toBe(styles.stepperIndicatorErrorClassName)
    expect([...error.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual([
      'M18 6 6 18',
      'm6 6 12 12',
    ])
    expect(address.hasAttribute('data-current')).toBe(true)
    expect(address.hasAttribute('data-completed')).toBe(false)
    expect(payment.hasAttribute('data-invalid')).toBe(true)
    await interact(() => slot('stepper-next')!.click())
    expect(address.hasAttribute('data-completed')).toBe(true)
    expect(address.hasAttribute('data-current')).toBe(false)
  })

  it('draws Previous and Next as buttons that move between steps', async () => {
    await mount(StepperFixture, { class: 'mt-7' })
    const previous = slot('stepper-previous')!
    const next = slot('stepper-next')!
    expect(previous.getAttribute('class')).toBe(
      cn(
        buttonVariants({ variant: 'outline', size: 'default' }),
        styles.stepperNavigationClassName,
      ),
    )
    expect(next.getAttribute('class')).toBe(
      cn(
        buttonVariants({ variant: 'default', size: 'default' }),
        styles.stepperNavigationClassName,
      ),
    )
    expect(previous.getAttribute('type')).toBe('button')
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(previous.hasAttribute('data-disabled')).toBe(true)
    await interact(() => next.click())
    expect(all('stepper-trigger')[1].getAttribute('aria-current')).toBe('step')
    expect(slot('stepper-value')!.textContent).toBe('Step 2 of 3')
    expect(previous.hasAttribute('aria-disabled')).toBe(false)
    expect(all('stepper-separator')[0].hasAttribute('data-completed')).toBe(true)
  })
})
