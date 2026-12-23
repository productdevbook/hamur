'use client'
import * as React from 'react'
import type { DrillDownMenuPosition } from '@hamur/ui-core'
import {
  drillDownMenuLevelPrimitive,
  drillDownMenuLevelTags,
  drillDownMenuPrimitive,
} from '@hamur/ui-dom/drill-down-menu'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'

export const drillDownMenuLevelParts = createParts(
  drillDownMenuLevelPrimitive,
  drillDownMenuLevelTags,
)
const LevelRoot = drillDownMenuLevelParts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<DrillDownMenuLevel.Props, 'ref'> & React.RefAttributes<HTMLDivElement> & { menu: unknown }
>

/**
 * One list of the menu. Render the Levels next to each other: every one but the last of `path` is
 * `inert`.
 * Renders a `<div>` element.
 */
export const DrillDownMenuLevel = React.forwardRef(function DrillDownMenuLevel(
  componentProps: Omit<DrillDownMenuLevel.Props, 'ref'>,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const menu = useRootInstance(instanceContext(drillDownMenuPrimitive), 'DrillDownMenu')
  return <LevelRoot {...componentProps} ref={forwardedRef} menu={menu} />
})

export interface DrillDownMenuLevelState {
  /**
   * Where the Level sits: shown, earlier in `path`, or not in it.
   */
  position: DrillDownMenuPosition
}

export interface DrillDownMenuLevelProps extends BaseUIComponentProps<
  'div',
  DrillDownMenuLevelState
> {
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
export const DrillDownMenuBack =
  drillDownMenuLevelParts.Back as unknown as React.ForwardRefExoticComponent<
    Omit<DrillDownMenuBack.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface DrillDownMenuBackState {}

export interface DrillDownMenuBackProps
  extends NativeButtonProps, BaseUIComponentProps<'button', DrillDownMenuBackState> {}

export namespace DrillDownMenuBack {
  export type State = DrillDownMenuBackState
  export type Props = DrillDownMenuBackProps
}

/**
 * The Level's heading: it names the List and takes focus when the Level opens.
 * Renders an `<h2>` element.
 */
export const DrillDownMenuTitle =
  drillDownMenuLevelParts.Title as unknown as React.ForwardRefExoticComponent<
    Omit<DrillDownMenuTitle.Props, 'ref'> & React.RefAttributes<HTMLHeadingElement>
  >

export interface DrillDownMenuTitleState {}

export interface DrillDownMenuTitleProps extends BaseUIComponentProps<
  'h2',
  DrillDownMenuTitleState
> {}

export namespace DrillDownMenuTitle {
  export type State = DrillDownMenuTitleState
  export type Props = DrillDownMenuTitleProps
}

/**
 * The list of the Items, named by the Title.
 * Renders a `<ul>` element.
 */
export const DrillDownMenuList =
  drillDownMenuLevelParts.List as unknown as React.ForwardRefExoticComponent<
    Omit<DrillDownMenuList.Props, 'ref'> & React.RefAttributes<HTMLUListElement>
  >

export interface DrillDownMenuListState {}

export interface DrillDownMenuListProps extends BaseUIComponentProps<
  'ul',
  DrillDownMenuListState
> {}

export namespace DrillDownMenuList {
  export type State = DrillDownMenuListState
  export type Props = DrillDownMenuListProps
}

/**
 * One row: a Link, a Trigger, or both.
 * Renders an `<li>` element.
 */
export const DrillDownMenuItem =
  drillDownMenuLevelParts.Item as unknown as React.ForwardRefExoticComponent<
    Omit<DrillDownMenuItem.Props, 'ref'> & React.RefAttributes<HTMLLIElement>
  >

export interface DrillDownMenuItemState {}

export interface DrillDownMenuItemProps extends BaseUIComponentProps<
  'li',
  DrillDownMenuItemState
> {}

export namespace DrillDownMenuItem {
  export type State = DrillDownMenuItemState
  export type Props = DrillDownMenuItemProps
}

/**
 * The link to a page. Use `render` for a router's link.
 * Renders an `<a>` element.
 */
export const DrillDownMenuLink =
  drillDownMenuLevelParts.Link as unknown as React.ForwardRefExoticComponent<
    Omit<DrillDownMenuLink.Props, 'ref'> & React.RefAttributes<HTMLAnchorElement>
  >

export interface DrillDownMenuLinkState {
  /**
   * Whether the link is the current page.
   */
  active: boolean
}

export interface DrillDownMenuLinkProps extends BaseUIComponentProps<'a', DrillDownMenuLinkState> {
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
export const DrillDownMenuTrigger =
  drillDownMenuLevelParts.Trigger as unknown as React.ForwardRefExoticComponent<
    Omit<DrillDownMenuTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface DrillDownMenuTriggerState {
  /**
   * Whether its Level is in `path`.
   */
  open: boolean
}

export interface DrillDownMenuTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', DrillDownMenuTriggerState> {
  /**
   * The `value` of the Level it opens.
   */
  value: string
}

export namespace DrillDownMenuTrigger {
  export type State = DrillDownMenuTriggerState
  export type Props = DrillDownMenuTriggerProps
}
