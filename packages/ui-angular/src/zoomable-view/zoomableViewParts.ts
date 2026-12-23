import { ElementRef, effect, inject, untracked } from '@angular/core'
import {
  getZoomableViewInstructionsText,
  getZoomableViewValueText,
  zoomableViewPrimitive,
} from '@hamur/ui-dom/zoomable-view'
import { useContent } from '../internals/content'
import { injectModel } from '../internals/instanceModel'
import { useObservedAttribute } from '../internals/labelableHooks'
import { generatedId, injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'

const regions = new WeakMap<HTMLElement, HTMLElement[]>()

export function injectZoomableViewRoot(_owner?: object): PartHooks {
  const root = injectRoot(zoomableViewPrimitive)
  const instructions = injectSlotElement(root, 'instructions', 'div')
  instructions.element.id = generatedId(root, 'instructions', undefined)
  const status = injectSlotElement(root, 'status', 'div')
  const text = injectModel(root, getZoomableViewInstructionsText)
  effect(() => {
    const next = text().value
    untracked(() => (instructions.element.textContent = next))
  })
  regions.set(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, [
    instructions.element,
    status.element,
  ])
  return { root }
}

export function appendZoomableViewRegions(host: HTMLElement) {
  for (const region of regions.get(host)!) host.appendChild(region)
}

/** The author's `aria-labelledby` is a slot prop of the Viewport. */
export function injectZoomableViewViewport(_owner: object): PartHooks {
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return { props: () => ({ 'aria-labelledby': labelledBy() ?? undefined }) }
}

/** The zoom as text, unless the template gives the Value content of its own. */
export function injectZoomableViewValue(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = injectModel(injectRoot(zoomableViewPrimitive), getZoomableViewValueText)
  let own: boolean | undefined
  useContent(
    host,
    () => text().value,
    () => !(own ??= host.childNodes.length > 0),
  )
  return {}
}
