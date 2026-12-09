import { ElementRef, inject } from '@angular/core'
import { liveAnnouncerPrimitive } from '@hamur/ui-dom/live-announcer'
import { injectAddedPart } from './addedPart'
import { appendNodes } from '../internals/dom'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** The two regions are the root's children, added in its constructor. */
export function injectLiveAnnouncer(_owner?: object): PartHooks {
  const root = injectRoot(liveAnnouncerPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  appendNodes(host, injectAddedPart(root, 'polite'), injectAddedPart(root, 'assertive'))
  return {}
}
