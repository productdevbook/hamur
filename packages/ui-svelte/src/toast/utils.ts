import type { ToastContent } from './types'

/** Whether a title, description or action label has anything to render. */
export function isRenderableContent(content: ToastContent | boolean): boolean {
  return content != null && typeof content !== 'boolean' && content !== ''
}
