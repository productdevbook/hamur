import { createMemo, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { alphabetIndexPrimitive } from '@hamur/ui-dom/alphabet-index'
import type { AlphabetIndexView } from '@hamur/ui-dom/alphabet-index'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

const selectLetter = (state: AlphabetIndexView) => state.bubble?.value

/**
 * The letter under the pointer, shown while it is down on the List and hidden from assistive
 * technology. Its text is the `value` of the letter unless it has children.
 * Renders a `<div>` element.
 */
export function AlphabetIndexBubble(props: AlphabetIndexBubbleProps): JSX.Element {
  const instance = useRootInstance(alphabetIndexPrimitive, 'AlphabetIndex')
  const letter = useSelect(instance, selectLetter)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      return children() === undefined ? letter() : children()
    },
  })
  return usePart(instance, 'bubble', part as UsePartProps, 'div')
}

export interface AlphabetIndexBubbleState {
  /**
   * Whether a pointer is down on the List.
   */
  open: boolean
  /**
   * The letter under the pointer.
   */
  value: string | null
}

export interface AlphabetIndexBubbleProps
  extends
    PartProps<AlphabetIndexBubbleState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace AlphabetIndexBubble {
  export type State = AlphabetIndexBubbleState
  export type Props = AlphabetIndexBubbleProps
}
