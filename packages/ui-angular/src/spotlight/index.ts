import { ComboboxSeparator as SpotlightSeparator } from '../combobox/ComboboxSeparator'
import { SpotlightCollection } from './SpotlightCollection'
import {
  SpotlightEmpty,
  SpotlightGroup,
  SpotlightGroupLabel,
  SpotlightInput,
  SpotlightItem,
  SpotlightList,
  SpotlightStatus,
} from './list'
import {
  SpotlightBackdrop,
  SpotlightClose,
  SpotlightDescription,
  SpotlightPopup,
  SpotlightPortal,
  SpotlightRoot,
  SpotlightTitle,
  SpotlightTrigger,
  SpotlightViewport,
} from './parts'

export {
  SpotlightBackdrop,
  SpotlightClose,
  SpotlightCollection,
  SpotlightDescription,
  SpotlightEmpty,
  SpotlightGroup,
  SpotlightGroupLabel,
  SpotlightInput,
  SpotlightItem,
  SpotlightList,
  SpotlightPopup,
  SpotlightPortal,
  SpotlightRoot,
  SpotlightSeparator,
  SpotlightStatus,
  SpotlightTitle,
  SpotlightTrigger,
  SpotlightViewport,
}
export { SpotlightHandle, createSpotlightHandle } from '@hamur/ui-dom/spotlight'
export type {
  SpotlightBackdropState,
  SpotlightCloseState,
  SpotlightDescriptionState,
  SpotlightPopupState,
  SpotlightPortalState,
  SpotlightTitleState,
  SpotlightTriggerState,
  SpotlightViewportState,
} from './parts'
export type {
  SpotlightEmptyState,
  SpotlightGroupLabelState,
  SpotlightGroupState,
  SpotlightInputState,
  SpotlightItemState,
  SpotlightListState,
  SpotlightStatusState,
} from './list'
export type { ComboboxCollectionContext as SpotlightCollectionContext } from '../combobox/ComboboxCollection'
export type { ComboboxSeparatorState as SpotlightSeparatorState } from '../combobox/ComboboxSeparator'
export type {
  SpotlightChangeEventDetails,
  SpotlightOpenChangeEvent,
  SpotlightRootActions,
  SpotlightStore,
} from './types'

/** The parts of a command palette: a modal dialog that holds a search input and an inline list of commands. */
export const Spotlight = [
  SpotlightRoot,
  SpotlightTrigger,
  SpotlightPortal,
  SpotlightBackdrop,
  SpotlightViewport,
  SpotlightPopup,
  SpotlightTitle,
  SpotlightDescription,
  SpotlightClose,
  SpotlightInput,
  SpotlightList,
  SpotlightGroup,
  SpotlightGroupLabel,
  SpotlightCollection,
  SpotlightItem,
  SpotlightSeparator,
  SpotlightEmpty,
  SpotlightStatus,
] as const
