import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { bottomNavigationPrimitive, bottomNavigationTags } from '@hamur/ui-dom/bottom-navigation'
import type { BottomNavigationScrollContainer } from '@hamur/ui-dom/bottom-navigation'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const bottomNavigationParts = createParts(bottomNavigationPrimitive, bottomNavigationTags)

export interface BottomNavigationRootState {
  /**
   * Whether the bar is collapsed by scrolling.
   */
  collapsed: boolean
  /**
   * Whether an on-screen keyboard is open.
   */
  keyboardOpen: boolean
}

/**
 * The navigation landmark at the bottom of the screen. Name it with `aria-label` or
 * `aria-labelledby` when the page has another navigation landmark. While mounted it writes its
 * height to `--bottom-navigation-height` on the document element.
 * Renders a `<nav>` element.
 */
export function BottomNavigationRoot(props: BottomNavigationRootProps): JSX.Element {
  return createComponent(bottomNavigationParts.Root, props as never)
}

export interface BottomNavigationRootProps
  extends
    PartProps<BottomNavigationRootState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the bar collapses (`data-collapsed`) when the content scrolls down, or up for content
   * aligned to the bottom such as a chat. It expands again on a scroll back, at either end, when
   * focus enters it, on a press inside it and when the active Link changes.
   * @default 'never'
   */
  collapseOnScroll?: 'never' | 'down' | 'up' | undefined
  /**
   * The element whose scroll `collapseOnScroll` follows, or a function returning it. The
   * document's scrolling element by default.
   */
  scrollContainer?: BottomNavigationScrollContainer | undefined
  /**
   * Whether Left, Right, Home and End move focus between the Items: to the Link, or to the first
   * focusable element of an Item without one.
   * @default true
   */
  navigationKeys?: boolean | undefined
}

export namespace BottomNavigationRoot {
  export type State = BottomNavigationRootState
  export type Props = BottomNavigationRootProps
}

/**
 * The list of the Items.
 * Renders a `<ul>` element.
 */
export function BottomNavigationList(props: BottomNavigationListProps): JSX.Element {
  return createComponent(bottomNavigationParts.List, props as never)
}

export type BottomNavigationListState = BottomNavigationRootState

export interface BottomNavigationListProps
  extends
    PartProps<BottomNavigationListState>,
    Omit<JSX.HTMLAttributes<HTMLUListElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BottomNavigationList {
  export type State = BottomNavigationListState
  export type Props = BottomNavigationListProps
}
