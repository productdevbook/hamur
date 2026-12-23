import { ElementRef, inject } from '@angular/core'
import {
  getReasoningDisclosurePanelAnimationOverride,
  reasoningDisclosurePrimitive,
  reasoningDisclosureTimeText,
} from '@hamur/ui-dom/reasoning-disclosure'
import { useContent } from '../internals/content'
import { injectModel } from '../internals/instanceModel'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** The Time says how long the work has taken unless the template gave it content. */
export function injectReasoningDisclosureTime(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = injectModel(injectRoot(reasoningDisclosurePrimitive), reasoningDisclosureTimeText)
  let managed: boolean | undefined
  useContent(
    host,
    () => text().value,
    () => (managed ??= host.childNodes.length === 0),
  )
  return {}
}

export function injectReasoningDisclosurePanel(_owner: object): PartHooks {
  const root = injectRoot(reasoningDisclosurePrimitive)
  return { style: () => getReasoningDisclosurePanelAnimationOverride(instanceOf(root)) }
}
