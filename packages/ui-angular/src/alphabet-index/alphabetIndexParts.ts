import { ElementRef, inject } from '@angular/core'
import { alphabetIndexPrimitive } from '@hamur/ui-dom/alphabet-index'
import type { AlphabetIndexView } from '@hamur/ui-dom/alphabet-index'
import { useContent } from '../internals/content'
import { injectModel } from '../internals/instanceModel'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** The List takes no default name while the template names it (`aria-labelledby` may be bound). */
export function injectAlphabetIndexList(_owner?: object): PartHooks {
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

/** The Bubble says the letter under the pointer unless the template gave it content. */
export function injectAlphabetIndexBubble(_owner?: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const letter = injectModel(
    injectRoot(alphabetIndexPrimitive),
    (state: AlphabetIndexView) => state.bubble?.value,
  )
  let managed: boolean | undefined
  useContent(
    host,
    () => letter().value,
    () => (managed ??= host.childNodes.length === 0),
  )
  return {}
}
