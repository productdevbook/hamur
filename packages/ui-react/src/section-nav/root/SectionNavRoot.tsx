'use client'
import type * as React from 'react'
import { sectionNavPrimitive, sectionNavTags } from '@hamur/ui-dom/section-nav'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const sectionNavParts = createParts(sectionNavPrimitive, sectionNavTags)

/**
 * The navigation landmark of the sections. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<nav>` element.
 */
export const SectionNavRoot = sectionNavParts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<SectionNavRoot.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface SectionNavRootState {}

export interface SectionNavRootProps extends BaseUIComponentProps<'nav', SectionNavRoot.State> {
  /**
   * Whether Left, Right, Home and End move focus between the Links, and to the first focusable
   * element of an entry of the List without one. Every Link stays in the tab order.
   * @default true
   */
  navigationKeys?: boolean | undefined
  /**
   * Whether a List that scrolls sideways keeps the active Link in view: on mount, when another Link
   * becomes active, and on a resize unless focus is on another Link. It never scrolls the page.
   * @default true
   */
  scrollActiveIntoView?: boolean | undefined
}

export namespace SectionNavRoot {
  export type State = SectionNavRootState
  export type Props = SectionNavRootProps
}

/**
 * The row of the Items. Give it `overflow-x: auto` to let it scroll, and a `position` for the
 * Indicator.
 * Renders a `<ul>` element.
 */
export const SectionNavList = sectionNavParts.List as unknown as React.ForwardRefExoticComponent<
  Omit<SectionNavList.Props, 'ref'> & React.RefAttributes<HTMLUListElement>
>

export interface SectionNavListState {
  /**
   * Whether the List scrolls and links are out of view on the start side.
   */
  overflowXStart: boolean
  /**
   * Whether the List scrolls and links are out of view on the end side.
   */
  overflowXEnd: boolean
}

export interface SectionNavListProps extends BaseUIComponentProps<'ul', SectionNavListState> {}

export namespace SectionNavList {
  export type State = SectionNavListState
  export type Props = SectionNavListProps
}
