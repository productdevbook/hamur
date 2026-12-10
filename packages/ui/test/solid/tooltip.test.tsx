import { afterEach, describe, expect, it } from 'vitest'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../solid/tooltip.tsx'
import * as styles from '../../styles/tooltip.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { open?: boolean; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <TooltipProvider>
      <Tooltip defaultOpen={props.open}>
        <TooltipTrigger>Hover</TooltipTrigger>
        <TooltipContent side={props.side} class="mt-7">
          Add to library
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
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

describe('Tooltip', () => {
  it('opens on hover under the provider, with data-open and the data-side its slide-in keys on', async () => {
    await render(() => <Example />)
    const trigger = slot('tooltip-trigger')!
    expect(slot('tooltip-content')).toBe(null)
    await interact(() => hover(trigger))
    const content = slot('tooltip-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('top')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('renders the popup with its classes and className last, and the arrow after the text', async () => {
    await render(() => <Example open side="bottom" />)
    const content = slot('tooltip-content')!
    expect(content.getAttribute('class')).toBe(cn(styles.tooltipContentClassName, 'mt-7'))
    expect(content.getAttribute('data-side')).toBe('bottom')
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.tooltipContentPositionerClassName,
    )
    expect(content.firstChild!.textContent).toBe('Add to library')
    const arrow = content.lastElementChild!
    expect(arrow.getAttribute('class')).toBe(styles.tooltipArrowClassName)
    // The arrow's placement classes key on the side it reports.
    expect(arrow.getAttribute('data-side')).toBe('bottom')
  })
})
