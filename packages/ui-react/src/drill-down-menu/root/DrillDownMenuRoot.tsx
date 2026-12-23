'use client'
import type * as React from 'react'
import type {
  DrillDownMenuActivationDirection,
  DrillDownMenuLabels,
  DrillDownMenuPathChangeEventDetails,
} from '@hamur/ui-core'
import { drillDownMenuPrimitive, drillDownMenuTags } from '@hamur/ui-dom/drill-down-menu'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const drillDownMenuParts = createParts(drillDownMenuPrimitive, drillDownMenuTags)

/**
 * The navigation landmark around the Levels. Name it with `aria-label` or `aria-labelledby`; use
 * `render` for a `<div>` inside a landmark that is already there.
 * Renders a `<nav>` element.
 */
export const DrillDownMenuRoot =
  drillDownMenuParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<DrillDownMenuRoot.Props, 'ref'> & React.RefAttributes<HTMLElement>
  >

export interface DrillDownMenuRootState {
  /**
   * The direction of the last change of Level.
   */
  activationDirection: DrillDownMenuActivationDirection
  /**
   * The number of open Levels below the root.
   */
  depth: number
}

export interface DrillDownMenuRootProps extends BaseUIComponentProps<
  'nav',
  DrillDownMenuRootState
> {
  /**
   * The values of the open Levels below the root, the last one shown. An empty array shows the
   * root. Use when controlled.
   */
  path?: string[] | undefined
  /**
   * The open Levels when the menu is first rendered, to start at the current page.
   * Use when uncontrolled.
   * @default []
   */
  defaultPath?: string[] | undefined
  /**
   * Event handler called before another Level is shown. `eventDetails.cancel()` keeps the Level.
   */
  onPathChange?:
    | ((path: string[], eventDetails: DrillDownMenuRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether Up, Down, Home and End move focus between the rows of the Level, the arrow toward the
   * end opens the focused Trigger and the arrow toward the start goes back.
   * @default true
   */
  navigationKeys?: boolean | undefined
  /**
   * The texts of the menu: `back`, the name of a Back with no text of its own ("Back").
   */
  labels?: Partial<DrillDownMenuLabels> | undefined
  /**
   * Event handler called once the slide to another Level has finished.
   */
  onPathChangeComplete?: ((path: string[]) => void) | undefined
}

export type DrillDownMenuRootChangeEventReason = DrillDownMenuPathChangeEventDetails['reason']
export type DrillDownMenuRootChangeEventDetails = DrillDownMenuPathChangeEventDetails

export namespace DrillDownMenuRoot {
  export type State = DrillDownMenuRootState
  export type Props = DrillDownMenuRootProps
  export type ChangeEventReason = DrillDownMenuRootChangeEventReason
  export type ChangeEventDetails = DrillDownMenuRootChangeEventDetails
}

/**
 * Clips the Levels while they slide.
 * Renders a `<div>` element.
 */
export const DrillDownMenuViewport =
  drillDownMenuParts.Viewport as unknown as React.ForwardRefExoticComponent<
    Omit<DrillDownMenuViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface DrillDownMenuViewportState {}

export interface DrillDownMenuViewportProps extends BaseUIComponentProps<
  'div',
  DrillDownMenuViewportState
> {}

export namespace DrillDownMenuViewport {
  export type State = DrillDownMenuViewportState
  export type Props = DrillDownMenuViewportProps
}
