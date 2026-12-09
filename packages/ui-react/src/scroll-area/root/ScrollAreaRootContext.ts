'use client'
import { scrollAreaPrimitive } from '@hamur/ui-dom/scroll-area'
import { instanceContext } from '../../internals/primitive'

/** The root's instance, which upstream's re-render test reads as the root's context. */
export const ScrollAreaRootContext = instanceContext(scrollAreaPrimitive)
