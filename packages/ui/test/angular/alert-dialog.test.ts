import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../../angular/alert-dialog/alert-dialog.ts'
import * as styles from '../../styles/alert-dialog.ts'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { EXTRA, itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
]

function example(size = '') {
  return `
    <ng-container uiAlertDialog>
      <button uiAlertDialogTrigger>Delete</button>
      <ng-template uiAlertDialogPortal>
        <div uiAlertDialogOverlay></div>
        <div uiAlertDialogContent ${size} [class]="'mt-7'">
          <div uiAlertDialogHeader>
            <div uiAlertDialogMedia>!</div>
            <h2 uiAlertDialogTitle>Are you sure?</h2>
            <p uiAlertDialogDescription>This cannot be undone.</p>
          </div>
          <div uiAlertDialogFooter>
            <button uiAlertDialogCancel>Cancel</button>
            <button uiAlertDialogAction>Continue</button>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `
}

/** Waits for a part of the portal, which mounts after a pass. */
function mounted(name: string) {
  return vi.waitFor(async () => {
    await flush()
    const element = slot(name)
    expect(element).not.toBe(null)
    return element!
  })
}

async function open(size = '') {
  await renderTemplate(parts, example(size))
  const trigger = slot('alert-dialog-trigger')!
  trigger.click()
  await mounted('alert-dialog-content')
  return trigger
}

const inside = (child: string) => `
  <ng-container uiAlertDialog [defaultOpen]="true">
    <ng-template uiAlertDialogPortal><div uiAlertDialogContent>${child}</div></ng-template>
  </ng-container>
`

describe('AlertDialog', () => {
  it('opens from the trigger as an alertdialog with data-open, its overlay and data-size', async () => {
    await renderTemplate(parts, example())
    expect(slot('alert-dialog-content')).toBe(null)
    slot('alert-dialog-trigger')!.click()
    const content = await mounted('alert-dialog-content')
    expect(content.getAttribute('role')).toBe('alertdialog')
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-size')).toBe('default')
    expect(classes(content)).toEqual(classesOf(cn(styles.alertDialogContentClassName, 'mt-7')))
    const overlay = slot('alert-dialog-overlay')!
    expect(overlay.hasAttribute('data-open')).toBe(true)
    expect(classes(overlay)).toEqual(classesOf(styles.alertDialogOverlayClassName))
  })

  it('writes size="sm" as data-size, which the footer grid keys on', async () => {
    await open(`[size]="'sm'"`)
    expect(slot('alert-dialog-content')!.getAttribute('data-size')).toBe('sm')
  })

  it('closes from AlertDialogCancel, an outline Button', async () => {
    const trigger = await open()
    const cancel = slot('alert-dialog-cancel')!
    expect(cancel.tagName).toBe('BUTTON')
    expect(classes(cancel)).toEqual(classesOf(cn(buttonVariants({ variant: 'outline' }))))
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    cancel.click()
    await vi.waitFor(async () => {
      await flush()
      expect(slot('alert-dialog-content')).toBe(null)
    })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('renders AlertDialogAction as a default Button with its data-slot', async () => {
    await open()
    const action = slot('alert-dialog-action')!
    expect(action.tagName).toBe('BUTTON')
    expect(classes(action)).toEqual(classesOf(cn(buttonVariants())))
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
      imports: parts,
      template: inside(`<div uiAlertDialogHeader class="${EXTRA}"></div>`),
      slot: 'alert-dialog-header',
      tag: 'div',
      className: styles.alertDialogHeaderClassName,
    },
    {
      name: 'AlertDialogFooter',
      imports: parts,
      template: inside(`<div uiAlertDialogFooter class="${EXTRA}"></div>`),
      slot: 'alert-dialog-footer',
      tag: 'div',
      className: styles.alertDialogFooterClassName,
    },
    {
      name: 'AlertDialogMedia',
      imports: parts,
      template: inside(`<div uiAlertDialogMedia class="${EXTRA}"></div>`),
      slot: 'alert-dialog-media',
      tag: 'div',
      className: styles.alertDialogMediaClassName,
    },
    {
      name: 'AlertDialogTitle',
      imports: parts,
      template: inside(`<h2 uiAlertDialogTitle class="${EXTRA}">Title</h2>`),
      slot: 'alert-dialog-title',
      tag: 'h2',
      className: styles.alertDialogTitleClassName,
    },
    {
      name: 'AlertDialogDescription',
      imports: parts,
      template: inside(`<p uiAlertDialogDescription class="${EXTRA}">Text</p>`),
      slot: 'alert-dialog-description',
      tag: 'p',
      className: styles.alertDialogDescriptionClassName,
    },
  ])
})
