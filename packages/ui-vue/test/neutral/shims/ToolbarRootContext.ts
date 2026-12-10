import { defineComponent, provide } from 'vue'
import type { PropType } from 'vue'
import { toolbarPrimitive } from '@hamur/ui-dom/toolbar'
import { instanceKey, usePrimitive } from '../../../src/primitive'
import { ToolbarRootKey, useToolbarRootContext as useContext } from '../../../src/toolbar'
import type { ToolbarRootContextValue } from '../../../src/toolbar'

/**
 * The upstream Toolbar tests wrap a part in the context provider with a hand-built value: an
 * instance holding it, and the key Menu, Select and ToggleGroup read.
 */
export const ToolbarRootContext = {
  Provider: defineComponent({
    name: 'TestToolbarRootContext',
    props: { value: Object as PropType<ToolbarRootContextValue> },
    setup(props, { slots }) {
      const instance = usePrimitive(toolbarPrimitive, () => ({
        disabled: props.value?.disabled ?? false,
        orientation: props.value?.orientation ?? 'horizontal',
      }))
      provide(instanceKey(toolbarPrimitive), instance)
      provide(ToolbarRootKey, {
        get disabled() {
          return props.value?.disabled ?? false
        },
        get orientation() {
          return props.value?.orientation ?? 'horizontal'
        },
      })
      return () => slots.default?.()
    },
  }),
}

/** Upstream's `useToolbarRootContext(optional)`: `undefined` outside a toolbar when optional. */
export function useToolbarRootContext(optional?: boolean) {
  if (optional) {
    try {
      return useContext()
    } catch {
      return undefined
    }
  }
  return useContext()
}
