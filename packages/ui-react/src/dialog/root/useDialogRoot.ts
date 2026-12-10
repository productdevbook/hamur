'use client'
import { connectNestedDialogs } from '@hamur/ui-dom/dialog'
import type { DialogStore } from '@hamur/ui-dom/dialog'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'

/** The nesting of a dialog store with its parent's context, as the root's runtime connects it. */
export function DialogInteractions({
  store,
  parentContext,
  isDrawer,
}: {
  store: DialogStore
  parentContext: Parameters<typeof connectNestedDialogs>[1]
  isDrawer: boolean
}) {
  useIsoLayoutEffect(
    () => connectNestedDialogs(store, parentContext, isDrawer),
    [store, parentContext, isDrawer],
  )
  return null
}
