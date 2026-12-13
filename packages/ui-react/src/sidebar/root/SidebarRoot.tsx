'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import type { SidebarCollapsedTo, SidebarLabels, SidebarLength, SidebarSide } from '@hamur/ui-core'
import { sidebarPrimitive, sidebarTags } from '@hamur/ui-dom/sidebar'
import type { SidebarActions, SidebarHandle } from '@hamur/ui-dom/sidebar'
import { getSidebarPrehydrationScript } from '@hamur/ui-dom/sidebar-prehydration'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import { createParts, instanceContext } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'

/** With a local storage key, the prehydration script as the Root's last child (5.7). */
const sidebarRoot: RootCapability = (instance, _options, props) => {
  const script = getSidebarPrehydrationScript(instance.options as never)
  return {
    props: script
      ? {
          ...props,
          suppressHydrationWarning: true,
          children: (
            <React.Fragment>
              {props.children as React.ReactNode}
              <PrehydrationScript script={script} />
            </React.Fragment>
          ),
        }
      : props,
  }
}

export const sidebarParts = createParts(sidebarPrimitive, sidebarTags, sidebarRoot)
const SidebarContext = instanceContext(sidebarPrimitive)

/** A part the prehydration script writes to: its first render may differ from the server's. */
function scripted<P extends object>(Part: React.FC<P>) {
  return function ScriptedPart(props: P) {
    const instance = React.useContext(SidebarContext)
    const script = instance && getSidebarPrehydrationScript(instance.options as never)
    return <Part {...props} {...(script ? { suppressHydrationWarning: true } : null)} />
  }
}
const Root = sidebarParts.Root as React.FC<SidebarRoot.Props & { renderer: object }>
const RENDERER = { flushSync: ReactDOM.flushSync }

/**
 * Groups all parts of the sidebar and sets `--sidebar-width` on its element. Inline beside the
 * content on wide screens (expanded, a rail of icons or hidden), a modal drawer under
 * `drawerQuery`.
 * Renders a `<div>` element.
 */
export function SidebarRoot(componentProps: SidebarRoot.Props) {
  return <Root {...componentProps} renderer={RENDERER} />
}

export interface SidebarRootState {
  /**
   * Whether the sidebar is expanded, or the drawer open in drawer mode.
   */
  open: boolean
  /**
   * What the closed wide sidebar shows: `rail` or `hidden`; `null` while expanded or in drawer
   * mode.
   */
  collapsed: SidebarCollapsedTo | null
  /**
   * Whether the sidebar is a drawer: the drawer query matches.
   */
  drawer: boolean
  /**
   * The edge of the layout the sidebar is on.
   */
  side: SidebarSide
  /**
   * Whether the resize handle is being dragged.
   */
  resizing: boolean
}

