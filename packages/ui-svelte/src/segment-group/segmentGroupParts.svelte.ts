import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { provideUnlabeledControlContext } from '../internals/internals.svelte'
import { provideInstance, useInstance } from '../internals/primitive.svelte'
import { useRadioGroup } from '../radio-group/radioGroupParts.svelte'
import { useRadioParent } from '../radio/radioParent.svelte'

type Props = Record<string | symbol, any>

const missingRoot = () =>
  new Error(
    'Base UI: SegmentGroupRootContext is missing. SegmentGroup parts must be placed within ' +
      '<SegmentGroup.Root>.',
  )

/** Callbacks are not readable from the options: the Root says whether it has a change handler. */
export const useSegmentGroupFlags = (_uid: string, authored: () => Props) => () => ({
  hasValueChangeHandler: authored().onValueChange !== undefined,
})

/**
 * A RadioGroup's Root whose Items find it as their group, and whose subtree takes no control id
 * or label from a Field: the group is the Field's control, not each Item.
 */
export function useSegmentGroup(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const rest = useRadioGroup(instance, uid, options, restProps)
  provideInstance(instance, 'radio-group')
  provideUnlabeledControlContext()
  return rest
}

export function useSegmentGroupItem(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
  inputRef: () => any,
) {
  if (!useInstance('segment-group')) throw missingRoot()
  return useRadioParent(instance, uid, options, restProps, inputRef)
}
