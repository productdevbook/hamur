import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { alphabetIndexParts } from './AlphabetIndexRoot'

/**
 * A letter. It scrolls to its Section, and is `aria-current` while the reader is there.
 * Renders a `<button>` element.
 */
export function AlphabetIndexItem(props: AlphabetIndexItemProps): JSX.Element {
  return createComponent(alphabetIndexParts.Item, props as never)
}

export interface AlphabetIndexItemState {
  /**
   * Whether the reader is in the section of the letter.
   */
  active: boolean
  /**
   * Whether no name is under the letter.
   */
  disabled: boolean
}

export interface AlphabetIndexItemProps
  extends
    PartProps<AlphabetIndexItemState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'value' | 'disabled'
    > {
  /**
   * The letter: the `value` of the Section it scrolls to.
   */
  value: string
  /**
   * Whether no name is under the letter. The arrow keys skip it, and a pointer on it goes to the next
   * enabled letter.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace AlphabetIndexItem {
  export type State = AlphabetIndexItemState
  export type Props = AlphabetIndexItemProps
}
