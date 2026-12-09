import { afterEach, describe, expect, it } from 'vitest'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '../../solid/hover-card.tsx'
import * as styles from '../../styles/hover-card.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { open?: boolean; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <HoverCard defaultOpen={props.open}>
      <HoverCardTrigger href="#" delay={0}>
        @nextjs
      </HoverCardTrigger>
      <HoverCardContent side={props.side} class="mt-7">
        The React Framework.
      </HoverCardContent>
    </HoverCard>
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

describe('HoverCard', () => {
  it('opens on hover, with data-open and the data-side its slide-in keys on', async () => {
    await render(() => <Example />)
    const trigger = slot('hover-card-trigger')!
    expect(trigger.tagName).toBe('A')
    expect(slot('hover-card-content')).toBe(null)
    await interact(() => hover(trigger))
    const content = slot('hover-card-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.getAttribute('data-side')).toBe('bottom')
  })

  it('renders the popup with its classes and className last, in its positioner', async () => {
    await render(() => <Example open side="top" />)
    const content = slot('hover-card-content')!
    expect(content.getAttribute('class')).toBe(cn(styles.hoverCardContentClassName, 'mt-7'))
    expect(content.getAttribute('data-side')).toBe('top')
    expect(content.parentElement!.getAttribute('class')).toBe(
      styles.hoverCardContentPositionerClassName,
    )
  })
})
