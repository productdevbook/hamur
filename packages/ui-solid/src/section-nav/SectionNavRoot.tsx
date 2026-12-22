import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { sectionNavPrimitive, sectionNavTags } from '@hamur/ui-dom/section-nav'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const sectionNavParts = createParts(sectionNavPrimitive, sectionNavTags)

/**
 * The navigation landmark of the sections. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<nav>` element.
 */
export function SectionNavRoot(props: SectionNavRootProps): JSX.Element {
  return createComponent(sectionNavParts.Root, props as never)
}

export interface SectionNavRootState {}

export interface SectionNavRootProps
  extends
    PartProps<SectionNavRootState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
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
export function SectionNavList(props: SectionNavListProps): JSX.Element {
  return createComponent(sectionNavParts.List, props as never)
}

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

export interface SectionNavListProps
  extends
    PartProps<SectionNavListState>,
    Omit<JSX.HTMLAttributes<HTMLUListElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SectionNavList {
  export type State = SectionNavListState
  export type Props = SectionNavListProps
}
