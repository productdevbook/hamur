'use client'
import * as React from 'react'
import { citationTags, getCitationText } from '@hamur/ui-dom/citation'
import { usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import type { PopoverArrow } from '../../popover/arrow/PopoverArrow'
import type { PopoverClose } from '../../popover/close/PopoverClose'
import type { PopoverPopup } from '../../popover/popup/PopoverPopup'
import type { PopoverPortal } from '../../popover/portal/PopoverPortal'
import type { PopoverPositioner } from '../../popover/positioner/PopoverPositioner'
import type { PopoverViewport } from '../../popover/viewport/PopoverViewport'
import { CitationContext, parts } from '../root/CitationRoot'

type Part<Props> = React.ForwardRefExoticComponent<Props & React.RefAttributes<HTMLElement>>

/**
 * A portal element that moves the popup to a different part of the DOM.
 * Renders a `<div>` element.
 */
export const CitationPortal = parts.Portal as unknown as Part<PopoverPortal.Props>
/**
 * Positions the popup against the open marker.
 * Renders a `<div>` element.
 */
export const CitationPositioner = parts.Positioner as unknown as Part<PopoverPositioner.Props>
/**
 * The dialog that shows the sources of the open marker, named by the Title.
 * Renders a `<div>` element.
 */
export const CitationPopup = parts.Popup as unknown as Part<CitationPopupProps>
/**
 * An element positioned against the open marker.
 * Renders a `<div>` element.
 */
export const CitationArrow = parts.Arrow as unknown as Part<PopoverArrow.Props>
/**
 * Animates the content of the popup when another marker takes it over.
 * Renders a `<div>` element.
 */
export const CitationViewport = parts.Viewport as unknown as Part<PopoverViewport.Props>
/**
 * A button that closes the popup.
 * Renders a `<button>` element.
 */
export const CitationClose = parts.Close as unknown as Part<PopoverClose.Props>

const Title = parts.Title

/**
 * The heading that names the popup. Its text is the number of the source shown unless it has
 * children.
 * Renders an `<h2>` element.
 */
export function CitationTitle(props: CitationTitle.Props): React.JSX.Element {
  const instance = useRootInstance(CitationContext, 'Citation')
  const text = useSelect(instance, (state, options) => getCitationText('title', state, options))
  return <Title {...props}>{props.children ?? text}</Title>
}

/**
 * The content of one source, shown when the pager is on it. It renders while the open marker
 * cites the source.
 * Renders a `<div>` element.
 */
export function CitationPage(componentProps: CitationPage.Props): React.ReactElement | null {
  const instance = useRootInstance(CitationContext, 'Citation')
  const key = React.useId()
  const own = { ...componentProps, partKey: key } as UsePartProps
  return usePart(instance, 'page', own, citationTags.page)
}

/**
 * A button that shows the previous source. It renders nothing when the marker has one source.
 * Renders a `<button>` element.
 */
export const CitationPrevious = parts.Previous as unknown as Part<CitationPagerProps>
/**
 * A button that shows the next source. It renders nothing when the marker has one source.
 * Renders a `<button>` element.
 */
export const CitationNext = parts.Next as unknown as Part<CitationPagerProps>
/**
 * A live region that announces the position after each page change. It is empty until the first.
 * Renders a `<div>` element.
 */
export const CitationStatus = parts.Status as unknown as Part<CitationStatusProps>

/**
 * A link from the popup to the entry of the source shown. It closes the popup and moves the
 * focus to the entry.
 * Renders an `<a>` element.
 */
export function CitationListLink(
  componentProps: CitationListLink.Props,
): React.ReactElement | null {
  const instance = useRootInstance(CitationContext, 'Citation')
  const text = useSelect(instance, (state, options) => getCitationText('listLink', state, options))
  const own = { ...componentProps, children: componentProps.children ?? text } as UsePartProps
  return usePart(instance, 'listLink', own, citationTags.listLink)
}

export interface CitationPopupState extends PopoverPopup.State {
  /**
   * The position of the source shown, from 1.
   */
  index: number
  /**
   * The number of sources of the open marker.
   */
  count: number
}

export interface CitationPopupProps extends BaseUIComponentProps<'div', CitationPopupState> {
  /**
   * Determines the element to focus when the popup is opened by a press or a key.
   * By default, focus moves to the popup itself, so its title is read first.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus to the popup.
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` or `null` for the popup, or `false`/`undefined` to do nothing.
   */
  initialFocus?: PopoverPopup.Props['initialFocus']
  /**
   * Determines the element to focus when the popup is closed.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` for the default behavior, or `false`/`undefined` to do
   *   nothing.
   */
  finalFocus?: PopoverPopup.Props['finalFocus']
}

export interface CitationTitleState {}

export interface CitationTitleProps extends BaseUIComponentProps<'h2', CitationTitleState> {}

export interface CitationPageState {
  /**
   * Whether the page is shown.
   */
  active: boolean
}

export interface CitationPageProps extends BaseUIComponentProps<'div', CitationPageState> {
  /**
   * The id of the source the page shows. It renders while the open marker cites it.
   */
  source: string
}

export interface CitationPagerState {
  /**
   * Whether the pager is at its bound.
   */
  disabled: boolean
}

export interface CitationPagerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CitationPagerState> {}

export interface CitationStatusState {}

export interface CitationStatusProps extends Omit<
  BaseUIComponentProps<'div', CitationStatusState>,
  'children'
> {}

export interface CitationListLinkState {}

export interface CitationListLinkProps extends BaseUIComponentProps<'a', CitationListLinkState> {}

export namespace CitationPortal {
  export type Props = PopoverPortal.Props
  export type State = PopoverPortal.State
}
export namespace CitationPositioner {
  export type Props = PopoverPositioner.Props
  export type State = PopoverPositioner.State
}
export namespace CitationPopup {
  export type Props = CitationPopupProps
  export type State = CitationPopupState
}
export namespace CitationArrow {
  export type Props = PopoverArrow.Props
  export type State = PopoverArrow.State
}
export namespace CitationViewport {
  export type Props = PopoverViewport.Props
  export type State = PopoverViewport.State
}
export namespace CitationClose {
  export type Props = PopoverClose.Props
  export type State = PopoverClose.State
}
export namespace CitationTitle {
  export type Props = CitationTitleProps
  export type State = CitationTitleState
}
export namespace CitationPage {
  export type Props = CitationPageProps
  export type State = CitationPageState
}
export namespace CitationPrevious {
  export type Props = CitationPagerProps
  export type State = CitationPagerState
}
export namespace CitationNext {
  export type Props = CitationPagerProps
  export type State = CitationPagerState
}
export namespace CitationStatus {
  export type Props = CitationStatusProps
  export type State = CitationStatusState
}
export namespace CitationListLink {
  export type Props = CitationListLinkProps
  export type State = CitationListLinkState
}
