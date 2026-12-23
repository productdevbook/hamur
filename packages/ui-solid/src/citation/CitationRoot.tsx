import { createComponent, createUniqueId } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  CitationLabels,
  CitationNavigateDetails,
  CitationReferences,
  CitationSource,
} from '@hamur/ui-core'
import { citationPrimitive, citationTags } from '@hamur/ui-dom/citation'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import type { PopoverChangeEventDetails } from '../popover/context'

export const parts = anchoredPopupParts(
  citationPrimitive,
  citationTags,
  'Citation',
  undefined,
  undefined,
  () => {
    const baseId = `base-ui-${createUniqueId()}`
    return () => ({ baseId })
  },
)

export type CitationChangeEventDetails = PopoverChangeEventDetails

export interface CitationRootState {}

export interface CitationRootActions {
  unmount: () => void
  close: () => void
}

export interface CitationRootProps {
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
  /** Nodes, or a function that receives the sources of the open marker as `payload`. */
  children?: JSX.Element | ((arg: { payload: CitationSource[] | undefined }) => JSX.Element)
}

/**
 * Numbers the sources and groups the markers, the popup and the source list.
 * Doesn't render its own HTML element.
 */
export function CitationRoot(props: CitationRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}
