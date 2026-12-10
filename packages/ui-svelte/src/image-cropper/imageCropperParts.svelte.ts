import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { ImageCropperFieldLink, getImageCropperValueKey } from '@hamur/ui-dom/image-cropper'
import { resolveFormatLocale } from '../internals/formatLocale'
import {
  useBaseUiId,
  useFieldContext,
  useFormContext,
  useIdScope,
  useIsHydrating,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'

type Props = Record<string | symbol, any>

/** Numbers are formatted with a fixed locale until the hydration is done, so the markup matches the server's. */
export function useImageCropperRootOptions(uid: string, authored: () => Props) {
  useIdScope(uid)
  const hydrating = useIsHydrating(uid)
  return () => ({ formatLocale: resolveFormatLocale(authored().locale, hydrating.value) })
}

/** The Root is its Field's control: the link registers the crop and follows each commit. */
export function useImageCropperRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const id = useBaseUiId(() => options().id)
  const link = new ImageCropperFieldLink(instance)
  const value = useView(instance, (view) => getImageCropperValueKey(view.state, view.options))
  const input = $derived({ id: id.value, field, form, labelable, scope: undefined })
  if (instance.host.env === 'server') link.write(untrack(() => input) as never)
  else {
    $effect.pre(() => link.write(input as never))
    $effect(() => {
      void [value.value, options(), labelable.labelId, labelable.messageIds]
      // The label registers in the same flush: the link reads its id through a write first.
      untrack(() => link.commit(input as never, options() as never))
    })
  }
  return () => {
    const { inputRef: _inputRef, ...rest } = restProps()
    return rest
  }
}
