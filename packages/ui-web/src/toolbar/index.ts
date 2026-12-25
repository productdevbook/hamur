import { toolbarPrimitive, toolbarTags } from '@hamur/ui-dom/toolbar'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import {
  closestDisabled,
  keyOf,
  provideInstance,
  watchClosestDisabled,
  watchRtl,
} from '../internals/composite'
import { defineParts } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'

const GROUP = `${ELEMENT_PREFIX}-toolbar-group`

/** An item's key, and its Toolbar.Group's `disabled`, followed while it changes. */
const item: PartHooks = {
  options: (host) => ({ key: keyOf(host), groupDisabled: closestDisabled(host, GROUP) }),
  bind: (_, __, { host, refresh }) => watchClosestDisabled(host, GROUP, refresh),
}

const parts = defineParts(toolbarPrimitive, toolbarTags, {
  parts: {
    // The ToggleGroups and Toggles inside join its roving focus.
    root: {
      bind(_, instance, { host }) {
        const stop = watchRtl(host, instance.api as ToolbarApi)
        const release = provideInstance(host, instance)
        return () => {
          stop()
          release()
        }
      },
    },
    button: item,
    input: item,
    link: item,
  },
})

/** A container for grouping a set of controls: `<hamur-toolbar>` and its parts. */
export const Toolbar = {
  Root: parts.Root,
  Group: parts.Group,
  Button: parts.Button,
  Link: parts.Link,
  Input: parts.Input,
  Separator: parts.Separator,
}
