import { ElementRef, inject } from '@angular/core'
import { tableOfContentsPrimitive } from '@hamur/ui-dom/table-of-contents'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** The landmark takes no default name while the template names it (`aria-labelledby` may be bound). */
export function injectTableOfContentsRoot(_owner?: object): PartHooks {
  const labelledBy = useObservedAttribute(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    'aria-labelledby',
  )
  return {
    props: (authored = {}) => ({
      'aria-label': authored['aria-label'],
      'aria-labelledby': labelledBy() ?? authored['aria-labelledby'],
    }),
  }
}

/** An Item is an instance of its own, linked to the Root's. */
export function injectTableOfContentsItem(_owner?: object): PartHooks {
  const root = injectRoot(tableOfContentsPrimitive)
  return { options: () => ({ root: instanceOf(root) }) }
}
