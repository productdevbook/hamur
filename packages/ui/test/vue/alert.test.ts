import { h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/alert.ts'
import { cn } from '../../styles/utils.ts'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '../../vue/alert'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

describe('Alert', () => {
  itRendersParts([
    {
      name: 'Alert',
      Component: Alert,
      slot: 'alert',
      tag: 'div',
      className: cn(styles.alertVariants()),
    },
    {
      name: 'AlertTitle',
      Component: AlertTitle,
      slot: 'alert-title',
      tag: 'div',
      className: styles.alertTitleClassName,
    },
    {
      name: 'AlertDescription',
      Component: AlertDescription,
      slot: 'alert-description',
      tag: 'div',
      className: styles.alertDescriptionClassName,
    },
    {
      name: 'AlertAction',
      Component: AlertAction,
      slot: 'alert-action',
      tag: 'div',
      className: styles.alertActionClassName,
    },
  ])

  it('has role="alert"', async () => {
    await render(() => h(Alert))
    expect(slot('alert')!.getAttribute('role')).toBe('alert')
  })

  it.each([
    { variant: 'default' as const, marker: 'text-card-foreground' },
    { variant: 'destructive' as const, marker: 'text-destructive' },
  ])('variant="$variant" adds $marker', async ({ variant, marker }) => {
    await render(() => h(Alert, { variant }))
    const alert = slot('alert')!
    expect(alert.className).toBe(cn(styles.alertVariants({ variant })))
    expect(alert.classList).toContain(marker)
  })
})
