// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
  StepperValue,
} from '../../angular/stepper/stepper.ts'
import * as styles from '../../styles/stepper.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

@Component({
  imports: [
    Stepper,
    StepperDescription,
    StepperIndicator,
    StepperItem,
    StepperList,
    StepperNext,
    StepperPanel,
    StepperPrevious,
    StepperSeparator,
    StepperTitle,
    StepperTrigger,
    StepperValue,
  ],
  template: `
    <div uiStepper class="mt-7" defaultValue="address">
      <ol uiStepperList aria-label="Checkout">
        @for (step of steps; track step.value; let last = $last) {
          <li uiStepperItem [value]="step.value" [invalid]="step.invalid">
            <button uiStepperTrigger>
              <span uiStepperIndicator></span>
              <span uiStepperTitle>{{ step.title }}</span>
              @if (step.description) {
                <span uiStepperDescription>{{ step.description }}</span>
              }
            </button>
            @if (!last) {
              <div uiStepperSeparator></div>
            }
          </li>
        }
      </ol>
      @for (step of steps; track step.value) {
        <div uiStepperPanel [value]="step.value">{{ step.title }} form</div>
      }
      <button uiStepperPrevious>Back</button>
      <span uiStepperValue></span>
      <button uiStepperNext>Continue</button>
    </div>
  `,
})
class Example {
  readonly steps: { value: string; title: string; description?: string; invalid?: boolean }[] = [
    { value: 'address', title: 'Address', description: 'Where to ship' },
    { value: 'shipping', title: 'Shipping' },
    { value: 'payment', title: 'Payment', invalid: true },
  ]
}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('Stepper', () => {
  it('renders every part with its classes and roles', async () => {
    await render(Example)
    await flush()
    expect(classes(slot('stepper')!)).toEqual(classesOf(cn(styles.stepperClassName, 'mt-7')))
    expect(slot('stepper')!.getAttribute('data-orientation')).toBe('horizontal')
    expect(slot('stepper-list')!.tagName).toBe('OL')
    expect(classes(slot('stepper-list')!)).toEqual(classesOf(styles.stepperListClassName))
    const [item] = all('stepper-item')
    expect(item.tagName).toBe('LI')
    expect(classes(item)).toEqual(classesOf(styles.stepperItemClassName))
    const [trigger] = all('stepper-trigger')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-current')).toBe('step')
    expect(classes(trigger)).toEqual(classesOf(styles.stepperTriggerClassName))
    expect(trigger.getAttribute('aria-labelledby')).toBe(slot('stepper-title')!.id)
    expect(trigger.getAttribute('aria-describedby')).toBe(slot('stepper-description')!.id)
    expect(classes(slot('stepper-title')!)).toEqual(classesOf(styles.stepperTitleClassName))
    expect(classes(slot('stepper-description')!)).toEqual(
      classesOf(styles.stepperDescriptionClassName),
    )
    expect(classes(slot('stepper-separator')!)).toEqual(classesOf(styles.stepperSeparatorClassName))
    expect(slot('stepper-separator')!.getAttribute('aria-hidden')).toBe('true')
    const [panel] = all('stepper-panel')
    expect(panel.getAttribute('role')).toBe('group')
    expect(classes(panel)).toEqual(classesOf(styles.stepperPanelClassName))
    expect(classes(slot('stepper-value')!)).toEqual(classesOf(styles.stepperValueClassName))
    expect(slot('stepper-value')!.textContent).toBe('Step 1 of 3')
  })

  it('draws the number, the check and the X in the indicator', async () => {
    await render(Example)
    await flush()
    const [address, , payment] = all('stepper-indicator')
    expect(classes(address)).toEqual(classesOf(styles.stepperIndicatorClassName))
    expect(address.getAttribute('aria-hidden')).toBe('true')
    expect(classes(address.querySelector('span')!)).toEqual(
      classesOf(styles.stepperIndicatorNumberClassName),
    )
    const [check, error] = address.querySelectorAll('svg')
    expect(classes(check)).toEqual(classesOf(styles.stepperIndicatorCheckClassName))
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(classes(error)).toEqual(classesOf(styles.stepperIndicatorErrorClassName))
    expect([...error.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual([
      'M18 6 6 18',
      'm6 6 12 12',
    ])
    expect(address.hasAttribute('data-current')).toBe(true)
    expect(address.hasAttribute('data-completed')).toBe(false)
    expect(payment.hasAttribute('data-invalid')).toBe(true)
    slot('stepper-next')!.click()
    await flush()
    expect(address.hasAttribute('data-completed')).toBe(true)
    expect(address.hasAttribute('data-current')).toBe(false)
  })

  it('draws Previous and Next as buttons that move between steps', async () => {
    await render(Example)
    await flush()
    const previous = slot('stepper-previous')!
    const next = slot('stepper-next')!
    expect(classes(previous)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'outline', size: 'default' }),
          styles.stepperNavigationClassName,
        ),
      ),
    )
    expect(classes(next)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'default', size: 'default' }),
          styles.stepperNavigationClassName,
        ),
      ),
    )
    expect(previous.getAttribute('type')).toBe('button')
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    expect(previous.hasAttribute('data-disabled')).toBe(true)
    next.click()
    await flush()
    expect(all('stepper-trigger')[1].getAttribute('aria-current')).toBe('step')
    expect(slot('stepper-value')!.textContent).toBe('Step 2 of 3')
    expect(previous.hasAttribute('aria-disabled')).toBe(false)
    expect(all('stepper-separator')[0].hasAttribute('data-completed')).toBe(true)
  })
})
