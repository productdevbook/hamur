import { resolveFormatLocale } from '../internals/formatLocale'
import { useIdScope, useIsHydrating } from '../internals/internals.svelte'
import { useColorPickerBinding } from '../color-picker/colorPickerParts.svelte'

type Props = Record<string | symbol, any>

/** The model of the enclosing `ColorPicker.Root`, and the locale to format with until hydrated. */
export function useColorSwatchRootOptions(uid: string, authored: () => Props) {
  useIdScope(uid)
  const hydrating = useIsHydrating(uid)
  const picker = useColorPickerBinding()
  return () => ({
    picker: picker?.model,
    formatLocale: resolveFormatLocale(authored().locale, hydrating.value),
  })
}
