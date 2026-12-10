import { inject } from 'vue'
import type { InjectionKey } from 'vue'
import type { ColorPickerModel } from '@hamur/ui-core'
import type { ColorPickerActions } from '@hamur/ui-dom'

/** What the components placed within a `ColorPicker.Root` (the swatches) read from it. */
export interface ColorPickerRootContextValue {
  readonly model: ColorPickerModel
  readonly actions: ColorPickerActions
}

export const ColorPickerRootKey: InjectionKey<ColorPickerRootContextValue> =
  Symbol('ColorPickerRoot')

export function useColorPickerRootContext(optional?: false): ColorPickerRootContextValue
export function useColorPickerRootContext(optional: true): ColorPickerRootContextValue | undefined
export function useColorPickerRootContext(optional?: boolean) {
  const context = inject(ColorPickerRootKey, undefined)
  if (context === undefined && !optional) {
    throw new Error(
      'Base UI: ColorPickerRootContext is missing. ColorPicker parts must be placed within <ColorPicker.Root>.',
    )
  }
  return context
}
