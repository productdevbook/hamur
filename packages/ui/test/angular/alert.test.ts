import { afterEach, describe, expect, it } from 'vitest'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '../../angular/alert/alert.ts'
import * as styles from '../../styles/alert.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Alert', () => {
  itRendersParts([
    {
      name: 'Alert',
      imports: [Alert],
      template: `<div uiAlert class="mt-7"></div>`,
      slot: 'alert',
      tag: 'div',
      className: cn(styles.alertVariants()),
    },
    {
      name: 'AlertTitle',
      imports: [AlertTitle],
      template: `<div uiAlertTitle class="mt-7"></div>`,
      slot: 'alert-title',
      tag: 'div',
      className: styles.alertTitleClassName,
    },
    {
      name: 'AlertDescription',
      imports: [AlertDescription],
      template: `<div uiAlertDescription class="mt-7"></div>`,
      slot: 'alert-description',
      tag: 'div',
      className: styles.alertDescriptionClassName,
    },
    {
      name: 'AlertAction',
      imports: [AlertAction],
      template: `<div uiAlertAction class="mt-7"></div>`,
      slot: 'alert-action',
      tag: 'div',
      className: styles.alertActionClassName,
    },
  ])

  it('has role="alert"', async () => {
    await renderTemplate([Alert], `<div uiAlert></div>`)
    expect(slot('alert')!.getAttribute('role')).toBe('alert')
  })

  it.each([
    { variant: 'default' as const, marker: 'text-card-foreground' },
    { variant: 'destructive' as const, marker: 'text-destructive' },
  ])('variant="$variant" adds $marker', async ({ variant, marker }) => {
    await renderTemplate([Alert], `<div uiAlert [variant]="'${variant}'"></div>`)
    const alert = slot('alert')!
    expect(classes(alert)).toEqual(classesOf(cn(styles.alertVariants({ variant }))))
    expect(alert.classList).toContain(marker)
  })
})
