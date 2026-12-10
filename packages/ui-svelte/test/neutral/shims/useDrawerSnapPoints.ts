import { getComputedStyle } from '@floating-ui/utils/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { resolveActiveSnapPoint, resolveSnapPoints } from '@hamur/ui-core'
import { useDialogRootContext } from '../../../src/dialog/context'
import { useDrawerRootContext } from '../../../src/drawer/context'

/**
 * The snap points as `useDrawerSnapPoints` of the Svelte drawer resolves them, for a test-file
 * component. The real one sets up effects (a `ResizeObserver` on the viewport), which a component
 * that runs again on every render cannot own; this one measures when it runs, and a render reads
 * the store and the root context, so it runs again when they change.
 */
export function useDrawerSnapPoints() {
  const store = useDialogRootContext()
  const root = useDrawerRootContext()
  const viewportElement = store.read('viewportElement') as HTMLElement | null

  const html = ownerDocument(viewportElement).documentElement
  const viewportHeight = viewportElement ? viewportElement.offsetHeight : html.clientHeight
  const fontSize = parseFloat(getComputedStyle(html).fontSize)
  const rootFontSize = Number.isFinite(fontSize) ? fontSize : 16

  const resolvedSnapPoints = resolveSnapPoints(
    root.snapPoints,
    viewportHeight,
    root.popupHeight,
    rootFontSize,
  )
  const resolvedActiveSnapPoint = resolveActiveSnapPoint(
    root.activeSnapPoint,
    resolvedSnapPoints,
    viewportHeight,
    root.popupHeight,
    rootFontSize,
  )

  return {
    snapPoints: root.snapPoints,
    activeSnapPoint: root.activeSnapPoint,
    setActiveSnapPoint: root.setActiveSnapPoint,
    popupHeight: root.popupHeight,
    viewportHeight,
    resolvedSnapPoints,
    activeSnapPointOffset: resolvedActiveSnapPoint?.offset ?? null,
  }
}
