import { onMounted } from 'vue'
import { NO_TOGGLE_PARENT } from '@hamur/ui-core/toggle'
import type { ToggleParentApi } from '@hamur/ui-core/toggle'
import { toggleGroupPrimitive } from '@hamur/ui-dom/toggle-group'
import { error } from '@hamur/ui-utils/error'
import { useCompositeRootContext } from '../composite'
import { useBaseUiId } from '../internals'
import { focusinAsFocus, injectInstance } from '../primitive'
import type { RootCapability } from '../primitive'
import { useToggleGroupContext } from '../toggle-group/context'

/**
 * The enclosing ToggleGroup's instance is linked (`setGroup`), whose roving focus, or its
 * Toolbar's, the toggle joins.
 */
export const toggleParent: RootCapability = {
  props: {},
  setup(instance, props, attrs) {
    const groupInstance = injectInstance(toggleGroupPrimitive)
    const group = useToggleGroupContext()
    const root = useCompositeRootContext()
    const id = useBaseUiId().value
    if (process.env.NODE_ENV !== 'production' && group) {
      onMounted(() => {
        if (props.value === undefined && group.isValueInitialized) {
          error(
            'A `<Toggle>` component rendered in a `<ToggleGroup>` has no explicit `value` prop.',
            'This will cause issues between the Toggle Group and Toggle values.',
            'Provide the `<Toggle>` with a `value` prop matching the `<ToggleGroup>` values prop type.',
          )
        }
      })
    }
    return {
      attrs(rest) {
        const api = instance.api as ToggleParentApi
        api.setGroup(groupInstance ?? undefined)
        api.setParent({ ...NO_TOGGLE_PARENT, composite: root !== undefined, id })
        return focusinAsFocus(attrs, rest)
      },
      after: () => [],
    }
  },
}
