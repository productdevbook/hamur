import { ElementRef, inject } from '@angular/core'
import { agentAvatarPrimitive } from '@hamur/ui-dom/agent-avatar'
import { injectAddedPart } from '../live-announcer/addedPart'
import { appendNodes } from '../internals/dom'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'

const statuses = new WeakMap<HTMLElement, { element: HTMLElement; root: Root }>()

export function injectAgentAvatarRoot(_owner?: object): PartHooks {
  const root = injectRoot(agentAvatarPrimitive)
  statuses.set(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, {
    element: injectAddedPart(root, 'status'),
    root,
  })
  return {}
}

/** The status region is the root's last child; its attributes follow the inputs, which the first evaluation had not read. */
export const appendAgentAvatarStatus = (host: HTMLElement) => {
  const { element, root } = statuses.get(host)!
  const { attrs } = instanceOf(root)
    .part('status' as never, {})
    .evaluate({})
  for (const [name, value] of Object.entries(attrs)) {
    if (name === 'style') continue
    if (value === undefined) element.removeAttribute(name)
    else element.setAttribute(name, String(value))
  }
  appendNodes(host, element)
}
