'use client'
import type * as React from 'react'
import { alphabetIndexPrimitive, alphabetIndexTags } from '@hamur/ui-dom/alphabet-index'
import type {
  AlphabetIndexActions,
  AlphabetIndexChangeDetails,
  AlphabetIndexChangeReason,
} from '@hamur/ui-dom/alphabet-index'
import type { AlphabetIndexLabels } from '@hamur/ui-core'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const alphabetIndexParts = createParts(alphabetIndexPrimitive, alphabetIndexTags)

/**
 * Groups the Sections of a list and the strip of letters beside it, and follows the scroll. A grouped
 * `Virtualizer` inside it, its group keys the letters, takes the place of the Sections.
 * Renders a `<div>` element.
 */
export const AlphabetIndexRoot =
  alphabetIndexParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<AlphabetIndexRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export type { AlphabetIndexLabels }
export type AlphabetIndexRootActions = AlphabetIndexActions
export type AlphabetIndexRootValueChangeEventReason = AlphabetIndexChangeReason
export type AlphabetIndexRootValueChangeEventDetails = AlphabetIndexChangeDetails

export interface AlphabetIndexRootState {
  /**
   * The value of the active Section.
   */
  value: string | null
  /**
   * Whether a pointer is down on the List.
   */
  scrubbing: boolean
}

export interface AlphabetIndexRootProps extends BaseUIComponentProps<
  'div',
  AlphabetIndexRootState
> {
  /**
   * The value of the active Section, or `null` for none. It marks the Item and the Section, and never
   * scrolls. The server marks the default one.
   */
  value?: string | null | undefined
  /**
   * The value of the Section that is active at first, when the component is uncontrolled.
   * @default null
   */
  defaultValue?: string | null | undefined
  /**
   * Event handler called when the active Section changes.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: AlphabetIndexRootValueChangeEventDetails) => void)
    | undefined
  /**
   * A ref to imperative actions: `scrollToSection(value)`.
   */
  actionsRef?: React.RefObject<AlphabetIndexRootActions | null> | undefined
  /**
   * The texts of the index: `list`, the name of the List when it has no `aria-label` or
   * `aria-labelledby` ("Alphabetical index").
   */
  labels?: Partial<AlphabetIndexLabels> | undefined
}

export namespace AlphabetIndexRoot {
  export type State = AlphabetIndexRootState
  export type Props = AlphabetIndexRootProps
  export type Actions = AlphabetIndexRootActions
  export type ValueChangeEventReason = AlphabetIndexRootValueChangeEventReason
  export type ValueChangeEventDetails = AlphabetIndexRootValueChangeEventDetails
  export type Labels = AlphabetIndexLabels
}
