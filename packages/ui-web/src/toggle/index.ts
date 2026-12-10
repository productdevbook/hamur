import { error } from '@hamur/ui-utils/error'
import { isToggleGroupValueInitialized } from '@hamur/ui-core/toggle-group'
import { NO_TOGGLE_PARENT, togglePrimitive, toggleTags } from '@hamur/ui-core/toggle'
import type { ToggleParentApi } from '@hamur/ui-core/toggle'
import { followInstance, instanceOf, keyOf } from '../internals/composite'
import { defineParts } from '../internals/primitive'

export const ToggleDataAttributes = {
  /** Present when the toggle button is pressed. */
  pressed: 'data-pressed',
  /** Present when the toggle is disabled. */
  disabled: 'data-disabled',
} as const

const parts = defineParts(togglePrimitive, toggleTags, {
  parts: {
    root: {
      // The enclosing ToggleGroup's instance, whose roving focus (or its Toolbar's) the toggle joins.
      bind(_, instance, { host }) {
        const api = instance.api as ToggleParentApi
        let warned = false
        const run = () => {
          const group = instanceOf(host, 'toggle-group')
          api.setGroup(group)
          api.setParent({
            ...NO_TOGGLE_PARENT,
            composite: Boolean(group ?? instanceOf(host, 'toolbar')),
            id: keyOf(host),
          })
          const groupOptions = group?.options as { value?: unknown[]; defaultValue?: unknown[] }
          if (
            process.env.NODE_ENV !== 'production' &&
            group &&
            !warned &&
            (instance.options as { value?: string }).value === undefined &&
            isToggleGroupValueInitialized(groupOptions.value, groupOptions.defaultValue)
          ) {
            warned = true
            error(
              'A `<Toggle>` component rendered in a `<ToggleGroup>` has no explicit `value` prop.',
              'This will cause issues between the Toggle Group and Toggle values.',
              'Provide the `<Toggle>` with a `value` prop matching the `<ToggleGroup>` values prop type.',
            )
          }
        }
        run()
        const stops = [
          followInstance(host, 'toggle-group', run),
          followInstance(host, 'toolbar', run),
        ]
        return () => {
          for (const stop of stops) stop()
        }
      },
    },
  },
})

/** A two-state button that can be on or off: `<hamur-toggle>` around your `<button>`. */
export const Toggle = parts.Root
