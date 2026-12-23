import type {
  DrillDownMenuActivationDirection,
  DrillDownMenuPathChangeEventDetails,
  DrillDownMenuPosition,
} from '@hamur/ui-core'
import {
  drillDownMenuLevelPrimitive,
  drillDownMenuLevelTags,
  drillDownMenuPrimitive,
  drillDownMenuTags,
} from '@hamur/ui-dom/drill-down-menu'
import { createBareParts, createParts, injectInstance } from '../primitive'
import type { RootCapability } from '../primitive'

export type DrillDownMenuRootChangeEventDetails = DrillDownMenuPathChangeEventDetails
export type DrillDownMenuRootChangeEventReason = DrillDownMenuPathChangeEventDetails['reason']

export interface DrillDownMenuRootState {
  /** The direction of the last change of Level. */
  activationDirection: DrillDownMenuActivationDirection
  /** The number of open Levels below the root. */
  depth: number
}
export interface DrillDownMenuViewportState {}
export interface DrillDownMenuLevelState {
  /** Where the Level sits: shown, earlier in `path`, or not in it. */
  position: DrillDownMenuPosition
}
export interface DrillDownMenuBackState {}
export interface DrillDownMenuTitleState {}
export interface DrillDownMenuListState {}
export interface DrillDownMenuItemState {}
export interface DrillDownMenuLinkState {
  /** Whether the link is the current page. */
  active: boolean
}
export interface DrillDownMenuTriggerState {
  /** Whether its Level is in `path`. */
  open: boolean
}

/** A Level is given its menu's instance. */
const level: RootCapability = {
  props: {},
  before() {
    const menu = injectInstance(drillDownMenuPrimitive)
    if (!menu) {
      throw new Error(
        'Base UI: DrillDownMenuRootContext is missing. DrillDownMenu parts must be placed within <DrillDownMenu.Root>.',
      )
    }
    return () => ({ menu })
  },
  setup: () => ({ attrs: (attrs) => attrs, after: () => [] }),
}

const rootParts = createParts(drillDownMenuPrimitive, drillDownMenuTags)
const levelParts = createBareParts(drillDownMenuLevelPrimitive, drillDownMenuLevelTags, level, {
  // A life makes the Title bind after hydration: bound sooner, it names the List the server left unnamed.
  title: () => {},
})

/**
 * The navigation landmark around the Levels. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<nav>` element.
 */
export const DrillDownMenuRoot = rootParts.Root

/** Clips the Levels while they slide. Renders a `<div>` element. */
export const DrillDownMenuViewport = rootParts.Viewport

/** One list of the menu: every Level but the last of `path` is `inert`. Renders a `<div>` element. */
export const DrillDownMenuLevel = levelParts.Root

/** Goes back one Level. Renders a `<button>` element. */
export const DrillDownMenuBack = levelParts.Back

/**
 * The Level's heading: it names the List and takes focus when the Level opens.
 * Renders an `<h2>` element.
 */
export const DrillDownMenuTitle = levelParts.Title

/** The list of the Items, named by the Title. Renders a `<ul>` element. */
export const DrillDownMenuList = levelParts.List

/** One row: a Link, a Trigger, or both. Renders an `<li>` element. */
export const DrillDownMenuItem = levelParts.Item

/** The link to a page. Renders an `<a>` element. */
export const DrillDownMenuLink = levelParts.Link

/** Opens the Level with its `value`. Renders a `<button>` element. */
export const DrillDownMenuTrigger = levelParts.Trigger

export const DrillDownMenu = {
  Root: DrillDownMenuRoot,
  Viewport: DrillDownMenuViewport,
  Level: DrillDownMenuLevel,
  Back: DrillDownMenuBack,
  Title: DrillDownMenuTitle,
  List: DrillDownMenuList,
  Item: DrillDownMenuItem,
  Link: DrillDownMenuLink,
  Trigger: DrillDownMenuTrigger,
}
