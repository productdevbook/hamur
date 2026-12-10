import { h } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/alert-dialog.ts'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../../vue/alert-dialog'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

function example(size?: 'default' | 'sm') {
  return h(AlertDialog, null, () => [
    h(AlertDialogTrigger, null, () => 'Delete'),
    h(AlertDialogContent, { size, class: 'mt-7' }, () => [
      h(AlertDialogHeader, null, () => [
        h(AlertDialogMedia, null, () => '!'),
        h(AlertDialogTitle, null, () => 'Are you sure?'),
        h(AlertDialogDescription, null, () => 'This cannot be undone.'),
      ]),
      h(AlertDialogFooter, null, () => [
        h(AlertDialogCancel, null, () => 'Cancel'),
        h(AlertDialogAction, null, () => 'Continue'),
      ]),
    ]),
  ])
}

async function open(size?: 'default' | 'sm') {
  await render(() => example(size))
  const trigger = slot('alert-dialog-trigger')!
  trigger.click()
  await vi.waitFor(() => expect(slot('alert-dialog-content')).not.toBe(null))
  return trigger
}

const inside = (child: VNode) =>
  h(AlertDialog, { defaultOpen: true }, () => h(AlertDialogContent, null, () => child))

describe('AlertDialog', () => {
  it('opens from the trigger as an alertdialog with data-open, its overlay and data-size', async () => {
    await render(() => example())
    expect(slot('alert-dialog-content')).toBe(null)
    slot('alert-dialog-trigger')!.click()
    await vi.waitFor(() => expect(slot('alert-dialog-content')).not.toBe(null))
    const content = slot('alert-dialog-content')!
    expect(content.getAttribute('role')).toBe('alertdialog')
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-size')).toBe('default')
    expect(content.getAttribute('class')).toBe(cn(styles.alertDialogContentClassName, 'mt-7'))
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
    expect(cancel.getAttribute('class')).toBe(cn(buttonVariants({ variant: 'outline' })))
    cancel.click()
    await vi.waitFor(() => expect(slot('alert-dialog-content')).toBe(null))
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

  itRendersParts([
    {
      name: 'AlertDialogHeader',
      Component: AlertDialogHeader,
      wrap: inside,
      slot: 'alert-dialog-header',
      tag: 'div',
      className: styles.alertDialogHeaderClassName,
    },
    {
      name: 'AlertDialogFooter',
      Component: AlertDialogFooter,
      wrap: inside,
      slot: 'alert-dialog-footer',
      tag: 'div',
      className: styles.alertDialogFooterClassName,
    },
    {
      name: 'AlertDialogMedia',
      Component: AlertDialogMedia,
      wrap: inside,
      slot: 'alert-dialog-media',
      tag: 'div',
      className: styles.alertDialogMediaClassName,
    },
    {
      name: 'AlertDialogTitle',
      Component: AlertDialogTitle,
      wrap: inside,
      slot: 'alert-dialog-title',
      tag: 'h2',
      className: styles.alertDialogTitleClassName,
    },
    {
      name: 'AlertDialogDescription',
      Component: AlertDialogDescription,
      wrap: inside,
      slot: 'alert-dialog-description',
      tag: 'p',
      className: styles.alertDialogDescriptionClassName,
    },
  ])
})
