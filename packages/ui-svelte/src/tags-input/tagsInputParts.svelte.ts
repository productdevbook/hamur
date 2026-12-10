import { flushSync, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { TagsInputFieldLink } from '@hamur/ui-dom/tags-input'
import type { TagsInputApi } from '@hamur/ui-dom/tags-input'
import { useDirection } from '../internals/direction.svelte'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'
import {
  attachTagRoot,
  clearTagContext,
  useTagListTag,
} from '../internals/tag-list/tagParts.svelte'

type Props = Record<string | symbol, any>

/** The Root's `flush` (an edit's start focuses its input at once) and the text direction. */
export function useTagsInputRootOptions(_uid: string) {
  const direction = useDirection()
  return () => ({ flush: (fn: () => void) => flushSync(fn), direction: direction.value })
}

/** The Root is its Field's control: the link registers the value, and the list follows the tags' order. */
export function useTagsInputRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  clearTagContext()
  attachTagRoot(instance, false)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const link = new TagsInputFieldLink(instance)
  const value = useView(instance, (view) => view.state.value)
  const input = $derived({
    id: labelable.controlId ?? `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, options()]
      untrack(() => (instance.api as unknown as TagsInputApi).runtime.controller.list.syncOrder())
      link.sync(input)
    })
  }
  return restProps
}

export const useTagsInputTag = useTagListTag({ disabled: false, removable: true } as const)

/** The List's names go to the slot (the development check reads them) and stay on the element. */
export function useTagsInputList(slotProps: () => Props, rest: () => Props) {
  return {
    slot: () => ({
      ...slotProps(),
      'aria-label': rest()['aria-label'],
      'aria-labelledby': rest()['aria-labelledby'],
    }),
    rest,
  }
}
