import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'
import AlertDialogFixture from './fixtures/AlertDialogFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

async function open(size?: 'default' | 'sm') {
  await mount(AlertDialogFixture, { size })
  const trigger = slot('alert-dialog-trigger')!
  await interact(() => trigger.click())
  return trigger
}

describe('AlertDialog', () => {
  it('opens from the trigger as an alertdialog with data-open, its overlay and data-size', async () => {
    await mount(AlertDialogFixture)
    expect(slot('alert-dialog-content')).toBe(null)
    await interact(() => slot('alert-dialog-trigger')!.click())
    const content = slot('alert-dialog-content')!
    expect(content.getAttribute('role')).toBe('alertdialog')
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-size')).toBe('default')
    expect(content.getAttribute('class')).toBe(cn(styles.alertDialogContentClassName, 'mt-7'))
    expect(slot('alert-dialog-portal')!.contains(content)).toBe(true)
    const overlay = slot('alert-dialog-overlay')!
    expect(overlay.hasAttribute('data-open')).toBe(true)
    expect(overlay.getAttribute('class')).toBe(styles.alertDialogOverlayClassName)
  })

  it('writes size="sm" as data-size, which the footer grid keys on', async () => {
    await open('sm')
    expect(slot('alert-dialog-content')!.getAttribute('data-size')).toBe('sm')
  })

  it('closes from AlertDialogCancel, an outline Button', async () => {
    const trigger = await open()
    const cancel = slot('alert-dialog-cancel')!
    expect(cancel.tagName).toBe('BUTTON')
    expect(cancel.textContent).toBe('Cancel')
    expect(cancel.getAttribute('class')).toBe(cn(buttonVariants({ variant: 'outline' })))
    await interact(() => cancel.click())
    expect(slot('alert-dialog-content')).toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('renders AlertDialogAction as a default Button with its data-slot', async () => {
    await open()
    const action = slot('alert-dialog-action')!
    expect(action.tagName).toBe('BUTTON')
    expect(action.getAttribute('class')).toBe(cn(buttonVariants()))
  })

  it('links the title and description to the popup', async () => {
    await open()
    const content = slot('alert-dialog-content')!
    expect(content.getAttribute('aria-labelledby')).toBe(slot('alert-dialog-title')!.id)
    expect(content.getAttribute('aria-describedby')).toBe(slot('alert-dialog-description')!.id)
  })

  it.each([
    { slot: 'alert-dialog-header', tag: 'div', className: styles.alertDialogHeaderClassName },
    { slot: 'alert-dialog-footer', tag: 'div', className: styles.alertDialogFooterClassName },
    { slot: 'alert-dialog-media', tag: 'div', className: styles.alertDialogMediaClassName },
    { slot: 'alert-dialog-title', tag: 'h2', className: styles.alertDialogTitleClassName },
    {
      slot: 'alert-dialog-description',
      tag: 'p',
      className: styles.alertDialogDescriptionClassName,
    },
  ])('renders <$tag data-slot="$slot"> with its classes and class last', async (row) => {
    await mount(AlertDialogFixture, { open: true })
    const part = slot(row.slot)!
    expect(part.tagName.toLowerCase()).toBe(row.tag)
    expect(part.getAttribute('class')).toBe(cn(row.className, 'mt-7'))
  })
})
