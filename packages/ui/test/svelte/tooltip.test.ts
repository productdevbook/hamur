import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/tooltip.ts'
import { cn } from '../../styles/utils.ts'
import TooltipFixture from './fixtures/TooltipFixture.svelte'
import { hover } from './hover.ts'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

describe('Tooltip', () => {
  it('opens on hover under the provider, with data-open and the data-side its slide-in keys on', async () => {
    await mount(TooltipFixture)
    const trigger = slot('tooltip-trigger')!
    expect(slot('tooltip-content')).toBe(null)
    await interact(() => hover(trigger))
    const content = slot('tooltip-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('top')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('renders the popup with its classes and class last, and the arrow after the text', async () => {
    await mount(TooltipFixture, { open: true, side: 'bottom' })
    const content = slot('tooltip-content')!
    expect(content.getAttribute('class')).toBe(cn(styles.tooltipContentClassName, 'mt-7'))
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.tooltipContentPositionerClassName,
    )
    // The text, then the arrow as the popup's only element.
    expect(content.textContent).toBe('Add to library')
    expect(content.firstElementChild).toBe(content.lastElementChild)
    const arrow = content.lastElementChild!
    expect(arrow.getAttribute('class')).toBe(styles.tooltipArrowClassName)
    // The arrow's placement classes key on the side it reports.
    expect(arrow.getAttribute('data-side')).toBe('bottom')
  })
})
