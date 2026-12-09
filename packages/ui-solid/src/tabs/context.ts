import { createPartContext } from '../internals/context'

const list = createPartContext<object>(
  'Base UI: TabsListContext is missing. TabsList parts must be placed within <Tabs.List>.',
)

/** Provided by a Tabs.List: a Tab and the Indicator require it. */
export const TabsListContextProvider = list.Context
export const useTabsListContext = list.use
