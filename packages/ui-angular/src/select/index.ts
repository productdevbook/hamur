import {
  SelectArrow,
  SelectBackdrop,
  SelectGroup,
  SelectGroupLabel,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectRoot,
  SelectScrollDownArrow,
  SelectScrollUpArrow,
  SelectTrigger,
  SelectValue,
} from './parts'
import { SelectSeparator } from './SelectSeparator'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

export {
  SelectArrow,
  SelectBackdrop,
  SelectGroup,
  SelectGroupLabel,
  SelectIcon,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectLabel,
  SelectList,
  SelectPopup,
  SelectPortal,
  SelectPositioner,
  SelectRoot,
  SelectScrollDownArrow,
  SelectScrollUpArrow,
  SelectTrigger,
  SelectValue,
} from './parts'
export type {
  SelectArrowState,
  SelectBackdropState,
  SelectGroupLabelState,
  SelectGroupState,
  SelectIconState,
  SelectItemIndicatorState,
  SelectItemState,
  SelectItemTextState,
  SelectListState,
  SelectPopupState,
  SelectPortalState,
  SelectPositionerState,
  SelectScrollUpArrowState,
  SelectScrollUpArrowState as SelectScrollArrowState,
  SelectTriggerState,
  SelectValueState,
} from './parts'
export type {
  SelectChangeEventDetails,
  SelectItemHighlightedEvent,
  SelectItems,
  SelectOpenChangeEvent,
  SelectOpenChangeEventDetails,
  SelectRootActions,
  SelectStore,
  SelectValueChangeEvent,
} from './types'

export { SelectSeparator }
export type { SelectSeparatorState } from './SelectSeparator'

/** Every part of the select, for `imports: [Select]`. */
export const Select = [
  SelectRoot,
  SelectLabel,
  SelectTrigger,
  SelectValue,
  SelectIcon,
  SelectPortal,
  SelectBackdrop,
  SelectPositioner,
  SelectPopup,
  SelectList,
  SelectItem,
  SelectItemIndicator,
  SelectItemText,
  SelectArrow,
  SelectScrollUpArrow,
  SelectScrollDownArrow,
  SelectGroup,
  SelectGroupLabel,
  SelectSeparator,
] as const
export { provideDefaultInputs } from '../internals/defaultInputs'
