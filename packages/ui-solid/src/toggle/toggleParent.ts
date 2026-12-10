/**
 * Solid's `toggleParent` capability (rule 6): the enclosing ToggleGroup's instance is linked
 * (`setGroup`), whose roving focus, or its Toolbar's, the toggle joins.
 */
import { createEffect, createRenderEffect, untrack, useContext } from 'solid-js'
import { error } from '@hamur/ui-utils/error'
import { NO_TOGGLE_PARENT } from '@hamur/ui-core/toggle'
import type { ToggleParentApi } from '@hamur/ui-core/toggle'
import { toggleGroupPrimitive } from '@hamur/ui-dom/toggle-group'
import { useCompositeRootContext } from '../internals/composite'
import { useBaseUiId } from '../internals/ids'
import { instanceContext, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

export const toggleParent: RootCapability = (instance, options, props) => {
  const group = useContext(instanceContext(toggleGroupPrimitive))
  const composite = useCompositeRootContext() !== null
  const id = useBaseUiId()
  const api = instance.api as ToggleParentApi
  const link = () => {
    api.setGroup(group ?? undefined)
    api.setParent({ ...NO_TOGGLE_PARENT, composite, id: id() })
  }
  untrack(link)
  createRenderEffect(id, link, { defer: true })

  if (group && process.env.NODE_ENV !== 'production') {
    const hasValue = useSelect(
      group,
      (_, groupOptions) =>
        groupOptions.value !== undefined || groupOptions.defaultValue !== undefined,
    )
    createEffect(
      () => ({ value: options.value, initialized: hasValue() }),
      ({ value, initialized }) => {
        if (value === undefined && initialized) {
          error(
            'A `<Toggle>` component rendered in a `<ToggleGroup>` has no explicit `value` prop.',
            'This will cause issues between the Toggle Group and Toggle values.',
            'Provide the `<Toggle>` with a `value` prop matching the `<ToggleGroup>` values prop type.',
          )
        }
      },
    )
  }
  return { props }
}
