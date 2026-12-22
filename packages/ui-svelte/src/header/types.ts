import type { HeaderScrollPolicy } from '@hamur/ui-core'
import type {
  HeaderRowCompactChangeDetails,
  HeaderRowHiddenChangeDetails,
  HeaderStuckChangeDetails,
} from '@hamur/ui-dom/header'
import type { PartProps } from '../internals/primitive.svelte'

export interface HeaderRootState {
  /** Whether the header is shifted from its place to hold the top edge. */
  stuck: boolean
}

export interface HeaderRowState {
  /** What the Row does while the page scrolls. */
  scrollPolicy: HeaderScrollPolicy
  /** Whether a `hide` Row is moved out. It stays focusable. */
  hidden: boolean
  /** Whether a `compact` Row is compact. */
  compact: boolean
}

export type HeaderStuckChangeEventReason = HeaderStuckChangeDetails['reason']
export type HeaderStuckChangeEventDetails = HeaderStuckChangeDetails
export type HeaderRowHiddenChangeEventReason = HeaderRowHiddenChangeDetails['reason']
export type HeaderRowHiddenChangeEventDetails = HeaderRowHiddenChangeDetails
export type HeaderRowCompactChangeEventReason = HeaderRowCompactChangeDetails['reason']
export type HeaderRowCompactChangeEventDetails = HeaderRowCompactChangeDetails

export interface HeaderRootProps extends Omit<PartProps<HeaderRootState>, 'ref'> {
  ref?: HTMLElement | null | undefined
  /**
   * Whether the scroll container gets `scroll-padding` for the header, hidden Rows included, so focus
   * and anchors are not left under it. `false` leaves it to the app.
   * @default true
   */
  scrollPadding?: boolean | undefined
  /** Event handler called when the header starts or stops holding the top edge. */
  onStuckChange?:
    | ((stuck: boolean, eventDetails: HeaderStuckChangeEventDetails) => void)
    | undefined
}

export interface HeaderRowProps extends Omit<PartProps<HeaderRowState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
  /**
   * What the Row does while the page scrolls: `sticky` stays, `static` scrolls away with the page (the
   * leading Rows only), `hide` moves out on the way down and comes back on the way up, and `compact`
   * stays and gets `data-compact` once the page scrolled past it.
   * @default 'sticky'
   */
  scrollPolicy?: HeaderScrollPolicy | undefined
  /** Event handler called when a `hide` Row moves out or comes back. */
  onHiddenChange?:
    | ((hidden: boolean, eventDetails: HeaderRowHiddenChangeEventDetails) => void)
    | undefined
  /** Event handler called when a `compact` Row becomes compact or expands. */
  onCompactChange?:
    | ((compact: boolean, eventDetails: HeaderRowCompactChangeEventDetails) => void)
    | undefined
}
