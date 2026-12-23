import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { alphabetIndexParts } from './AlphabetIndexRoot'

/**
 * The heading and the names under one letter. A letter pressed with the keyboard moves focus here.
 * Renders a `<div>` element.
 */
export function AlphabetIndexSection(props: AlphabetIndexSectionProps): JSX.Element {
  return createComponent(alphabetIndexParts.Section, props as never)
}

export interface AlphabetIndexSectionState {
  /**
   * Whether the reader is in this section.
   */
  active: boolean
}

export interface AlphabetIndexSectionProps
  extends
    PartProps<AlphabetIndexSectionState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The letter of the section: the `value` of its Item.
   */
  value: string
}

export namespace AlphabetIndexSection {
  export type State = AlphabetIndexSectionState
  export type Props = AlphabetIndexSectionProps
}
