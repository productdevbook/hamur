'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { storiesParts } from '../root/StoriesRoot'

/**
 * Stops and starts the stories; named by what pressing it does. Render it first, so it is the
 * first Tab stop.
 * Renders a `<button>` element.
 */
export const StoriesAutoplayControl =
  storiesParts.AutoplayControl as unknown as React.ForwardRefExoticComponent<
    Omit<StoriesAutoplayControl.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface StoriesAutoplayControlState {
  /** Whether the items play. */
  playing: boolean
}

export interface StoriesAutoplayControlProps extends BaseUIComponentProps<
  'button',
  StoriesAutoplayControlState
> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace StoriesAutoplayControl {
  export type State = StoriesAutoplayControlState
  export type Props = StoriesAutoplayControlProps
}

/**
 * Turns the sound off and on; named by what pressing it does.
 * Renders a `<button>` element.
 */
export const StoriesMuteButton =
  storiesParts.MuteButton as unknown as React.ForwardRefExoticComponent<
    Omit<StoriesMuteButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface StoriesMuteButtonState {
  /** Whether the media is muted. */
  muted: boolean
}

export interface StoriesMuteButtonProps extends BaseUIComponentProps<
  'button',
  StoriesMuteButtonState
> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace StoriesMuteButton {
  export type State = StoriesMuteButtonState
  export type Props = StoriesMuteButtonProps
}

/**
 * The zone that goes to the previous item, or starts the first one over. Pressing and holding it
 * pauses the current item instead. Render it beside the Viewport, not around content.
 * Renders a `<button>` element.
 */
export const StoriesPrevious = storiesParts.Previous as unknown as React.ForwardRefExoticComponent<
  Omit<StoriesPrevious.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface StoriesPreviousState {}

export interface StoriesPreviousProps extends BaseUIComponentProps<'button', StoriesPreviousState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace StoriesPrevious {
  export type State = StoriesPreviousState
  export type Props = StoriesPreviousProps
}

/**
 * The zone that goes to the next item. Pressing and holding it pauses the current item instead.
 * Render it beside the Viewport, not around content.
 * Renders a `<button>` element.
 */
export const StoriesNext = storiesParts.Next as unknown as React.ForwardRefExoticComponent<
  Omit<StoriesNext.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface StoriesNextState {}

export interface StoriesNextProps extends BaseUIComponentProps<'button', StoriesNextState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace StoriesNext {
  export type State = StoriesNextState
  export type Props = StoriesNextProps
}
