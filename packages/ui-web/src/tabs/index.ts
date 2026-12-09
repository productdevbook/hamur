import { tabsPrimitive, tabsTags } from '@hamur/ui-dom/tabs'
import type { TabsApi } from '@hamur/ui-dom/tabs'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { defineParts } from '../internals/primitive'

/** The author's `id` on `element`, else a generated one it is given: tabs and panels name each other. */
function idOf(element: Element | null) {
  if (element && !element.id) element.id = keyOf(element)
  return element?.id
}

const parts = defineParts(tabsPrimitive, tabsTags, {
  parts: {
    root: {
      bind(_, instance, { host }) {
        ;(instance.api as TabsApi).setRtl(isRtl(host))
      },
    },
    // A tab's id is its `<button>`'s.
    tab: { options: (host) => ({ key: keyOf(host), id: idOf(host.firstElementChild) }) },
    panel: { options: (host) => ({ key: keyOf(host), id: idOf(host) }) },
  },
})

/** Tabs and the panels they show: `<hamur-tabs>` and its parts. */
export const Tabs = {
  Root: parts.Root,
  List: parts.List,
  Tab: parts.Tab,
  Indicator: parts.Indicator,
  Panel: parts.Panel,
}
