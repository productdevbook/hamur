import { EMPTY_ARRAY } from '@hamur/ui-utils/empty'
import { contains } from '@hamur/ui-utils/shadowDom'
import { isElementVisible, isListIndexDisabled } from './listIndex'
import type { DisabledIndices } from './listIndex'
import { stopEvent } from './event'
import { Timeout } from './timeout'
import type { RefLike } from './types'

export interface TypeaheadParams {
  store: { select(key: 'anchorElement' | 'positionerElement'): any }
  open: boolean
  listRef: RefLike<Array<string | null>>
  elementsRef: RefLike<Array<HTMLElement | null>> | undefined
  activeIndex: number | null
  selectedIndex: number | null
  disabledIndices: DisabledIndices | undefined
  onMatch: ((index: number, event: any) => void) | undefined
  onTyping: ((isTyping: boolean) => void) | undefined
  resetMs: number
  /** Whether a character that does not go on with the typed text is matched on its own. */
  restarts?: boolean | undefined
  /** Whether a label matches what was typed. By default it starts with it, whatever the case. */
  matches?: ((label: string, typed: string) => boolean) | undefined
}

const startsWith = (label: string, typed: string) =>
  label.toLowerCase().startsWith(typed.toLowerCase())

/** Matches items as the user types, often used in tandem with list navigation. */
export class Typeahead {
  private timeout = new Timeout()
  private string = ''
  private prevIndex: number | null
  private matchIndex: number | null = null

  constructor(
    private getParams: () => TypeaheadParams,
    initialIndex: number,
  ) {
    this.prevIndex = initialIndex
  }

  dispose() {
    this.timeout.clear()
  }

  /** Whether a typing session is in progress (the typed string has not been reset yet). */
  get isTyping() {
    return this.string.length > 0
  }

  onKeyDown = (event: any) => {
    const { open, listRef, elementsRef, activeIndex, selectedIndex, disabledIndices, resetMs } =
      this.getParams()
    const { onMatch, onTyping, matches = startsWith } = this.getParams()

    function getElement(index: number) {
      return elementsRef?.current[index]
    }

    function isItemAvailable(index: number) {
      const element = getElement(index)
      if ((element && !isElementVisible(element)) || element?.matches(':disabled')) {
        return false
      }
      // Visibility and native disabled state are handled above; pass an empty
      // element list so `isListIndexDisabled` resolves only the explicit
      // `disabledIndices` (array/predicate) and skips its own fallbacks.
      // Consumers that don't pass `disabledIndices` keep matching every visible
      // item except native disabled elements provided through `elementsRef`.
      return disabledIndices == null || !isListIndexDisabled(EMPTY_ARRAY, index, disabledIndices)
    }

    function getMatchingIndex(list: Array<string | null>, string: string, startIndex = 0) {
      if (list.length === 0) {
        return -1
      }

      const normalizedStartIndex = ((startIndex % list.length) + list.length) % list.length

      for (let offset = 0; offset < list.length; offset += 1) {
        const index = (normalizedStartIndex + offset) % list.length
        const text = list[index]
        if (!text || !matches(text, string) || !isItemAvailable(index)) {
          continue
        }
        return index
      }
      return -1
    }

    const listContent = listRef.current

    if (this.string.length > 0 && event.key === ' ') {
      // Space should continue the in-progress typeahead session.
      stopEvent(event)
      onTyping?.(true)
    }

    if (this.string.length > 0 && this.string[0] !== ' ') {
      if (getMatchingIndex(listContent, this.string) === -1 && event.key !== ' ') {
        onTyping?.(false)
      }
    }

    if (
      listContent == null ||
      // Character key.
      event.key.length !== 1 ||
      // Modifier key.
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return
    }

    if (open && event.key !== ' ') {
      stopEvent(event)
      onTyping?.(true)
    }

    // Capture whether this is a new typing session before mutating the string.
    const isNewSession = this.string === ''
    if (isNewSession) {
      this.prevIndex = selectedIndex ?? activeIndex ?? -1
    }

    // Bail out if the list contains a word like "llama" or "aaron". TODO:
    // allow it in this case, too. Unavailable items are skipped while matching, so
    // they must be ignored here as well — otherwise a hidden or disabled double-letter
    // label would block rapid cycling through the available items.
    const allowRapidSuccessionOfFirstLetter = listContent.every((text, index) =>
      text && isItemAvailable(index) ? text[0]?.toLowerCase() !== text[1]?.toLowerCase() : true,
    )

    // Allows the user to cycle through items that start with the same letter
    // in rapid succession.
    if (allowRapidSuccessionOfFirstLetter && this.string === event.key) {
      this.string = ''
      this.prevIndex = this.matchIndex
    }

    this.string += event.key
    this.timeout.start(resetMs, () => {
      this.string = ''
      this.prevIndex = this.matchIndex
      onTyping?.(false)
    })

    // Compute the starting index for this search.
    // If this is a new typing session (string is empty), base it on the current
    // selection/active item; otherwise continue from the last matched index.
    const prevIndex = isNewSession ? (selectedIndex ?? activeIndex ?? -1) : this.prevIndex
    const startIndex = (prevIndex ?? 0) + 1

    let index = getMatchingIndex(listContent, this.string, startIndex)
    if (index === -1 && this.getParams().restarts) {
      this.string = event.key
      index = getMatchingIndex(listContent, this.string, startIndex)
    }

    if (index !== -1) {
      onMatch?.(index, event)
      this.matchIndex = index
    } else if (event.key !== ' ') {
      this.string = ''
      onTyping?.(false)
    }
  }

  onBlur = (event: any) => {
    const { store, onTyping } = this.getParams()
    const next = event.relatedTarget as Element | null
    const currentDomReferenceElement = store.select('anchorElement')
    const currentFloatingElement = store.select('positionerElement')
    const withinComposite =
      contains(currentDomReferenceElement, next) || contains(currentFloatingElement, next)

    // Keep the session if focus moves within the composite (reference <-> floating).
    if (withinComposite) {
      return
    }

    // End the current typing session when focus leaves the composite entirely.
    this.timeout.clear()
    this.string = ''
    this.prevIndex = this.matchIndex
    onTyping?.(false)
  }

  /** Ends the session when the popup closes without a selection to keep. */
  sync() {
    const { open, selectedIndex, onTyping } = this.getParams()
    if (!open && selectedIndex !== null) {
      return
    }

    this.timeout.clear()
    this.matchIndex = null

    if (this.string !== '') {
      this.string = ''
      onTyping?.(false)
    }
  }
}
