import { PreviewCardPortal } from '@hamur/ui-angular/preview-card'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '../../angular/hover-card/hover-card.ts'
import * as styles from '../../styles/hover-card.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { placed, sideOffsetOf } from './positioning.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [HoverCard, HoverCardContent, HoverCardTrigger, PreviewCardPortal]

function example(options: { open?: boolean; content?: string } = {}) {
  return `
    <ng-container uiHoverCard [defaultOpen]="${options.open ?? false}">
      <a uiHoverCardTrigger href="#" [delay]="0">&#64;nextjs</a>
      <ng-template hamurPreviewCardPortal>
        <div uiHoverCardContent ${options.content ?? ''} [class]="'mt-7'">The React Framework.</div>
      </ng-template>
    </ng-container>
  `
}

function hover(target: Element) {
  const init = { bubbles: true, clientX: 5, clientY: 5 }
  target.dispatchEvent(new PointerEvent('pointerover', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new PointerEvent('pointerenter', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new MouseEvent('mouseover', init))
  target.dispatchEvent(new MouseEvent('mouseenter', init))
  target.dispatchEvent(new MouseEvent('mousemove', init))
}

function content() {
  return vi.waitFor(async () => {
    await flush()
    const element = slot('hover-card-content')
    expect(element).not.toBe(null)
    return element!
  })
}

describe('HoverCard', () => {
  it('opens on hover, with data-open and the data-side its slide-in keys on', async () => {
    await renderTemplate(parts, example())
    const trigger = slot('hover-card-trigger')!
    expect(trigger.tagName).toBe('A')
    expect(slot('hover-card-content')).toBe(null)
    hover(trigger)
    const popup = await content()
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-side')).toBe('bottom')
  })

  it('renders the popup with its classes and class last, in its positioner', async () => {
    await renderTemplate(parts, example({ open: true, content: 'side="top"' }))
    const popup = await content()
    expect(classes(popup)).toEqual(classesOf(cn(styles.hoverCardContentClassName, 'mt-7')))
    expect(popup.getAttribute('data-side')).toBe('top')
    expect(classes(popup.parentElement!)).toEqual(
      classesOf(styles.hoverCardContentPositionerClassName),
    )
  })

  it.each([
    { name: "React's sideOffset of 4 unbound", attributes: '', offset: 4 },
    { name: 'a bound sideOffset', attributes: '[sideOffset]="3"', offset: 3 },
  ])('places the popup with $name', async ({ attributes, offset }) => {
    await renderTemplate(parts, example({ open: true, content: attributes }))
    const positioner = await placed(() => slot('hover-card-content')?.parentElement ?? null)
    expect(sideOffsetOf(positioner)).toBe(offset)
  })
})
