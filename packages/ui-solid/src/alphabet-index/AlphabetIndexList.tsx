import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { alphabetIndexParts } from './AlphabetIndexRoot'

/**
 * The strip of letters: a vertical toolbar with one tab stop. A pointer that slides over it scrolls to
 * each letter it reaches. Renders a `<div>` element.
 */
export function AlphabetIndexList(props: AlphabetIndexListProps): JSX.Element {
  return createComponent(alphabetIndexParts.List, props as never)
}

export interface AlphabetIndexListState {
  /**
   * Whether a pointer is down on the List.
   */
  scrubbing: boolean
}

export interface AlphabetIndexListProps
  extends
    PartProps<AlphabetIndexListState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace AlphabetIndexList {
  export type State = AlphabetIndexListState
  export type Props = AlphabetIndexListProps
}
