import { DialogPortal } from '@hamur/ui-angular/dialog'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../../angular/sheet/sheet.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { EXTRA, itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  DialogPortal,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
]

function example(attributes = '') {
  return `
    <ng-container uiSheet>
      <button uiSheetTrigger>Open</button>
      <ng-template hamurDialogPortal>
        <div uiSheetContent ${attributes} [class]="'mt-7'">
          <div uiSheetHeader>
            <h2 uiSheetTitle>Edit profile</h2>
            <p uiSheetDescription>Make changes to your profile.</p>
          </div>
          <div uiSheetFooter><button uiSheetClose>Done</button></div>
        </div>
      </ng-template>
    </ng-container>
  `
}

function mounted(name: string) {
  return vi.waitFor(async () => {
    await flush()
    const element = slot(name)
    expect(element).not.toBe(null)
    return element!
  })
}

async function open(attributes = '') {
  await renderTemplate(parts, example(attributes))
  const trigger = slot('sheet-trigger')!
  trigger.click()
  await mounted('sheet-content')
  return trigger
}

function closeButton() {
  return slot('sheet-content')!.querySelector<HTMLElement>(':scope > [data-slot="sheet-close"]')
}

const inside = (child: string) => `
  <ng-container uiSheet [defaultOpen]="true">
    <ng-template hamurDialogPortal><div uiSheetContent>${child}</div></ng-template>
  </ng-container>
`

describe('Sheet', () => {
  it('opens from the trigger with data-open, data-side="right" and its overlay', async () => {
    await renderTemplate(parts, example())
    expect(slot('sheet-content')).toBe(null)
    slot('sheet-trigger')!.click()
    const content = await mounted('sheet-content')
    expect(content.getAttribute('role')).toBe('dialog')
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('right')
    expect(classes(content)).toEqual(classesOf(cn(styles.sheetContentClassName, 'mt-7')))
    const overlay = slot('sheet-overlay')!
    expect(classes(overlay)).toEqual(classesOf(styles.sheetOverlayClassName))
    // The overlay comes before the popup, in the host that holds both without a box.
    expect(overlay.parentElement).toBe(content.parentElement)
    expect(overlay.compareDocumentPosition(content) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(content.parentElement!.style.display).toBe('contents')
  })

  it.each([{ side: 'top' }, { side: 'bottom' }, { side: 'left' }])(
    'writes side="$side" as data-side, which its placement classes key on',
    async ({ side }) => {
      await open(`side="${side}"`)
      expect(slot('sheet-content')!.getAttribute('data-side')).toBe(side)
    },
  )

  it('closes from the corner button, a ghost icon-sm Button with a hidden icon and label', async () => {
    const trigger = await open()
    const close = closeButton()!
    expect(classes(close)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
          styles.sheetContentCloseClassName,
        ),
      ),
    )
    expect(close.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(classes(close.querySelector('span')!)).toEqual(
      classesOf(styles.sheetCloseLabelClassName),
    )
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    close.click()
    await vi.waitFor(async () => {
      await flush()
      expect(slot('sheet-content')).toBe(null)
    })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('leaves the corner button out with showCloseButton false', async () => {
    await open(`[showCloseButton]="false"`)
    expect(closeButton()).toBe(null)
    // The footer's SheetClose is still there.
    expect(slot('sheet-close')).not.toBe(null)
  })

  itRendersParts([
    {
      name: 'SheetHeader',
      imports: parts,
      template: inside(`<div uiSheetHeader class="${EXTRA}"></div>`),
      slot: 'sheet-header',
      tag: 'div',
      className: styles.sheetHeaderClassName,
    },
    {
      name: 'SheetFooter',
      imports: parts,
      template: inside(`<div uiSheetFooter class="${EXTRA}"></div>`),
      slot: 'sheet-footer',
      tag: 'div',
      className: styles.sheetFooterClassName,
    },
    {
      name: 'SheetTitle',
      imports: parts,
      template: inside(`<h2 uiSheetTitle class="${EXTRA}">Title</h2>`),
      slot: 'sheet-title',
      tag: 'h2',
      className: styles.sheetTitleClassName,
    },
    {
      name: 'SheetDescription',
      imports: parts,
      template: inside(`<p uiSheetDescription class="${EXTRA}">Text</p>`),
      slot: 'sheet-description',
      tag: 'p',
      className: styles.sheetDescriptionClassName,
    },
  ])
})
