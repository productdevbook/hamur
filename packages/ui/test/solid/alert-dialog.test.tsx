import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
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
} from '../../solid/alert-dialog.tsx'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/alert-dialog.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { size?: 'default' | 'sm' }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger>Delete</AlertDialogTrigger>
      <AlertDialogContent size={props.size} class="mt-7">
        <AlertDialogHeader>
          <AlertDialogMedia>!</AlertDialogMedia>
          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
          <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction>Continue</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

async function open(size?: 'default' | 'sm') {
  await render(() => <Example size={size} />)
  const trigger = slot('alert-dialog-trigger')!
  await interact(() => trigger.click())
  return trigger
}

const inside = (child: () => JSX.Element) => (
  <AlertDialog defaultOpen>
    <AlertDialogContent>{child()}</AlertDialogContent>
  </AlertDialog>
)

describe('AlertDialog', () => {
  it('opens from the trigger as an alertdialog with data-open, its overlay and data-size', async () => {
    await render(() => <Example />)
    expect(slot('alert-dialog-content')).toBe(null)
    await interact(() => slot('alert-dialog-trigger')!.click())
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
