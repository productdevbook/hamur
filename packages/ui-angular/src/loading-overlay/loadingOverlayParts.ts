import { ElementRef, inject } from '@angular/core'
import { loadingOverlayPrimitive } from '@hamur/ui-dom/loading-overlay'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState } from '../internals/ssr'

const statuses = new WeakMap<HTMLElement, HTMLElement>()

export function injectLoadingOverlayRoot(_owner?: object): PartHooks {
  const root = injectRoot(loadingOverlayPrimitive)
  const status = injectSlotElement(root, 'status', 'div')
  statuses.set(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, status.element)
  const ssr = injectSsrState()
  return { root, options: () => ({ hydrating: ssr.server || ssr.hydrating() }) }
}

export const appendLoadingOverlayStatus = (host: HTMLElement) =>
  host.appendChild(statuses.get(host)!)
