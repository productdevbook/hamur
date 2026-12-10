'use client'
import * as React from 'react'
import { closestSnapPointIndex, getSnapPointSwipeMovement } from '@hamur/ui-core'
import type { ResolvedDrawerSnapPoint } from '@hamur/ui-core'
import { drawerPrimitive, nearestDrawer } from '@hamur/ui-dom/drawer'
import { instanceContext, useSelect } from '../../internals/primitive'
import { useDrawerRootContext } from './DrawerRootContext'

export { closestSnapPointIndex, getSnapPointSwipeMovement }
export type { ResolvedDrawerSnapPoint }

const resolvedOf = (state: { resolvedSnapPoints: ResolvedDrawerSnapPoint[] }) =>
  state.resolvedSnapPoints
const offsetOf = (state: { snapPointOffset: number | null }) => state.snapPointOffset

/** The root's snap points resolved against the viewport and the popup. */
export function useDrawerSnapPoints() {
  const context = useDrawerRootContext()
  const instance = nearestDrawer(React.useContext(instanceContext(drawerPrimitive)))!
  const resolvedSnapPoints = useSelect(instance, resolvedOf)
  const activeSnapPointOffset = useSelect(instance, offsetOf)
  return {
    snapPoints: context.snapPoints,
    activeSnapPoint: context.activeSnapPoint,
    setActiveSnapPoint: context.setActiveSnapPoint,
    popupHeight: context.popupHeight,
    resolvedSnapPoints,
    activeSnapPointOffset,
  }
}
