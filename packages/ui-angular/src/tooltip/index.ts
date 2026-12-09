import {
  TooltipArrow,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipRoot,
  TooltipTrigger,
  TooltipViewport,
} from './parts'
import { TooltipProvider } from './provider'

export {
  TooltipArrow,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipRoot,
  TooltipTrigger,
  TooltipViewport,
} from './parts'
export { TooltipProvider } from './provider'
export { TooltipHandle, createTooltipHandle } from '@hamur/ui-dom/tooltip'
export type {
  TooltipArrowState,
  TooltipPopupState,
  TooltipPositionerState,
  TooltipTriggerState,
  TooltipViewportState,
} from './parts'
export type {
  TooltipChangeEventDetails,
  TooltipOpenChangeEvent,
  TooltipRootActions,
  TooltipStore,
} from './types'
export type { TooltipProviderDefaultInputs } from './tooltipParts'

/** Every Tooltip part, for a component's `imports`. */
export const Tooltip = [
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
  TooltipPortal,
  TooltipPositioner,
  TooltipPopup,
  TooltipArrow,
  TooltipViewport,
] as const
export { provideDefaultInputs } from '../internals/defaultInputs'
