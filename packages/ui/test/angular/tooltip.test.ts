import { TooltipPortal } from '@hamur/ui-angular/tooltip'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../../angular/tooltip/tooltip.ts'
import * as styles from '../../styles/tooltip.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { placed, sideOffsetOf } from './positioning.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Tooltip, TooltipContent, TooltipPortal, TooltipProvider, TooltipTrigger]

function example(options: { open?: boolean; content?: string; provider?: string } = {}) {
  return `
    <ng-container uiTooltipProvider ${options.provider ?? ''}>
      <ng-container uiTooltip [defaultOpen]="${options.open ?? false}">
        <button type="button" uiTooltipTrigger>Hover</button>
        <ng-template hamurTooltipPortal>
          <div uiTooltipContent ${options.content ?? ''} [class]="'mt-7'">Add to library</div>
        </ng-template>
      </ng-container>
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
    const element = slot('tooltip-content')
    expect(element).not.toBe(null)
    return element!
  })
}

/** Lets a timer of `ms` run, with change detection after it. */
async function wait(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms))
  await flush()
}

describe('Tooltip', () => {
  it('opens on hover under the provider, with data-open and the data-side its slide-in keys on', async () => {
    await renderTemplate(parts, example())
    const trigger = slot('tooltip-trigger')!
    expect(slot('tooltip-content')).toBe(null)
    hover(trigger)
    // The provider's delay is React's 0; Base UI's own 600 ms has not passed.
    await wait(50)
    const popup = slot('tooltip-content')!
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(popup.getAttribute('data-side')).toBe('top')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
  })

  it('waits for a delay bound on the provider', async () => {
    await renderTemplate(parts, example({ provider: '[delay]="5000"' }))
    hover(slot('tooltip-trigger')!)
    await wait(50)
    expect(slot('tooltip-content')).toBe(null)
  })

  it('renders the popup with its classes and class last, and the arrow after the text', async () => {
    await renderTemplate(parts, example({ open: true, content: 'side="bottom"' }))
    const popup = await content()
    expect(classes(popup)).toEqual(classesOf(cn(styles.tooltipContentClassName, 'mt-7')))
    expect(popup.getAttribute('data-side')).toBe('bottom')
    expect(classes(popup.parentElement!)).toEqual(
      classesOf(styles.tooltipContentPositionerClassName),
    )
    expect(popup.firstChild!.textContent!.trim()).toBe('Add to library')
    const arrow = popup.lastElementChild!
    expect(classes(arrow)).toEqual(classesOf(styles.tooltipArrowClassName))
    // The arrow's placement classes key on the side it reports.
    expect(arrow.getAttribute('data-side')).toBe('bottom')
  })

  it.each([
    { name: "React's sideOffset of 4 unbound", attributes: '', offset: 4 },
    { name: 'a bound sideOffset', attributes: '[sideOffset]="3"', offset: 3 },
  ])('places the popup with $name', async ({ attributes, offset }) => {
    await renderTemplate(parts, example({ open: true, content: attributes }))
    const positioner = await placed(() => slot('tooltip-content')?.parentElement ?? null)
    expect(sideOffsetOf(positioner)).toBe(offset)
  })
})
