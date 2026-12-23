import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DrillDownMenuPosition } from '@hamur/ui-core'
import {
  drillDownMenuLevelPrimitive,
  drillDownMenuLevelTags,
  drillDownMenuPrimitive,
} from '@hamur/ui-dom/drill-down-menu'
import type { PartProps } from '../internals/Element'
import { createParts, useRootInstance } from '../internals/primitive'

/** A Level makes its instance with the menu's. */
const menuOf = () => {
  const menu = useRootInstance(drillDownMenuPrimitive, 'DrillDownMenu')
  return () => ({ menu })
}

export const drillDownMenuLevelParts = createParts(
  drillDownMenuLevelPrimitive,
  drillDownMenuLevelTags,
  undefined,
  menuOf,
)

/**
 * One list of the menu. Render the Levels next to each other: every one but the last of `path` is
 * `inert`.
 * Renders a `<div>` element.
 */
export function DrillDownMenuLevel(props: DrillDownMenuLevelProps): JSX.Element {
  return createComponent(drillDownMenuLevelParts.Root, props as never)
}

export interface DrillDownMenuLevelState {
  /**
   * Where the Level sits: shown, earlier in `path`, or not in it.
   */
  position: DrillDownMenuPosition
}

export interface DrillDownMenuLevelProps
  extends
    PartProps<DrillDownMenuLevelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The id a Trigger and `path` name the Level by. The root Level has none.
   */
  value?: string | undefined
}

export namespace DrillDownMenuLevel {
  export type State = DrillDownMenuLevelState
  export type Props = DrillDownMenuLevelProps
}

/**
 * Goes back one Level. Give it the name of the Level it goes to as its text.
 * Renders a `<button>` element.
 */
export function DrillDownMenuBack(props: DrillDownMenuBackProps): JSX.Element {
  return createComponent(drillDownMenuLevelParts.Back, props as never)
}

export interface DrillDownMenuBackState {}

export interface DrillDownMenuBackProps
  extends
    PartProps<DrillDownMenuBackState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the
   * `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace DrillDownMenuBack {
  export type State = DrillDownMenuBackState
  export type Props = DrillDownMenuBackProps
}

/**
 * The Level's heading: it names the List and takes focus when the Level opens.
 * Renders an `<h2>` element.
 */
export function DrillDownMenuTitle(props: DrillDownMenuTitleProps): JSX.Element {
  return createComponent(drillDownMenuLevelParts.Title, props as never)
}

export interface DrillDownMenuTitleState {}

export interface DrillDownMenuTitleProps
  extends
    PartProps<DrillDownMenuTitleState>,
    Omit<JSX.HTMLAttributes<HTMLHeadingElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace DrillDownMenuTitle {
  export type State = DrillDownMenuTitleState
  export type Props = DrillDownMenuTitleProps
}

/**
 * The list of the Items, named by the Title.
 * Renders a `<ul>` element.
 */
export function DrillDownMenuList(props: DrillDownMenuListProps): JSX.Element {
  return createComponent(drillDownMenuLevelParts.List, props as never)
}

export interface DrillDownMenuListState {}

export interface DrillDownMenuListProps
  extends
    PartProps<DrillDownMenuListState>,
    Omit<JSX.HTMLAttributes<HTMLUListElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace DrillDownMenuList {
  export type State = DrillDownMenuListState
  export type Props = DrillDownMenuListProps
}

/**
 * One row: a Link, a Trigger, or both.
 * Renders an `<li>` element.
 */
export function DrillDownMenuItem(props: DrillDownMenuItemProps): JSX.Element {
  return createComponent(drillDownMenuLevelParts.Item, props as never)
}

export interface DrillDownMenuItemState {}

export interface DrillDownMenuItemProps
  extends
    PartProps<DrillDownMenuItemState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace DrillDownMenuItem {
  export type State = DrillDownMenuItemState
  export type Props = DrillDownMenuItemProps
}

/**
 * The link to a page. Use `render` for a router's link.
 * Renders an `<a>` element.
 */
export function DrillDownMenuLink(props: DrillDownMenuLinkProps): JSX.Element {
  return createComponent(drillDownMenuLevelParts.Link, props as never)
}

export interface DrillDownMenuLinkState {
  /**
   * Whether the link is the current page.
   */
  active: boolean
}

export interface DrillDownMenuLinkProps
  extends
    PartProps<DrillDownMenuLinkState>,
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the link is the current page: it gets `aria-current="page"` and `data-active`.
   * @default false
   */
  active?: boolean | undefined
}

export namespace DrillDownMenuLink {
  export type State = DrillDownMenuLinkState
  export type Props = DrillDownMenuLinkProps
}

/**
 * Opens the Level with its `value`.
 * Renders a `<button>` element.
 */
export function DrillDownMenuTrigger(props: DrillDownMenuTriggerProps): JSX.Element {
  return createComponent(drillDownMenuLevelParts.Trigger, props as never)
}

export interface DrillDownMenuTriggerState {
  /**
   * Whether its Level is in `path`.
   */
  open: boolean
}

export interface DrillDownMenuTriggerProps
  extends
    PartProps<DrillDownMenuTriggerState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'value'
    > {
  /**
   * The `value` of the Level it opens.
   */
  value: string

  /**
   * Whether the component renders a native `<button>` element when replacing it via the
   * `render` prop.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace DrillDownMenuTrigger {
  export type State = DrillDownMenuTriggerState
  export type Props = DrillDownMenuTriggerProps
}
