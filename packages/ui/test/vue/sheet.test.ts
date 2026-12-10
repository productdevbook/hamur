import { h } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../../vue/sheet'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

interface Props {
  side?: 'top' | 'right' | 'bottom' | 'left'
  showCloseButton?: boolean
}

function example(props: Props = {}) {
  return h(Sheet, null, () => [
    h(SheetTrigger, null, () => 'Open'),
    h(SheetContent, { ...props, class: 'mt-7' }, () => [
      h(SheetHeader, null, () => [
        h(SheetTitle, null, () => 'Edit profile'),
        h(SheetDescription, null, () => 'Make changes to your profile.'),
      ]),
      h(SheetFooter, null, () => h(SheetClose, null, () => 'Done')),
    ]),
  ])
}

async function open(props: Props = {}) {
  await render(() => example(props))
  const trigger = slot('sheet-trigger')!
  trigger.click()
  await vi.waitFor(() => expect(slot('sheet-content')).not.toBe(null))
  return trigger
}

function closeButton() {
  return slot('sheet-content')!.querySelector<HTMLElement>(':scope > [data-slot="sheet-close"]')
}

const inside = (child: VNode) =>
  h(Sheet, { defaultOpen: true }, () => h(SheetContent, null, () => child))

describe('Sheet', () => {
  it('opens from the trigger with data-open, data-side="right" and its overlay', async () => {
    await render(() => example())
    expect(slot('sheet-content')).toBe(null)
    slot('sheet-trigger')!.click()
    await vi.waitFor(() => expect(slot('sheet-content')).not.toBe(null))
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
    close.click()
    await vi.waitFor(() => expect(slot('sheet-content')).toBe(null))
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('leaves the corner button out with :show-close-button="false"', async () => {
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
