'use client'
import type * as React from 'react'
import type { SwipeDirection } from '@hamur/ui-core'
import { drawerPrimitive, drawerTags } from '@hamur/ui-dom/drawer'
import type { UsePartProps } from '../../internals/primitive'
import { useId } from '@hamur/ui-utils/useId'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps } from '../../internals/primitive-popup'

const parts = popupParts(drawerPrimitive, drawerTags, 'Drawer')

type DrawerSwipeDirection = SwipeDirection

/**
 * An invisible area that listens for swipe gestures to open the drawer.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export const DrawerSwipeArea = function DrawerSwipeArea(props: UsePartProps) {
  return parts.SwipeArea({ ...props, partKey: useId(props.id as string | undefined, 'base-ui') })
} as unknown as React.ForwardRefExoticComponent<
  Omit<DrawerSwipeArea.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DrawerSwipeAreaProps extends BaseUIComponentProps<'div', DrawerSwipeAreaState> {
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
}

export interface DrawerSwipeAreaState {
  /**
   * Whether the drawer is currently open.
   */
  open: boolean
  /**
   * Whether the swipe area is currently being swiped.
   */
  swiping: boolean
  /**
   * The swipe direction that opens the drawer.
   */
  swipeDirection: SwipeDirection
  /**
   * Whether the swipe area is disabled.
   */
  disabled: boolean
}

export namespace DrawerSwipeArea {
  export type Props = DrawerSwipeAreaProps
  export type State = DrawerSwipeAreaState
}
