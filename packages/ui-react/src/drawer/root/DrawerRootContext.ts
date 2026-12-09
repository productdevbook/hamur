'use client'
import * as React from 'react'
import type { DrawerSnapPoint, SwipeDirection } from '@hamur/ui-core'
import { drawerContext, drawerPrimitive, nearestDrawer } from '@hamur/ui-dom/drawer'
import type { DrawerContext } from '@hamur/ui-dom/drawer'
import { detachedInstance, instanceContext, memo, useSelect } from '../../internals/primitive'

export type { DrawerSnapPoint }
export type DrawerSwipeDirection = SwipeDirection
export type DrawerRootContext = DrawerContext
export type DrawerNestedSwipeProgressStore = DrawerContext['nestedSwipeProgressStore']

const fallback = memo(detachedInstance)
const rendered = (state: Record<string, unknown>) =>
  [
    typeof state.snapPoint,
    state.snapPoint,
    state.popupHeight,
    state.frontmostHeight,
    state.hasNestedDrawer,
    state.nestedSwiping,
  ].join('|')

/** The root's context as the parts and the nested drawers read it (upstream's `DrawerRootContext`). */
export function useDrawerRootContext(optional?: false): DrawerRootContext
export function useDrawerRootContext(optional: true): DrawerRootContext | undefined
export function useDrawerRootContext(optional?: boolean) {
  const instance = nearestDrawer(React.useContext(instanceContext(drawerPrimitive)))
  useSelect(instance ?? fallback(drawerPrimitive), rendered)
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: DrawerRootContext is missing. Drawer parts must be placed within <Drawer.Root>.',
    )
  }
  return drawerContext(instance)
}
