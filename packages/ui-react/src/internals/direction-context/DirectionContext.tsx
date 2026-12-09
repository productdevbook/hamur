'use client'
import * as React from 'react'
import { directionProviderPrimitive, resolveDirection } from '@hamur/ui-core/direction'
import type { TextDirection } from '@hamur/ui-core/direction'
import { detachedInstance, instanceContext, memo, useSelect } from '../primitive'

export type { TextDirection }

export type DirectionContext = {
  direction: TextDirection
}

/** The instance of the nearest DirectionProvider, `null` without one. */
export const DirectionContext = instanceContext(directionProviderPrimitive)

// Read when no provider is above: never written, so it holds the descriptor's default.
const fallback = memo(detachedInstance)
const selectDirection = (_: unknown, options: DirectionContext) => options.direction

/** The nearest DirectionProvider's direction, `undefined` without one (Scheduler's locale). */
export function useDirectionContext(): DirectionContext | undefined {
  const instance = React.useContext(DirectionContext)
  const direction = useSelect(instance ?? fallback(directionProviderPrimitive), selectDirection)
  return instance ? { direction } : undefined
}

export const useDirection = (): TextDirection => resolveDirection(useDirectionContext()?.direction)
