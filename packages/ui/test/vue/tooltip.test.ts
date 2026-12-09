import { h, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/tooltip.ts'
import { cn } from '../../styles/utils.ts'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../vue/tooltip'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

// The hover timers run on Vitest's fake clock, as in @hamur/ui-vue's own Tooltip tests.
beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

function example(props: { open?: boolean; side?: 'top' | 'bottom' | 'left' | 'right' } = {}) {
  return h(TooltipProvider, null, () =>
    h(Tooltip, { defaultOpen: props.open }, () => [
      h(TooltipTrigger, null, () => 'Hover'),
      h(TooltipContent, { side: props.side, class: 'mt-7' }, () => 'Add to library'),
    ]),
  )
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

describe('Tooltip', () => {
  it('opens on hover under the provider, with data-open and the data-side its slide-in keys on', async () => {
    await render(() => example())
    const trigger = slot('tooltip-trigger')!
    expect(slot('tooltip-content')).toBe(null)
    hover(trigger)
    await settle()
    const content = slot('tooltip-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('top')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('renders the popup with its classes and class last, and the arrow after the text', async () => {
    await render(() => example({ open: true, side: 'bottom' }))
    await settle()
    const content = slot('tooltip-content')!
    expect(content.getAttribute('class')).toBe(cn(styles.tooltipContentClassName, 'mt-7'))
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.tooltipContentPositionerClassName,
    )
    // Vue's slot fragment adds empty anchor text nodes, so the text is found by its content.
    const text = [...content.childNodes].find((node) => node.textContent === 'Add to library')!
    const arrow = content.lastElementChild!
    expect(text.compareDocumentPosition(arrow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(arrow.getAttribute('class')).toBe(styles.tooltipArrowClassName)
    // The arrow's placement classes key on the side it reports.
    expect(arrow.getAttribute('data-side')).toBe('bottom')
  })
})
