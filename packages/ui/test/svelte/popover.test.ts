import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import PopoverFixture from './fixtures/PopoverFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

describe('Popover', () => {
  it('opens on a click, with data-open and the data-side its slide-in keys on', async () => {
    await mount(PopoverFixture)
    const trigger = slot('popover-trigger')!
    expect(slot('popover-content')).toBe(null)
    await interact(() => trigger.click())
    const content = slot('popover-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.getAttribute('data-align')).toBe('center')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('passes side to the positioner, which the popup reports', async () => {
    await mount(PopoverFixture, { open: true, side: 'left' })
    expect(slot('popover-content')!.getAttribute('data-side')).toBe('left')
  })

  it('renders the popup with its classes and class last, in its positioner', async () => {
    await mount(PopoverFixture, { open: true })
    const content = slot('popover-content')!
    expect(content.getAttribute('class')).toBe(
      cn(styles.popoverContentClassName, styles.popoverScrollClassName, 'mt-7'),
    )
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.popoverContentPositionerClassName,
    )
  })

  it.each([
    { slot: 'popover-header', tag: 'div', className: styles.popoverHeaderClassName },
    { slot: 'popover-title', tag: 'h2', className: styles.popoverTitleClassName },
    { slot: 'popover-description', tag: 'p', className: styles.popoverDescriptionClassName },
  ])('renders <$tag data-slot="$slot"> with its classes and class last', async (row) => {
    await mount(PopoverFixture, { open: true })
    const part = slot(row.slot)!
    expect(part.tagName.toLowerCase()).toBe(row.tag)
    expect(part.getAttribute('class')).toBe(cn(row.className, 'mt-7'))
  })
})
