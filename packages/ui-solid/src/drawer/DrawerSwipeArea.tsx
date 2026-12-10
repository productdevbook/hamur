import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DrawerRoot'
import type { DrawerSwipeDirection } from './context'

export interface DrawerSwipeAreaState {
  /** Whether the drawer is currently open. */
  open: boolean
  /** Whether the swipe area is currently being swiped. */
  swiping: boolean
  /** The swipe direction that opens the drawer. */
  swipeDirection: DrawerSwipeDirection
  /** Whether the swipe area is disabled. */
  disabled: boolean
}

export interface DrawerSwipeAreaProps extends PartProps<DrawerSwipeAreaState> {
  /**
   * Whether the swipe area is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The swipe direction that opens the drawer.
   * Defaults to the opposite of `Drawer.Root` `swipeDirection`.
   */
  swipeDirection?: DrawerSwipeDirection | undefined
  /** The id of the swipe area. */
  id?: string | undefined
  [attribute: string]: any
}

/**
 * An invisible area that listens for swipe gestures to open the drawer.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerSwipeArea(props: DrawerSwipeAreaProps): JSX.Element {
  const generated = `base-ui-${createUniqueId()}`
  return createComponent(
    parts.SwipeArea,
    merge(props, {
      get key() {
        return props.id ?? generated
      },
    }) as never,
  )
}
