import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  SignaturePadFieldLink,
  getSignaturePadValue,
  signaturePadPrimitive,
} from '@hamur/ui-dom/signature-pad'
import {
  useFieldContext,
  useFormContext,
  useIdScope,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'
import { detachedInstance, provideInstance, useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>

/** The Root's own parts are inside a Root: `outside` is the option of a part rendered without one. */
export const useSignaturePadRootOptions = (_uid: string) => () => ({ outside: false })

/** The Root is its Field's control: the link registers the strokes and follows each commit. */
export function useSignaturePadRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const link = new SignaturePadFieldLink(instance)
  const value = useView(instance, (view) => getSignaturePadValue(view.state, view.options))
  const revision = useView(instance, (view) => view.state.revision)
  const input = $derived({
    id: `base-ui-${uid}`,
    field,
    form,
    labelable,
    scope: undefined,
  })
  if (instance.host.env === 'server') link.write(untrack(() => input))
  else {
    $effect.pre(() => link.write(input))
    $effect(() => {
      void [value.value, revision.value, options(), labelable.labelId]
      // The label registers in the same flush: the link reads its id through a write first.
      untrack(() => (link.write(input), link.sync(input)))
    })
  }
  return restProps
}

let outside: AnyInstance | undefined

/** A part outside a Root renders on an instance of its own: no state, and it warns. */
export function useSignaturePadOutside() {
  if (useInstance('signature-pad')) return
  if (!outside) {
    outside = detachedInstance(signaturePadPrimitive) as AnyInstance
    outside.update({ outside: true } as never)
  }
  provideInstance(outside)
}

export function useSignaturePadPart(slotProps: () => Props, rest: () => Props) {
  useSignaturePadOutside()
  return { slot: slotProps, rest }
}
