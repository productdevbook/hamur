import { ReactStore } from '@hamur/ui-utils/store'
import { EMPTY_OBJECT, NOOP } from '@hamur/ui-utils/empty'
import {
  filterDropdownSelectors,
  type FilterDropdownState,
} from '@hamur/ui-dom/popups/filterDropdown'

export type State = FilterDropdownState

export const selectors = filterDropdownSelectors

export class FilterDropdownStore extends ReactStore<Readonly<State>, object, typeof selectors> {
  constructor() {
    super({ visibleItemIds: null, registeredItemCount: 0 }, EMPTY_OBJECT, selectors)
  }
}

/**
 * Stand-in for an item whose owning dropdown is absent, such as a filterable submenu's trigger
 * inside a plain parent menu. Nothing registers and every item stays visible.
 */
export const DETACHED_OWNER = {
  registerItem: () => NOOP,
  store: new FilterDropdownStore(),
}
