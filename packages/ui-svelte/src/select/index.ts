import { enableActions } from '@hamur/ui-core/action'

enableActions()

export * as Select from './parts/index.parts'
export type {
  SelectRootProps,
  SelectRootActions,
  SelectLabelProps,
  SelectTriggerProps,
  SelectTriggerState,
  SelectValueProps,
  SelectValueState,
  SelectIconProps,
  SelectIconState,
  SelectPortalProps,
  SelectBackdropProps,
  SelectBackdropState,
  SelectPositionerProps,
  SelectPositionerState,
  SelectPopupProps,
  SelectPopupState,
  SelectListProps,
  SelectItemProps,
  SelectItemState,
  SelectItemIndicatorProps,
  SelectItemIndicatorState,
  SelectItemTextProps,
  SelectArrowProps,
  SelectArrowState,
  SelectScrollArrowProps,
  SelectScrollArrowState,
  SelectGroupProps,
  SelectGroupLabelProps,
  SelectSeparatorProps,
  SelectSeparatorState,
  SelectChangeEventDetails,
  SelectOpenChangeEventDetails,
} from './types'
export { useSelectRootContext } from './rootContext'
export const SelectSeparatorDataAttributes = { orientation: 'data-orientation' } as const
