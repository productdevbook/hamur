'use client'
import * as React from 'react'
import type {
  CitationLabels,
  CitationNavigateDetails,
  CitationReferences,
  CitationSource,
  REASONS,
} from '@hamur/ui-core'
import { instanceContext } from '../../internals/primitive'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type {
  BaseUIChangeEventDetails,
  PayloadChildRenderFunction,
} from '../../internals/primitive-popup'
import { citationPrimitive, citationTags } from '@hamur/ui-dom/citation'

export const parts = anchoredPopupParts(citationPrimitive, citationTags, 'Citation')
export const CitationContext = instanceContext(citationPrimitive)

/**
 * Numbers the sources and groups the markers, the popup and the source list.
 * Doesn't render its own HTML element.
 */
export function CitationRoot(props: CitationRoot.Props): React.JSX.Element {
  const id = React.useId()
  return <parts.Root {...props} baseId={`base-ui-${id}`} />
}

export interface CitationRootState {}

export interface CitationRootProps {
  /**
   * The sources. Their order is the numbering: the first is 1. Add new ones at the end, so no
   * number changes while text streams.
   */
  sources: readonly CitationSource[]
  /**
   * What each Trigger and NoteRef cites, in text order: a source id, or a list of ids for a marker
   * with several. With it the back links and the ids of the markers are in the server HTML;
   * without it the back links appear after the markers mount. Name a marker that has an `id` of your
   * own as `{ sources, id }`.
   */
  references?: CitationReferences | undefined
  /**
   * The texts of the parts, with `{number}`, `{numbers}`, `{title}`, `{index}`, `{count}` and
   * `{letter}` replaced where they apply.
   */
  labels?: Partial<CitationLabels> | undefined
  /**
   * Called when a NoteRef, the ListLink or a BackLink is followed.
   * Call `details.event.preventDefault()` to stop the navigation and the focus move.
   */
  onNavigate?: ((details: CitationNavigateDetails) => void) | undefined
  /**
   * Whether the popup is initially open.
   *
   * To render a controlled popup, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Whether the popup is currently open.
   */
  open?: boolean | undefined
  /**
   * Event handler called when the popup is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: CitationRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popup is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the popup after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the popup completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the popup imperatively when called.
   */
  actionsRef?: React.RefObject<CitationRoot.Actions | null> | undefined
  /**
   * ID of the trigger that the popup is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled popup.
   * There's no need to specify this prop when the popup is uncontrolled (that is, when the `open` prop is not set).
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the popup is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open popup.
   */
  defaultTriggerId?: string | null | undefined
  /**
   * The text, the popup and the list.
   * This can be a regular React node or a render function that receives the sources of the open marker as `payload`.
   */
  children?: React.ReactNode | PayloadChildRenderFunction<CitationSource[]>
}

export interface CitationRootActions {
  unmount: () => void
  close: () => void
}

export type CitationRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.triggerHover
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.closePress
  | typeof REASONS.focusOut
  | typeof REASONS.linkPress
  | typeof REASONS.missing
  | typeof REASONS.imperativeAction
  | typeof REASONS.none
export type CitationRootChangeEventDetails =
  BaseUIChangeEventDetails<CitationRoot.ChangeEventReason> & {
    /** Prevents the popup from unmounting until the `unmount` action is called. */
    preventUnmountOnClose: () => void
  }

export namespace CitationRoot {
  export type State = CitationRootState
  export type Props = CitationRootProps
  export type Actions = CitationRootActions
  export type ChangeEventReason = CitationRootChangeEventReason
  export type ChangeEventDetails = CitationRootChangeEventDetails
}
