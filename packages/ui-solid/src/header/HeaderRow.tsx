import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { HeaderScrollPolicy } from '@hamur/ui-core'
import { headerRowPrimitive, headerRowTags } from '@hamur/ui-dom/header'
import type {
  HeaderRowCompactChangeDetails,
  HeaderRowHiddenChangeDetails,
} from '@hamur/ui-dom/header'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(headerRowPrimitive, headerRowTags)

/**
 * One band of the header, with its own answer to scrolling. A hidden Row stays in the tab order and
 * comes back when focus enters the header.
 * Renders a `<div>` element.
 */
export function HeaderRow(props: HeaderRowProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface HeaderRowState {
  /**
   * What the Row does while the page scrolls.
   */
  scrollPolicy: HeaderScrollPolicy
  /**
   * Whether a `hide` Row is moved out. It stays focusable.
   */
  hidden: boolean
  /**
   * Whether a `compact` Row is compact.
   */
  compact: boolean
}

export type HeaderRowHiddenChangeEventReason = HeaderRowHiddenChangeDetails['reason']
export type HeaderRowHiddenChangeEventDetails = HeaderRowHiddenChangeDetails
export type HeaderRowCompactChangeEventReason = HeaderRowCompactChangeDetails['reason']
export type HeaderRowCompactChangeEventDetails = HeaderRowCompactChangeDetails

export interface HeaderRowProps
  extends
    PartProps<HeaderRowState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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

export namespace HeaderRow {
  export type State = HeaderRowState
  export type Props = HeaderRowProps
  export type HiddenChangeEventReason = HeaderRowHiddenChangeEventReason
  export type HiddenChangeEventDetails = HeaderRowHiddenChangeEventDetails
  export type CompactChangeEventReason = HeaderRowCompactChangeEventReason
  export type CompactChangeEventDetails = HeaderRowCompactChangeEventDetails
}
