/**
 * Svelte's `toggleParent` capability (01 · The primitive, rule 6): the enclosing ToggleGroup's
 * instance is linked (`setGroup`), whose roving focus the toggle joins (a group in a Toolbar gives
 * the Toolbar's); the composite root only tells `pressable` it sits in one.
 */
import { untrack } from 'svelte'
import { error } from '@hamur/ui-utils/error'
import { NO_TOGGLE_PARENT } from '@hamur/ui-core/toggle'
import type { ToggleParentApi } from '@hamur/ui-core/toggle'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useCompositeRootContext } from '../internals/composite.svelte'
import { isDevelopment } from '../internals/dev'
import { useBaseUiId, useIdScope } from '../internals/internals.svelte'
import { normalizeProps, useInstance, useSelect } from '../internals/primitive.svelte'

export function useToggleParent(
  instance: AnyInstance,
  uid: string,
  options: () => Record<string, any>,
  restProps: () => Record<string | symbol, any>,
) {
  useIdScope(uid)
  const group = useInstance('toggle-group') ?? undefined
  const composite = useCompositeRootContext()
  const id = useBaseUiId()
  const { setParent, setGroup } = instance.api as ToggleParentApi
  const write = () => {
    const next = { ...NO_TOGGLE_PARENT, composite: composite !== undefined, id: id.value }
    untrack(() => {
      setGroup(group)
      setParent(next)
    })
  }
  write()
  $effect.pre(write)

  if (group && isDevelopment()) {
    const initialized = useSelect(
      group,
      (_, groupOptions) =>
        groupOptions.value !== undefined || groupOptions.defaultValue !== undefined,
    )
    $effect(() => {
      if (options().value === undefined && initialized.value) {
        error(
          'A `<Toggle>` component rendered in a `<ToggleGroup>` has no explicit `value` prop.',
          'This will cause issues between the Toggle Group and Toggle values.',
          'Provide the `<Toggle>` with a `value` prop matching the `<ToggleGroup>` values prop type.',
        )
      }
    })
  }

  return () => normalizeProps(restProps())
}
