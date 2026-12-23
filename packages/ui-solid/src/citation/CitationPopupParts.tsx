import { createComponent, createMemo, createUniqueId, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { citationPrimitive } from '@hamur/ui-dom/citation'
import type { AnchorPositioningProps, PartProps } from '../internals/primitive-popup'
import { useRootInstance } from '../internals/primitive'
import { parts } from './CitationRoot'
import {
  activeTriggerOf,
  labelsOf,
  pagedOf,
  payloadOf,
  sourcesOf,
  useCitationText,
} from './useCitationText'

export interface CitationPortalProps extends PartProps<Record<string, never>> {
  /** Keeps the portal mounted while the popup is closed. */
  keepMounted?: boolean | undefined
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
  children?: JSX.Element
  [attribute: string]: any
}

/** A portal element that moves the popup to a different part of the DOM. Renders a `<div>`. */
export function CitationPortal(props: CitationPortalProps): JSX.Element {
  return createComponent(parts.Portal, props as never)
}

export interface CitationPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  instant: string | undefined
}

export interface CitationPositionerProps
  extends PartProps<CitationPositionerState>, AnchorPositioningProps {
  [attribute: string]: any
}

/** Positions the popup against the open marker. Renders a `<div>`. */
export function CitationPositioner(props: CitationPositionerProps): JSX.Element {
  return createComponent(parts.Positioner, props as never)
}

export interface CitationPopupState {
  open: boolean
  side: string
  align: string
  transitionStatus: 'starting' | 'ending' | undefined
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
  /** The position of the source shown, from 1. */
  index: number
  /** The number of sources of the open marker. */
  count: number
}

export interface CitationPopupProps extends PartProps<CitationPopupState> {
  /**
   * The element to focus when the popup is opened by a press or a key. By default, the popup
   * itself, so its title is read first.
   */
  initialFocus?: any
  /** The element to focus when the popup is closed. */
  finalFocus?: any
  [attribute: string]: any
}

/** The dialog that shows the sources of the open marker, named by the Title. Renders a `<div>`. */
export function CitationPopup(props: CitationPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}

export interface CitationArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface CitationArrowProps extends PartProps<CitationArrowState> {
  [attribute: string]: any
}

/** An element positioned against the open marker. Renders a `<div>`. */
export function CitationArrow(props: CitationArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}

export interface CitationViewportState {
  activationDirection: string | undefined
  transitioning: boolean
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
}

export interface CitationViewportProps extends PartProps<CitationViewportState> {
  [attribute: string]: any
}

/** Animates the content of the popup when another marker takes it over. Renders a `<div>`. */
export function CitationViewport(props: CitationViewportProps): JSX.Element {
  return createComponent(parts.Viewport, props as never)
}

export interface CitationCloseState {}

export interface CitationCloseProps extends PartProps<CitationCloseState> {
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/** A button that closes the popup. Renders a `<button>`. */
export function CitationClose(props: CitationCloseProps): JSX.Element {
  return createComponent(parts.Close, props as never)
}

export interface CitationTitleState {}

export interface CitationTitleProps extends PartProps<CitationTitleState> {
  [attribute: string]: any
}

/**
 * The heading that names the popup. Its text is the number of the source shown unless it has
 * children. Renders an `<h2>`.
 */
export function CitationTitle(props: CitationTitleProps): JSX.Element {
  const instance = useRootInstance(citationPrimitive, 'Citation')
  const text = useCitationText(instance, 'title', [
    sourcesOf,
    labelsOf,
    pagedOf,
    payloadOf,
    activeTriggerOf,
  ])
  const children = createMemo(() => props.children)
  return createComponent(
    parts.Title,
    merge(omit(props, 'children'), {
      get children() {
        return children() ?? text()
      },
    }) as never,
  )
}

export interface CitationPageState {
  /** Whether the page is shown. */
  active: boolean
}

export interface CitationPageProps extends PartProps<CitationPageState> {
  /** The id of the source the page shows. It renders while the open marker cites it. */
  source: string
  [attribute: string]: any
}

/** The content of one source, shown when the pager is on it. Renders a `<div>`. */
export function CitationPage(props: CitationPageProps): JSX.Element {
  const key = createUniqueId()
  return createComponent(parts.Page, merge(props, { key }) as never)
}

export interface CitationPagerState {
  /** Whether the pager is at its bound. */
  disabled: boolean
}

export interface CitationPagerProps extends PartProps<CitationPagerState> {
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/** Shows the previous source. Nothing with one source. Renders a `<button>`. */
export function CitationPrevious(props: CitationPagerProps): JSX.Element {
  return createComponent(parts.Previous, props as never)
}

/** Shows the next source. Nothing with one source. Renders a `<button>`. */
export function CitationNext(props: CitationPagerProps): JSX.Element {
  return createComponent(parts.Next, props as never)
}

export interface CitationStatusState {}

export interface CitationStatusProps extends PartProps<CitationStatusState> {
  [attribute: string]: any
}

/** Announces the position after each page change. Renders a `<div>`. */
export function CitationStatus(props: CitationStatusProps): JSX.Element {
  return createComponent(parts.Status, omit(props, 'children') as never)
}

export interface CitationListLinkState {}

export interface CitationListLinkProps extends PartProps<CitationListLinkState> {
  [attribute: string]: any
}

/** A link from the popup to the entry of the source shown. Renders an `<a>`. */
export function CitationListLink(props: CitationListLinkProps): JSX.Element {
  const instance = useRootInstance(citationPrimitive, 'Citation')
  const text = useCitationText(instance, 'listLink', [labelsOf])
  const children = createMemo(() => props.children)
  return createComponent(
    parts.ListLink,
    merge(omit(props, 'children'), {
      get children() {
        return children() ?? text()
      },
    }) as never,
  )
}
