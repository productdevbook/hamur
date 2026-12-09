import { ElementRef, inject, untracked } from '@angular/core'
import { injectSsrState } from './ssr'

/** Attributes the part owns (a toggle's `type`): what the consumer wrote on the element is dropped before the part reads it; the server's own are kept while hydrating. */
export function dropAuthoredAttributes(...names: string[]) {
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  if (untracked(injectSsrState().hydrating)) return
  for (const name of names) element.removeAttribute(name)
}
