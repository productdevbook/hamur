import { createTextVNode } from 'vue'
import type { VNode } from 'vue'
import type { AlphabetIndexLabels } from '@hamur/ui-core'
import { alphabetIndexPrimitive, alphabetIndexTags } from '@hamur/ui-dom/alphabet-index'
import type {
  AlphabetIndexActions,
  AlphabetIndexChangeDetails,
  AlphabetIndexChangeReason,
  AlphabetIndexView,
} from '@hamur/ui-dom/alphabet-index'
import { labelledLife } from '../labelledLife'
import { createParts, useOption } from '../primitive'
import type { PartLife, Parts } from '../primitive'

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
export interface AlphabetIndexSectionState {
  /**
   * Whether the reader is in this section.
   */
  active: boolean
}
export interface AlphabetIndexListState {
  /**
   * Whether a pointer is down on the List.
   */
  scrubbing: boolean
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

const selectLetter = (state: AlphabetIndexView) => state.bubble?.value ?? ''

const bubbleLife: PartLife = (instance) => {
  const letter = useOption(instance, selectLetter)
  return {
    children: (slot) => slot ?? (() => [createTextVNode(letter.value)] as unknown as VNode[]),
  }
}

const lives = {
  list: labelledLife(),
  bubble: bubbleLife,
}

/** The parts of an Alphabet Index, written out so that a declaration file names them. */
export type AlphabetIndexParts = Parts<
  typeof alphabetIndexPrimitive,
  typeof alphabetIndexTags,
  {},
  typeof lives
>

const parts: AlphabetIndexParts = createParts(
  alphabetIndexPrimitive,
  alphabetIndexTags,
  undefined,
  lives,
)

/**
 * Groups the Sections of a list and the strip of letters beside it, and follows the scroll. A grouped
 * `Virtualizer` inside it, its group keys the letters, takes the place of the Sections.
 * Renders a `<div>` element.
 */
export const AlphabetIndexRoot = parts.Root

/**
 * The heading and the names under one letter. A letter pressed with the keyboard moves focus here.
 * Renders a `<div>` element.
 */
export const AlphabetIndexSection = parts.Section

/**
 * The strip of letters: a vertical toolbar with one tab stop. A pointer that slides over it scrolls to
 * each letter it reaches. Renders a `<div>` element.
 */
export const AlphabetIndexList = parts.List

/**
 * A letter. It scrolls to its Section, and is `aria-current` while the reader is there.
 * Renders a `<button>` element.
 */
export const AlphabetIndexItem = parts.Item

/**
 * The letter under the pointer, shown while it is down on the List and hidden from assistive
 * technology. Its text is the `value` of the letter unless it has children.
 * Renders a `<div>` element.
 */
export const AlphabetIndexBubble = parts.Bubble

export const AlphabetIndex = {
  Root: AlphabetIndexRoot,
  Section: AlphabetIndexSection,
  List: AlphabetIndexList,
  Item: AlphabetIndexItem,
  Bubble: AlphabetIndexBubble,
}
