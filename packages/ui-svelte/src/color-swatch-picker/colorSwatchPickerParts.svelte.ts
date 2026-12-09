import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { ColorSwatchPickerFieldLink } from '@hamur/ui-dom/color-swatch-picker'
import { useDirection } from '../internals/direction.svelte'
import { resolveFormatLocale } from '../internals/formatLocale'
import {
  useFieldContext,
  useFieldsetContext,
  useFormContext,
  useIdScope,
  useIsHydrating,
  useLabelableContext,
} from '../internals/internals.svelte'
import { useView } from '../internals/primitive-form.svelte'
import { useColorPickerBinding } from '../color-picker/colorPickerParts.svelte'

type Props = Record<string | symbol, any>

/**
 * The Root's internal options: the direction, the locale the names are formatted in (a fixed one
 * until hydrated, so the hydration renders what the server did) and the enclosing
 * `ColorPicker.Root`'s model and actions.
 */
export function useColorSwatchPickerRootOptions(uid: string, authored: () => Props) {
  useIdScope(uid)
  const hydrating = useIsHydrating(uid)
  const direction = useDirection()
  const picker = useColorPickerBinding()
  return () => ({
    direction: direction.value,
    formatLocale: resolveFormatLocale(authored().locale, hydrating.value),
    picker: picker?.model,
    pickerActions: picker?.actions,
  })
}

/** The group is its Field's control outside a `ColorPicker.Root`: the link registers it once the DOM follows its value. */
export function useColorSwatchPickerRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const inPicker = untrack(() => options().picker !== undefined)
  if (!inPicker) {
    const link = new ColorSwatchPickerFieldLink(instance)
    const value = useView(instance, (view) => view.state.value)
    const input = $derived({
      id: restProps().id ?? `base-ui-${uid}`,
      field,
      form,
      labelable,
      scope: undefined,
      legendId: fieldset?.legendId,
    })
    if (instance.host.env === 'server') link.write(untrack(() => input))
    else {
      $effect.pre(() => link.write(input))
      $effect(() => {
        void [value.value, options().disabled]
        link.sync(input)
      })
    }
  }
  return () => {
    const { inputRef: _inputRef, ...rest } = restProps()
    return rest
  }
}

/** An item is named by the author's `aria-label` or `aria-labelledby` when it has one, and is a `<button>` when `nativeButton`. */
export function useColorSwatchPickerItem(slotProps: () => Props, restProps: () => Props) {
  return {
    slot: () => ({
      ...slotProps(),
      'aria-label': restProps()['aria-label'],
      'aria-labelledby': restProps()['aria-labelledby'],
    }),
    rest: restProps,
    get tag() {
      return slotProps().nativeButton ? 'button' : 'span'
    },
  }
}
