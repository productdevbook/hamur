import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'
import SheetFixture from './fixtures/SheetFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

async function open(props: Record<string, unknown> = {}) {
  await mount(SheetFixture, props)
  const trigger = slot('sheet-trigger')!
  await interact(() => trigger.click())
  return trigger
}

function closeButton() {
  return slot('sheet-content')!.querySelector<HTMLElement>(':scope > [data-slot="sheet-close"]')
}

describe('Sheet', () => {
  it('opens from the trigger with data-open, data-side="right" and its overlay', async () => {
    await mount(SheetFixture)
    expect(slot('sheet-content')).toBe(null)
    await interact(() => slot('sheet-trigger')!.click())
    const content = slot('sheet-content')!
    expect(content.getAttribute('role')).toBe('dialog')
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('right')
    expect(content.getAttribute('class')).toBe(cn(styles.sheetContentClassName, 'mt-7'))
    expect(slot('sheet-portal')!.contains(content)).toBe(true)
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

  it.each([
    { slot: 'sheet-header', tag: 'div', className: styles.sheetHeaderClassName },
    { slot: 'sheet-footer', tag: 'div', className: styles.sheetFooterClassName },
    { slot: 'sheet-title', tag: 'h2', className: styles.sheetTitleClassName },
    { slot: 'sheet-description', tag: 'p', className: styles.sheetDescriptionClassName },
  ])('renders <$tag data-slot="$slot"> with its classes and class last', async (row) => {
    await mount(SheetFixture, { open: true })
    const part = slot(row.slot)!
    expect(part.tagName.toLowerCase()).toBe(row.tag)
    expect(part.getAttribute('class')).toBe(cn(row.className, 'mt-7'))
  })
})
