'use client'
import * as React from 'react'
import { alphabetIndexPrimitive } from '@hamur/ui-dom/alphabet-index'
import type { AlphabetIndexView } from '@hamur/ui-dom/alphabet-index'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import { alphabetIndexParts } from '../root/AlphabetIndexRoot'

const Bubble = alphabetIndexParts.Bubble
const selectLetter = (state: AlphabetIndexView) => state.bubble?.value

/**
 * The letter under the pointer, shown while it is down on the List and hidden from assistive
 * technology. Its text is the `value` of the letter unless it has children.
 * Renders a `<div>` element.
 */
export const AlphabetIndexBubble = React.forwardRef(function AlphabetIndexBubble(
  props: AlphabetIndexBubble.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const instance = useRootInstance(instanceContext(alphabetIndexPrimitive), 'AlphabetIndex')
  const letter = useSelect(instance, selectLetter)
  return (
    <Bubble {...(props as object)} {...({ ref: forwardedRef } as object)}>
      {props.children ?? letter}
    </Bubble>
  )
})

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

export interface AlphabetIndexBubbleProps extends BaseUIComponentProps<
  'div',
  AlphabetIndexBubbleState
> {}

export namespace AlphabetIndexBubble {
  export type State = AlphabetIndexBubbleState
  export type Props = AlphabetIndexBubbleProps
}
