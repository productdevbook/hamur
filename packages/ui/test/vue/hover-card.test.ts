import { h, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/hover-card.ts'
import { cn } from '../../styles/utils.ts'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '../../vue/hover-card'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

// The hover timers run on Vitest's fake clock, as in @hamur/ui-vue's own PreviewCard tests.
beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

function example(props: { open?: boolean; side?: 'top' | 'bottom' | 'left' | 'right' } = {}) {
  return h(HoverCard, { defaultOpen: props.open }, () => [
    h(HoverCardTrigger, { href: '#', delay: 0 }, () => '@nextjs'),
    h(HoverCardContent, { side: props.side, class: 'mt-7' }, () => 'The React Framework.'),
  ])
}

function hover(target: Element) {
  const init = { bubbles: true, clientX: 5, clientY: 5 }
  target.dispatchEvent(new PointerEvent('pointerover', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new PointerEvent('pointerenter', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new MouseEvent('mouseover', init))
  target.dispatchEvent(new MouseEvent('mouseenter', init))
  target.dispatchEvent(new MouseEvent('mousemove', init))
}

async function settle() {
  await vi.advanceTimersByTimeAsync(50)
  await nextTick()
}

describe('HoverCard', () => {
  it('opens on hover, with data-open and the data-side its slide-in keys on', async () => {
    await render(() => example())
    const trigger = slot('hover-card-trigger')!
    expect(trigger.tagName).toBe('A')
    expect(slot('hover-card-content')).toBe(null)
    hover(trigger)
    await settle()
    const content = slot('hover-card-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
  })

  it('renders the popup with its classes and class last, in its positioner', async () => {
    await render(() => example({ open: true, side: 'top' }))
    await settle()
    const content = slot('hover-card-content')!
    expect(content.getAttribute('class')).toBe(cn(styles.hoverCardContentClassName, 'mt-7'))
    expect(content.getAttribute('data-side')).toBe('top')
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.hoverCardContentPositionerClassName,
    )
  })
})