export interface SidebarRootProps extends BaseUIComponentProps<'div', SidebarRootState> {
  /**
   * Whether the sidebar is expanded on wide screens. Closed, it shows as `collapsedTo`.
   *
   * To render an uncontrolled sidebar, use the `defaultOpen` prop instead.
   */
  open?: boolean | undefined
  /**
   * Whether the sidebar is initially expanded on wide screens.
   * @default true
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the sidebar is expanded or collapsed on wide screens.
   */
  onOpenChange?: ((open: boolean, eventDetails: SidebarRootChangeEventDetails) => void) | undefined
  /**
   * What a closed sidebar shows on wide screens: a rail of icons, or nothing.
   * @default 'rail'
   */
  collapsedTo?: SidebarCollapsedTo | undefined
  /**
   * Whether the drawer is open on narrow screens. It starts closed and closes when the drawer
   * query stops matching.
   */
  drawerOpen?: boolean | undefined
  /**
   * Event handler called when the drawer is opened or closed.
   */
  onDrawerOpenChange?:
    | ((open: boolean, eventDetails: SidebarRootDrawerChangeEventDetails) => void)
    | undefined
  /**
   * The media query under which the sidebar is a modal drawer; `null` never uses the drawer.
   * @default '(max-width: 767px)'
   */
  drawerQuery?: string | null | undefined
  /**
   * The edge of the layout the sidebar is on: the left in left-to-right, the right in
   * right-to-left for `start`.
   * @default 'start'
   */
  side?: SidebarSide | undefined
  /**
   * The expanded width in pixels. Use when controlled.
   */
  width?: number | undefined
  /**
   * The expanded width in pixels when initially rendered.
   * @default 256
   */
  defaultWidth?: number | undefined
  /**
   * Event handler called when the width changes.
   */
  onWidthChange?:
    | ((width: number, eventDetails: SidebarRootWidthChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called once a resize ends: a drag released, a key pressed.
   */
  onWidthCommitted?:
    | ((width: number, eventDetails: SidebarRootWidthChangeEventDetails) => void)
    | undefined
  /**
   * The smallest width: pixels, or a CSS length in `px`, `rem`, `em`, `vw`, `vh` or `%` of the
   * viewport.
   * @default 192
   */
  minWidth?: SidebarLength | undefined
  /**
   * The largest width, as `minWidth`; also capped by the viewport's width.
   * @default 480
   */
  maxWidth?: SidebarLength | undefined
  /**
   * Dragging narrower than this many pixels collapses the sidebar; `null` stops the drag at
   * `minWidth`.
   * @default null
   */
  collapseThreshold?: number | null | undefined
  /**
   * The pixels an arrow key moves the resize handle.
   * @default 8
   */
  step?: number | undefined
  /**
   * The pixels Shift with an arrow key, Page Up or Page Down move the resize handle.
   * @default 64
   */
  largeStep?: number | undefined
  /**
   * The keyboard shortcut that toggles the sidebar (`Mod` is Command on Apple platforms, Control
   * elsewhere); `null` turns it off.
   * @default 'Mod+B'
   */
  shortcut?: string | null | undefined
  /**
   * Keeps `open` and the width across reloads under this key while they are uncontrolled; off
   * when absent.
   */
  storageKey?: string | undefined
  /**
   * Where `storageKey` keeps the state: a cookie a server can read with `readSidebarStorage`, or
   * `localStorage`.
   * @default 'cookie'
   */
  storage?: 'cookie' | 'local' | undefined
  /**
   * Whether a press on a link in the drawer closes it.
   * @default true
   */
  closeOnNavigate?: boolean | undefined
  /**
   * Whether Up, Down, Home and End move between the items of a Nav.
   * @default true
   */
  navigationKeys?: boolean | undefined
  /**
   * The element the drawer focuses when it opens; the Panel by default.
   */
  initialFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((openType: string) => HTMLElement | boolean | null | void)
    | undefined
  /**
   * The element focused when the drawer closes, or when the panel is hidden with focus inside;
   * the Trigger by default.
   */
  finalFocus?:
    | boolean
    | React.RefObject<HTMLElement | null>
    | ((closeType: string) => HTMLElement | boolean | null | void)
    | undefined
  /**
   * A ref to imperative actions: `toggle`, `open`, `close`, `setWidth` and `resetWidth`.
   */
  actionsRef?: React.RefObject<SidebarActions | null> | undefined
  /**
   * The texts of the sidebar: `sidebar` ("Sidebar"), `trigger` ("Sidebar"), `close` ("Close
   * sidebar"), `width` ("{value} pixels") and `collapsed` ("Collapsed").
   */
  labels?: Partial<SidebarLabels> | undefined
  /**
   * A handle from `Sidebar.createHandle()`, to toggle the sidebar from outside the Root.
   */
  handle?: SidebarHandle | undefined
}

export type SidebarRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.closePress
  | typeof REASONS.keyboard
  | typeof REASONS.drag
  | typeof REASONS.imperativeAction
export type SidebarRootChangeEventDetails = BaseUIChangeEventDetails<SidebarRootChangeEventReason>
export type SidebarRootDrawerChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.closePress
  | typeof REASONS.escapeKey
  | typeof REASONS.outsidePress
  | typeof REASONS.focusOut
  | typeof REASONS.linkPress
  | typeof REASONS.swipe
  | typeof REASONS.keyboard
  | typeof REASONS.windowResize
  | typeof REASONS.imperativeAction
export type SidebarRootDrawerChangeEventDetails =
  BaseUIChangeEventDetails<SidebarRootDrawerChangeEventReason>
export type SidebarRootWidthChangeEventReason =
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction
export type SidebarRootWidthChangeEventDetails =
  BaseUIChangeEventDetails<SidebarRootWidthChangeEventReason>

export namespace SidebarRoot {
  export type State = SidebarRootState
  export type Props = SidebarRootProps
  export type Actions = SidebarActions
  export type ChangeEventReason = SidebarRootChangeEventReason
  export type ChangeEventDetails = SidebarRootChangeEventDetails
  export type DrawerChangeEventReason = SidebarRootDrawerChangeEventReason
  export type DrawerChangeEventDetails = SidebarRootDrawerChangeEventDetails
  export type WidthChangeEventReason = SidebarRootWidthChangeEventReason
  export type WidthChangeEventDetails = SidebarRootWidthChangeEventDetails
}

interface NamedProps {
  /**
   * The accessible name; the label of `labels` by default.
   */
  'aria-label'?: string | undefined
}

/**
 * A button that expands and collapses the sidebar, or opens the drawer. Named by
 * `labels.trigger` unless it has `aria-label` or `aria-labelledby`.
 * Renders a `<button>` element.
 */
export const SidebarTrigger = scripted(sidebarParts.Trigger) as unknown as (
  props: SidebarTrigger.Props,
) => React.JSX.Element

export interface SidebarTriggerProps
  extends NativeButtonProps, NamedProps, BaseUIComponentProps<'button', SidebarRootState> {}

export namespace SidebarTrigger {
  export type State = SidebarRootState
  export type Props = SidebarTriggerProps
}

/**
 * The sidebar itself: inline beside the content, `inert` while hidden; a modal dialog in drawer
 * mode.
 * Renders a `<div>` element.
 */
export const SidebarPanel = scripted(sidebarParts.Panel) as unknown as (
  props: SidebarPanel.Props,
) => React.JSX.Element

export interface SidebarPanelProps extends BaseUIComponentProps<'div', SidebarRootState> {
  /**
   * The drawer's accessible name; `labels.sidebar` by default.
   */
  'aria-label'?: string | undefined
}

export namespace SidebarPanel {
  export type State = SidebarRootState
  export type Props = SidebarPanelProps
}

/**
 * A button that collapses the sidebar, or closes the drawer. Render one in the Panel for the
 * drawer. Named by `labels.close` unless it has `aria-label` or `aria-labelledby`.
 * Renders a `<button>` element.
 */
export const SidebarClose = sidebarParts.Close as unknown as (
  props: SidebarClose.Props,
) => React.JSX.Element

export interface SidebarCloseProps
  extends NativeButtonProps, NamedProps, BaseUIComponentProps<'button', SidebarRootState> {}

export namespace SidebarClose {
  export type State = SidebarRootState
  export type Props = SidebarCloseProps
}

/**
 * The edge that resizes the sidebar: a focusable separator whose value is the width in pixels.
 * Hidden in drawer mode and while the sidebar is hidden.
 * Renders a `<div>` element.
 */
export const SidebarResizeHandle = scripted(sidebarParts.ResizeHandle) as unknown as (
  props: SidebarResizeHandle.Props,
) => React.JSX.Element

export interface SidebarResizeHandleProps
  extends NamedProps, BaseUIComponentProps<'div', SidebarRootState> {}

export namespace SidebarResizeHandle {
  export type State = SidebarRootState
  export type Props = SidebarResizeHandleProps
}

/**
 * An invisible area at the edge of the screen that opens the drawer with a swipe.
 * Renders a `<div>` element.
 */
export const SidebarSwipeArea = sidebarParts.SwipeArea as unknown as (
  props: SidebarSwipeArea.Props,
) => React.JSX.Element

export interface SidebarSwipeAreaProps extends BaseUIComponentProps<'div', SidebarRootState> {}

export namespace SidebarSwipeArea {
  export type State = SidebarRootState
  export type Props = SidebarSwipeAreaProps
}

/**
 * The top of the panel.
 * Renders a `<div>` element.
 */
export const SidebarHeader = sidebarParts.Header as unknown as (
  props: SidebarHeader.Props,
) => React.JSX.Element

export interface SidebarHeaderProps extends BaseUIComponentProps<'div', SidebarRootState> {}

export namespace SidebarHeader {
  export type State = SidebarRootState
  export type Props = SidebarHeaderProps
}

/**
 * The scrolling middle of the panel; scrolls the current item into view when it mounts.
 * Renders a `<div>` element.
 */
export const SidebarContent = sidebarParts.Content as unknown as (
  props: SidebarContent.Props,
) => React.JSX.Element

export interface SidebarContentProps extends BaseUIComponentProps<'div', SidebarRootState> {}

export namespace SidebarContent {
  export type State = SidebarRootState
  export type Props = SidebarContentProps
}

/**
 * The bottom of the panel.
 * Renders a `<div>` element.
 */
export const SidebarFooter = sidebarParts.Footer as unknown as (
  props: SidebarFooter.Props,
) => React.JSX.Element

export interface SidebarFooterProps extends BaseUIComponentProps<'div', SidebarRootState> {}

export namespace SidebarFooter {
  export type State = SidebarRootState
  export type Props = SidebarFooterProps
}

/**
 * A navigation landmark around menus; Up, Down, Home and End move between its items. Name it
 * with `aria-label` when there are several.
 * Renders a `<nav>` element.
 */
export const SidebarNav = sidebarParts.Nav as unknown as (
  props: SidebarNav.Props,
) => React.JSX.Element

export interface SidebarNavProps extends BaseUIComponentProps<'nav', SidebarRootState> {}

export namespace SidebarNav {
  export type State = SidebarRootState
  export type Props = SidebarNavProps
}

/**
 * A list of items; `data-level` is its depth, `1` at the top.
 * Renders a `<ul>` element.
 */
export const SidebarMenu = sidebarParts.Menu as unknown as (
  props: SidebarMenu.Props,
) => React.JSX.Element

export interface SidebarMenuProps extends BaseUIComponentProps<'ul', SidebarRootState> {}

export namespace SidebarMenu {
  export type State = SidebarRootState
  export type Props = SidebarMenuProps
}
