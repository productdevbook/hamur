import { toggleGroupPrimitive, toggleGroupTags } from '@hamur/ui-dom/toggle-group'
import type { ToggleGroupApi } from '@hamur/ui-core/toggle-group'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import {
  closestDisabled,
  followInstance,
  instanceOf,
  provideInstance,
  watchClosestDisabled,
} from '../internals/composite'
import { isRtl } from '../internals/field'
import { defineParts } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'

const TOOLBAR_GROUP = `${ELEMENT_PREFIX}-toolbar-group`

const parts = defineParts(toggleGroupPrimitive, toggleGroupTags, {
  parts: {
    root: {
      // Its toggles join the roving focus of the Toolbar it sits in, which disables it with its group.
      bind(_, instance, { host }) {
        const api = instance.api as ToggleGroupApi & { setRtl(rtl: boolean): void }
        let stopToolbar: (() => void) | undefined
        const run = () => {
          stopToolbar?.()
          const toolbar = instanceOf(host, 'toolbar')
          stopToolbar = toolbar?.watch((tracker) => {
            const { disabled } = toolbar.view(tracker).options as { disabled?: boolean }
            api.setToolbar(
              true,
              Boolean(disabled || closestDisabled(host, TOOLBAR_GROUP)),
              (toolbar.api as ToolbarApi).roving,
            )
          })
          if (!toolbar) api.setToolbar(false, false, undefined)
          api.setRtl(isRtl(host))
        }
        run()
        const stops = [
          provideInstance(host, instance),
          followInstance(host, 'toolbar', run),
          watchClosestDisabled(host, TOOLBAR_GROUP, run),
        ]
        return () => {
          stopToolbar?.()
          for (const stop of stops) stop()
        }
      },
    },
  },
})

/** A shared state for a series of toggle buttons: `<hamur-toggle-group>` around `<hamur-toggle>`s. */
export const ToggleGroup = parts.Root
