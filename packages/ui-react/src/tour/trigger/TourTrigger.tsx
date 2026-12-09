'use client'
import type * as React from 'react'
import { tourParts } from '../root/TourRoot'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import type { TourHandle } from '@hamur/ui-dom/tour-primitive'

/**
 * A button that starts the tour.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export const TourTrigger = tourParts.Trigger as unknown as React.ForwardRefExoticComponent<
  Omit<TourTrigger.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface TourTriggerState {
  /**
   * Whether the tour is running.
   */
  open: boolean
  /**
   * Whether the trigger is disabled.
   */
  disabled: boolean
}

export interface TourTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TourTriggerState> {
  /**
   * The id of the step the tour starts at when this trigger opens it.
   */
  step?: string | undefined
  /**
   * A handle to associate the trigger with a tour rendered elsewhere.
   */
  handle?: TourHandle | undefined
  /**
   * Whether the trigger ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * ID of the trigger.
   */
  id?: string | undefined
}

export namespace TourTrigger {
  export type State = TourTriggerState
  export type Props = TourTriggerProps
}
