import { children as resolveChildren, createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ToastContent } from './types'

/** Whether a title, description or action label has anything to render. */
export function isRenderableContent(content: ToastContent | boolean): boolean {
  return content != null && typeof content !== 'boolean' && content !== ''
}

/**
 * A part's children, resolved once, and whether they render anything. Upstream checks
 * `children != null`; Solid's children are a getter whose value (`{content()}` may be `null`) is
 * known only once it is resolved.
 */
export function useResolvedChildren(getChildren: () => JSX.Element) {
  const resolved = resolveChildren(getChildren)
  const present = createMemo(() =>
    resolved.toArray().some((node) => isRenderableContent(node as ToastContent)),
  )
  return { present, value: resolved }
}
