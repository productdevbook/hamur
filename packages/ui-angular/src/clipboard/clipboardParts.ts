import { ElementRef, inject } from '@angular/core'
import { getClipboardInputValue } from '@hamur/ui-core'
import type { ClipboardValue } from '@hamur/ui-core'
import { clipboardPrimitive } from '@hamur/ui-dom/clipboard'
import { useContent } from '../internals/content'
import { injectAddedPart } from '../live-announcer/addedPart'
import { appendNodes } from '../internals/dom'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { useOwnContent } from '../file-upload/shared'

export const toTimeout = (value: number | string | null | undefined) =>
  value == null || value === '' ? 2000 : Number(value)

const statuses = new WeakMap<HTMLElement, HTMLElement>()
const indicators = new WeakSet<Element>()

export function injectClipboardRoot(_owner?: object): PartHooks {
  statuses.set(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    injectAddedPart(injectRoot(clipboardPrimitive), 'status'),
  )
  return {}
}

/** The status region is the root's last child, after the template's content. */
export const appendClipboardStatus = (host: HTMLElement) => appendNodes(host, statuses.get(host)!)

export function injectClipboardValue(_owner?: object): PartHooks {
  const root = injectRoot(clipboardPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const ownContent = useOwnContent(host)
  useContent(
    host,
    () => getClipboardInputValue(root.options!().value as ClipboardValue),
    () => !ownContent(),
  )
  return {}
}

export function injectClipboardIndicator(_owner?: object): PartHooks {
  indicators.add(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement)
  return {}
}

/** The content's text outside the Indicators: what names the Trigger before its element is read. */
function contentText(node: Node): string {
  if (node.nodeType === 3) return (node as Text).data
  if (indicators.has(node as Element)) return ''
  return Array.from(node.childNodes, contentText).join('')
}

export function injectClipboardTrigger(_owner?: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  return {
    props: (authored = {}) => ({
      text: contentText(host),
      'aria-label': authored['aria-label'],
      'aria-labelledby': authored['aria-labelledby'],
    }),
  }
}
