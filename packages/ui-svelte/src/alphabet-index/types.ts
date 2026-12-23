import type { AlphabetIndexLabels } from '@hamur/ui-core'
import type {
  AlphabetIndexActions,
  AlphabetIndexChangeDetails,
  AlphabetIndexChangeReason,
} from '@hamur/ui-dom/alphabet-index'
import type { PartProps } from '../internals/primitive.svelte'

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

export interface AlphabetIndexRootProps extends Omit<PartProps<AlphabetIndexRootState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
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
  actionsRef?: { current: AlphabetIndexRootActions | null } | undefined
  /**
   * The texts of the index: `list`, the name of the List when it has no `aria-label` or
   * `aria-labelledby` ("Alphabetical index").
   */
  labels?: Partial<AlphabetIndexLabels> | undefined
}

export interface AlphabetIndexSectionState {
  /**
   * Whether the reader is in this section.
   */
  active: boolean
}

export interface AlphabetIndexSectionProps extends Omit<
  PartProps<AlphabetIndexSectionState>,
  'ref'
> {
  ref?: HTMLDivElement | null | undefined
  /**
   * The letter of the section: the `value` of its Item.
   */
  value: string
}

export interface AlphabetIndexListState {
  /**
   * Whether a pointer is down on the List.
   */
  scrubbing: boolean
}

export interface AlphabetIndexListProps extends Omit<PartProps<AlphabetIndexListState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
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

export interface AlphabetIndexItemProps extends Omit<PartProps<AlphabetIndexItemState>, 'ref'> {
  ref?: HTMLButtonElement | null | undefined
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

export interface AlphabetIndexBubbleProps extends Omit<PartProps<AlphabetIndexBubbleState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
}
