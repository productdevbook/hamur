import type { ContextMenuRootContextValue } from '@hamur/ui-dom/popups/contextMenu'
import {
  MenuArrow,
  MenuBackdrop,
  MenuCheckboxItem,
  MenuCheckboxItemIndicator,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuSeparator,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
} from '../menu'
import { ContextMenuRoot, ContextMenuTrigger } from './parts'

export type { ContextMenuRootContextValue }
export { ContextMenuRoot, ContextMenuTrigger } from './parts'
export type { ContextMenuTriggerState } from './parts'
export type { ContextMenuOpenChangeEvent, ContextMenuStore } from './types'
// The menu parts of the array are exported from this entry point too: an ahead-of-time compiler
// imports each directive of `imports: [ContextMenu]` from the module the array came from, and
// leaves the component uncompiled when one of them is not exported there (BN-269).
export {
  MenuArrow,
  MenuBackdrop,
  MenuCheckboxItem,
  MenuCheckboxItemIndicator,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuSeparator,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
}

/** Every part of the context menu, for `imports: [ContextMenu]`. The other parts are the Menu ones. */
export const ContextMenu = [
  ContextMenuRoot,
  ContextMenuTrigger,
  MenuBackdrop,
  MenuPortal,
  MenuPositioner,
  MenuPopup,
  MenuArrow,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuCheckboxItem,
  MenuCheckboxItemIndicator,
  MenuLinkItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuSubmenuRoot,
  MenuSubmenuTrigger,
  MenuSeparator,
] as const
export { provideDefaultInputs } from '../internals/defaultInputs'
