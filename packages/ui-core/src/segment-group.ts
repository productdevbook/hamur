import type { ChangeEventDetails, REASONS } from './events'
import type { Props, StateAttributesMapping } from './props'
import { radioStateAttributes } from './radio'
import { radioGroupStateAttributes } from './radio-group'
import { getIndicatorRenderState } from './tabs'
import type { IndicatorRenderState, TabIndicatorGeometry } from './tabs'

export type SegmentGroupOrientation = 'horizontal' | 'vertical'

export type SegmentGroupChangeEventReason = typeof REASONS.none

export type SegmentGroupChangeEventDetails = ChangeEventDetails<SegmentGroupChangeEventReason>

export type SegmentIndicatorActivationDirection = 'left' | 'right' | 'up' | 'down' | 'none'

export type SegmentIndicatorMeasureCause = 'value' | 'resize'

export type SegmentIndicatorTransition = 'move' | 'resize'

export interface SegmentIndicatorState {
  value: unknown
  orientation: SegmentGroupOrientation
  activationDirection: SegmentIndicatorActivationDirection
  resizing: boolean
}

export const SEGMENT_INDICATOR_CSS_VARS = {
  left: '--active-segment-left',
  right: '--active-segment-right',
  top: '--active-segment-top',
  bottom: '--active-segment-bottom',
  width: '--active-segment-width',
  height: '--active-segment-height',
} as const

export function getSegmentIndicatorRenderState(
  geometry: TabIndicatorGeometry | null,
): IndicatorRenderState {
  return getIndicatorRenderState(geometry, SEGMENT_INDICATOR_CSS_VARS)
}

export function getSegmentIndicatorTransition(
  previousValue: unknown,
  nextValue: unknown,
  cause: SegmentIndicatorMeasureCause,
): SegmentIndicatorTransition {
  if (
    cause === 'value' &&
    previousValue != null &&
    nextValue != null &&
    !Object.is(previousValue, nextValue)
  ) {
    return 'move'
  }
  return 'resize'
}

export function getSegmentGroupRootProps(options: { orientation: SegmentGroupOrientation }): Props {
  return { 'aria-orientation': options.orientation }
}

function orientationAttribute(orientation: SegmentGroupOrientation): Record<string, string> {
  return { 'data-orientation': orientation }
}

export const segmentGroupStateAttributes = {
  ...radioGroupStateAttributes,
  value: () => null,
  orientation: orientationAttribute,
}

export const segmentItemStateAttributes = {
  ...radioStateAttributes,
  orientation: orientationAttribute,
}

export const segmentIndicatorStateAttributes: StateAttributesMapping<SegmentIndicatorState> = {
  value: () => null,
  orientation: orientationAttribute,
  activationDirection: (direction) => ({ 'data-activation-direction': direction }),
  resizing: (resizing) => (resizing ? { 'data-resizing': '' } : null),
}
