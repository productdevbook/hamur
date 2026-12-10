import { radioPrimitive, radioTags } from '@hamur/ui-dom/radio'
import type { FieldRootState, RadioState } from '@hamur/ui-core'
import type { TransitionStatus } from '../internals'
import { createParts } from '../primitive'
import { radioParent } from './radioParent'

export interface RadioRootState extends FieldRootState, RadioState {}

export interface RadioIndicatorState extends RadioRootState {
  transitionStatus: TransitionStatus
}

const parts = createParts(radioPrimitive, radioTags, radioParent)

/**
 * Represents the radio button itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 */
const RadioRoot = parts.Root

/**
 * Indicates whether the radio button is selected.
 * Renders a `<span>` element.
 */
const RadioIndicator = parts.Indicator

export const Radio = { Root: RadioRoot, Indicator: RadioIndicator }
