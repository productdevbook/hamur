import { useContext } from 'solid-js'
import type { ResolvedDrawerSnapPoint } from '@hamur/ui-core'
import { drawerPrimitive, nearestDrawer } from '@hamur/ui-dom/drawer'
import { instanceContext, useSelect } from '../../../src/internals/primitive'
import { useDrawerRootContext } from './DrawerRootContext'

const resolvedOf = (state: { resolvedSnapPoints: ResolvedDrawerSnapPoint[] }) =>
  state.resolvedSnapPoints
const offsetOf = (state: { snapPointOffset: number | null }) => state.snapPointOffset

/** The root's snap points resolved against the viewport and the popup. */
export function useDrawerSnapPoints() {
  const context = useDrawerRootContext()
  const instance = nearestDrawer(useContext(instanceContext(drawerPrimitive)))!
  const resolvedSnapPoints = useSelect(instance, resolvedOf)
  const activeSnapPointOffset = useSelect(instance, offsetOf)
  return {
    snapPoints: context.snapPoints,
    activeSnapPoint: context.activeSnapPoint,
    setActiveSnapPoint: context.setActiveSnapPoint,
    popupHeight: context.popupHeight,
    resolvedSnapPoints: resolvedSnapPoints(),
    activeSnapPointOffset: activeSnapPointOffset(),
  }
}
