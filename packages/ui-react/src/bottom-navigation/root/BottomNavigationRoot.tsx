'use client'
import type * as React from 'react'
import { bottomNavigationPrimitive, bottomNavigationTags } from '@hamur/ui-dom/bottom-navigation'
import type { BottomNavigationScrollContainer } from '@hamur/ui-dom/bottom-navigation'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const bottomNavigationParts = createParts(bottomNavigationPrimitive, bottomNavigationTags)

/**
 * The navigation landmark at the bottom of the screen. Name it with `aria-label` or
 * `aria-labelledby` when the page has another navigation landmark. While mounted it writes its
 * height to `--bottom-navigation-height` on the document element.
 * Renders a `<nav>` element.
 */
export const BottomNavigationRoot =
  bottomNavigationParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<BottomNavigationRoot.Props, 'ref'> & React.RefAttributes<HTMLElement>
  >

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

export interface BottomNavigationRootProps extends BaseUIComponentProps<
  'nav',
  BottomNavigationRootState
> {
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
   * @default null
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
export const BottomNavigationList =
  bottomNavigationParts.List as unknown as React.ForwardRefExoticComponent<
    Omit<BottomNavigationList.Props, 'ref'> & React.RefAttributes<HTMLUListElement>
  >

export type BottomNavigationListState = BottomNavigationRoot.State

export interface BottomNavigationListProps extends BaseUIComponentProps<
  'ul',
  BottomNavigationList.State
> {}

export namespace BottomNavigationList {
  export type State = BottomNavigationListState
  export type Props = BottomNavigationListProps
}
