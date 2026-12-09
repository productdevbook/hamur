import type { ComponentProps, JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../../solid/sheet.tsx'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { side?: 'top' | 'right' | 'bottom' | 'left'; showCloseButton?: boolean }) {
  return (
    <Sheet>
      <SheetTrigger>Open</SheetTrigger>
      <SheetContent side={props.side} showCloseButton={props.showCloseButton} class="mt-7">
        <SheetHeader>
          <SheetTitle>Edit profile</SheetTitle>
          <SheetDescription>Make changes to your profile.</SheetDescription>
        </SheetHeader>
        <SheetFooter>
          <SheetClose>Done</SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

async function open(props: ComponentProps<typeof Example> = {}) {
  await render(() => <Example {...props} />)
  const trigger = slot('sheet-trigger')!
  await interact(() => trigger.click())
  return trigger
}

function closeButton() {
  return slot('sheet-content')!.querySelector<HTMLElement>(':scope > [data-slot="sheet-close"]')
}

const inside = (child: () => JSX.Element) => (
  <Sheet defaultOpen>
    <SheetContent>{child()}</SheetContent>
  </Sheet>
)

describe('Sheet', () => {
  it('opens from the trigger with data-open, data-side="right" and its overlay', async () => {
    await render(() => <Example />)
    expect(slot('sheet-content')).toBe(null)
    await interact(() => slot('sheet-trigger')!.click())
    const content = slot('sheet-content')!
    expect(content.getAttribute('role')).toBe('dialog')
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('right')
    expect(content.getAttribute('class')).toBe(cn(styles.sheetContentClassName, 'mt-7'))
    expect(slot('sheet-overlay')!.getAttribute('class')).toBe(styles.sheetOverlayClassName)
  })

  it.each([{ side: 'top' as const }, { side: 'bottom' as const }, { side: 'left' as const }])(
    'writes side="$side" as data-side, which its placement classes key on',
    async ({ side }) => {
      await open({ side })
      expect(slot('sheet-content')!.getAttribute('data-side')).toBe(side)
    },
  )

  it('closes from the corner button, a ghost icon-sm Button with a hidden icon and label', async () => {
    const trigger = await open()
    const close = closeButton()!
    expect(close.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), styles.sheetContentCloseClassName),
    )
    expect(close.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
    expect(close.querySelector('span')!.getAttribute('class')).toBe(styles.sheetCloseLabelClassName)
    await interact(() => close.click())
    expect(slot('sheet-content')).toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('leaves the corner button out with showCloseButton={false}', async () => {
    await open({ showCloseButton: false })
    expect(closeButton()).toBe(null)
  })

  itRendersParts([
    {
      name: 'SheetHeader',
      Component: SheetHeader,
      wrap: inside,
      slot: 'sheet-header',
      tag: 'div',
      className: styles.sheetHeaderClassName,
    },
    {
      name: 'SheetFooter',
      Component: SheetFooter,
      wrap: inside,
      slot: 'sheet-footer',
      tag: 'div',
      className: styles.sheetFooterClassName,
    },
    {
      name: 'SheetTitle',
      Component: SheetTitle,
      wrap: inside,
      slot: 'sheet-title',
      tag: 'h2',
      className: styles.sheetTitleClassName,
    },
    {
      name: 'SheetDescription',
      Component: SheetDescription,
      wrap: inside,
      slot: 'sheet-description',
      tag: 'p',
      className: styles.sheetDescriptionClassName,
    },
  ])
})
