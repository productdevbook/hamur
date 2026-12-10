import * as React from 'react'
import { getComputedStyle } from '@floating-ui/utils/dom'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { resolveActiveSnapPoint, resolveSnapPoints } from '@hamur/ui-core'
import type { ResolvedDrawerSnapPoint } from '@hamur/ui-core'
import { useDialogRootContext } from './DialogRootContext'
import { useDrawerRootContext } from './DrawerRootContext'

export { closestSnapPointIndex, getSnapPointSwipeMovement } from '@hamur/ui-core'

/**
 * Upstream's `useDrawerSnapPoints`, as a hook of the neutral layer: the adapter's own is a
 * composable that registers its effects in `setup`, which a hook called while rendering cannot do.
 */
export function useDrawerSnapPoints() {
  const store = useDialogRootContext()!
  const { snapPoints, activeSnapPoint, setActiveSnapPoint, popupHeight } = useDrawerRootContext()!
  const viewportElement = store.useState('viewportElement')

  const [viewportHeight, setViewportHeight] = React.useState(0)
  const [rootFontSize, setRootFontSize] = React.useState(16)

  React.useLayoutEffect(() => {
    const measure = () => {
      const doc = ownerDocument(viewportElement)
      const html = doc.documentElement
      setViewportHeight(viewportElement ? viewportElement.offsetHeight : html.clientHeight)
      const fontSize = parseFloat(getComputedStyle(html).fontSize)
      if (Number.isFinite(fontSize)) {
        setRootFontSize(fontSize)
      }
    }
    measure()
    if (!viewportElement || typeof ResizeObserver !== 'function') {
      return undefined
    }
    const resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(viewportElement)
    return () => resizeObserver.disconnect()
  }, [viewportElement])

  const resolvedSnapPoints = React.useMemo<ResolvedDrawerSnapPoint[]>(
    () => resolveSnapPoints(snapPoints, viewportHeight, popupHeight, rootFontSize),
    [popupHeight, rootFontSize, snapPoints, viewportHeight],
  )

  const resolvedActiveSnapPoint = React.useMemo(
    () =>
      resolveActiveSnapPoint(
        activeSnapPoint,
        resolvedSnapPoints,
        viewportHeight,
        popupHeight,
        rootFontSize,
      ),
    [activeSnapPoint, popupHeight, resolvedSnapPoints, rootFontSize, viewportHeight],
  )

  return {
    snapPoints,
    activeSnapPoint,
    setActiveSnapPoint,
    popupHeight,
    viewportHeight,
    resolvedSnapPoints,
    activeSnapPointOffset: resolvedActiveSnapPoint?.offset ?? null,
  }
}
