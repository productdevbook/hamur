'use client'
/**
 * React's `toggleParent` capability (rule 6): the enclosing ToggleGroup's instance is linked
 * (`setGroup`), whose roving focus, or its Toolbar's, the toggle joins.
 */
import * as React from 'react'
import { error } from '@hamur/ui-utils/error'
import { NO_TOGGLE_PARENT } from '@hamur/ui-core/toggle'
import type { ToggleParentApi } from '@hamur/ui-core/toggle'
import { toggleGroupPrimitive } from '@hamur/ui-dom/toggle-group'
import { useCompositeRootContext } from '../internals/composite/root/CompositeRootContext'
import { holdWrites, instanceContext, rootId } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

export const toggleParent: RootCapability = (instance, options, props) => {
  const group = React.useContext(instanceContext(toggleGroupPrimitive))
  const composite = useCompositeRootContext(true)
  holdWrites(instance, () => {
    const api = instance.api as ToggleParentApi
    api.setGroup(group ?? undefined)
    api.setParent({
      ...NO_TOGGLE_PARENT,
      composite: composite !== undefined,
      id: `base-ui-${rootId(instance)}`,
    })
  })
  return {
    props,
    commit() {
      if (process.env.NODE_ENV === 'production' || !group || options.value !== undefined) return
      const { value, defaultValue } = group.options as { value?: unknown; defaultValue?: unknown }
      if (value === undefined && defaultValue === undefined) return
      error(
        'A `<Toggle>` component rendered in a `<ToggleGroup>` has no explicit `value` prop.',
        'This will cause issues between the Toggle Group and Toggle values.',
        'Provide the `<Toggle>` with a `value` prop matching the `<ToggleGroup>` values prop type.',
      )
    },
    deps: [group, options.value],
  }
}
