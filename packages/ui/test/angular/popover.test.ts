import { PopoverPortal } from '@hamur/ui-angular/popover'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '../../angular/popover/popover.ts'
import * as styles from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { EXTRA, itRendersParts, renderTemplate, slot } from './parts.ts'
import { placed, sideOffsetOf } from './positioning.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverPortal,
  PopoverTitle,
  PopoverTrigger,
]

function example(options: { open?: boolean; content?: string } = {}) {
  return `
    <ng-container uiPopover [defaultOpen]="${options.open ?? false}">
      <button uiPopoverTrigger>Open</button>
      <ng-template hamurPopoverPortal>
        <div uiPopoverContent ${options.content ?? ''} [class]="'mt-7'">
          <div uiPopoverHeader>
            <h2 uiPopoverTitle>Dimensions</h2>
            <p uiPopoverDescription>Set the dimensions for the layer.</p>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `
}

function content() {
  return vi.waitFor(async () => {
    await flush()
    const element = slot('popover-content')
    expect(element).not.toBe(null)
    return element!
  })
}

const open = (child: string) => `
  <ng-container uiPopover [defaultOpen]="true">
    <ng-template hamurPopoverPortal><div uiPopoverContent>${child}</div></ng-template>
  </ng-container>
`

describe('Popover', () => {
  it('opens on a click, with data-open and the data-side its slide-in keys on', async () => {
    await renderTemplate(parts, example())
    const trigger = slot('popover-trigger')!
    expect(slot('popover-content')).toBe(null)
    trigger.click()
    const popup = await content()
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-side')).toBe('bottom')
    expect(popup.getAttribute('data-align')).toBe('center')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('passes side to the positioner, which the popup reports', async () => {
    await renderTemplate(parts, example({ open: true, content: 'side="left"' }))
    expect((await content()).getAttribute('data-side')).toBe('left')
  })

  it('renders the popup with its classes and class last, in its positioner', async () => {
    await renderTemplate(parts, example({ open: true }))
    const popup = await content()
    expect(classes(popup)).toEqual(
      classesOf(cn(styles.popoverContentClassName, styles.popoverScrollClassName, 'mt-7')),
    )
    expect(classes(popup.parentElement!)).toEqual(
      classesOf(styles.popoverContentPositionerClassName),
    )
  })

  it.each([
    { name: "React's sideOffset of 4 unbound", attributes: '', offset: 4 },
    { name: 'a bound sideOffset', attributes: '[sideOffset]="3"', offset: 3 },
  ])('places the popup with $name', async ({ attributes, offset }) => {
    await renderTemplate(parts, example({ open: true, content: attributes }))
    const positioner = await placed(() => slot('popover-content')?.parentElement ?? null)
    expect(sideOffsetOf(positioner)).toBe(offset)
  })

  itRendersParts([
    {
      name: 'PopoverHeader',
      imports: parts,
      template: open(`<div uiPopoverHeader class="${EXTRA}"></div>`),
      slot: 'popover-header',
      tag: 'div',
      className: styles.popoverHeaderClassName,
    },
    {
      name: 'PopoverTitle',
      imports: parts,
      template: open(`<h2 uiPopoverTitle class="${EXTRA}">Title</h2>`),
      slot: 'popover-title',
      tag: 'h2',
      className: styles.popoverTitleClassName,
    },
    {
      name: 'PopoverDescription',
      imports: parts,
      template: open(`<p uiPopoverDescription class="${EXTRA}">Text</p>`),
      slot: 'popover-description',
      tag: 'p',
      className: styles.popoverDescriptionClassName,
    },
  ])
})
