import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/hover-card.ts'
import { cn } from '../../styles/utils.ts'
import HoverCardFixture from './fixtures/HoverCardFixture.svelte'
import { hover } from './hover.ts'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

describe('HoverCard', () => {
  it('opens on hover, with data-open and the data-side its slide-in keys on', async () => {
    await mount(HoverCardFixture)
    const trigger = slot('hover-card-trigger')!
    expect(trigger.tagName).toBe('A')
    expect(slot('hover-card-content')).toBe(null)
    await interact(() => hover(trigger))
    const content = slot('hover-card-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
  })

  it('renders the popup with its classes and class last, in its positioner and portal', async () => {
    await mount(HoverCardFixture, { open: true, side: 'top' })
    const content = slot('hover-card-content')!
    expect(content.getAttribute('class')).toBe(cn(styles.hoverCardContentClassName, 'mt-7'))
    expect(content.getAttribute('data-side')).toBe('top')
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.hoverCardContentPositionerClassName,
    )
    expect(slot('hover-card-portal')!.contains(content)).toBe(true)
  })
})
