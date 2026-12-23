import type { Snippet } from 'svelte'
import type {
  CitationLabels,
  CitationNavigateDetails,
  CitationReference,
  CitationReferences,
  CitationSource,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'
import type {
  PopoverArrowProps,
  PopoverArrowState,
  PopoverChangeEventDetails,
  PopoverCloseProps,
  PopoverPopupProps,
  PopoverPopupState,
  PopoverPortalProps,
  PopoverPositionerState,
  PopoverRootActions,
  PopoverViewportProps,
  PopoverViewportState,
} from '../popover/types'

export type {
  CitationLabels,
  CitationNavigateDetails,
  CitationReference,
  CitationReferences,
  CitationSource,
}
export type CitationChangeEventDetails = PopoverChangeEventDetails
export type CitationRootActions = PopoverRootActions

export interface CitationRootProps<Value = CitationSource[]> {
  /** The sources. Their order is the numbering: the first is 1. */
  sources: readonly CitationSource[]
  /**
   * What each Trigger and NoteRef cites, in text order: a source id, or a list of ids. With it the
   * back links and the ids of the markers are in the server HTML. Name a marker that has an `id` of
   * your own as `{ sources, id }`.
   */
  references?: CitationReferences | undefined
  /** The texts of the parts. */
  labels?: Partial<CitationLabels> | undefined
  /** Called when a NoteRef, the ListLink or a BackLink is followed. */
  onNavigate?: ((details: CitationNavigateDetails) => void) | undefined
  /** Whether the popup is initially open. To render a controlled popup, use `open`. */
  defaultOpen?: boolean | undefined
  /** Whether the popup is currently open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /** Event handler called when the popup is opened or closed. */
  onOpenChange?: ((open: boolean, details: CitationChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the popup is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase after an externally controlled closing animation
   *   finishes. Call `preventUnmountOnClose()` in `onOpenChange` first.
   * - `close`: Closes the popup imperatively when called.
   */
  actionsRef?: { current: CitationRootActions | null } | undefined
  /** ID of the trigger that the popup is associated with. Controlled. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the popup is associated with initially. */
  defaultTriggerId?: string | null | undefined
  children?: Snippet<[{ payload: Value | undefined }]> | undefined
}

export interface CitationTriggerState {
  /** Whether the marker is disabled. */
  disabled: boolean
  /** Whether the popup is open and was opened by this marker. */
  open: boolean
  /** The number of sources the marker cites. */
  count: number
  /** Whether no source of the Root has the marker's ids. */
  unresolved: boolean
}

export interface CitationTriggerProps extends PartProps<CitationTriggerState> {
  /** The id of the source it cites, or a list of ids. */
  sources: string | readonly string[]
  /** Which of the markers with this first number it is, from 1. */
  occurrence?: number | undefined
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** Whether the popup also opens when a mouse rests on the marker. @default true */
  openOnHover?: boolean | undefined
  /** How long to wait before the popup may be opened on hover, in milliseconds. @default 300 */
  delay?: number | undefined
  /** How long to wait before closing a popup opened on hover, in milliseconds. @default 100 */
  closeDelay?: number | undefined
  /** The id of the marker, also the `triggerId` of a controlled popup. */
  id?: string | undefined
}

export interface CitationNoteRefState {
  /** Whether the marker was last navigated from or to. */
  active: boolean
  /** Whether no source of the Root has the marker's id. */
  unresolved: boolean
}

export interface CitationNoteRefProps extends PartProps<CitationNoteRefState> {
  /** The id of the source or note it refers to. */
  source: string
  /** Which of the markers with this first number it is, from 1. */
  occurrence?: number | undefined
}

export type CitationPortalProps = PopoverPortalProps
export interface CitationPositionerProps
  extends PartProps<PopoverPositionerState>, AnchorPositioningProps {}
export type CitationPositionerState = PopoverPositionerState

export interface CitationPopupState extends PopoverPopupState {
  /** The position of the source shown, from 1. */
  index: number
  /** The number of sources of the open marker. */
  count: number
}
export type CitationPopupProps = PopoverPopupProps

export type CitationArrowProps = PopoverArrowProps
export type CitationArrowState = PopoverArrowState
export type CitationViewportProps = PopoverViewportProps
export type CitationViewportState = PopoverViewportState
export type CitationCloseProps = PopoverCloseProps
export interface CitationCloseState {}

export interface CitationTitleState {}
export interface CitationTitleProps extends PartProps<CitationTitleState> {}

export interface CitationPageState {
  /** Whether the page is shown. */
  active: boolean
}
export interface CitationPageProps extends PartProps<CitationPageState> {
  /** The id of the source the page shows. It renders while the open marker cites it. */
  source: string
}

export interface CitationPagerState {
  /** Whether the pager is at its bound. */
  disabled: boolean
}
export interface CitationPreviousProps extends PartProps<CitationPagerState> {
  nativeButton?: boolean | undefined
}
export type CitationNextProps = CitationPreviousProps

export interface CitationStatusState {}
export interface CitationStatusProps extends PartProps<CitationStatusState> {}

export interface CitationListLinkState {}
export interface CitationListLinkProps extends PartProps<CitationListLinkState> {}

export interface CitationListState {}
export interface CitationListProps extends PartProps<CitationListState> {}

export interface CitationListItemState {
  /** Whether the entry was last navigated from or to. */
  active: boolean
  /** The number of the source. */
  number: number | undefined
  /** How many markers cite the source. */
  references: number
}
export interface CitationListItemProps extends PartProps<CitationListItemState> {
  /** The id of the source the entry describes. */
  source: string
}

export interface CitationBackLinkState {}
export interface CitationBackLinkProps extends PartProps<CitationBackLinkState> {
  /** Which of the markers that cite the source it goes to, from 1. */
  reference?: number | undefined
}
