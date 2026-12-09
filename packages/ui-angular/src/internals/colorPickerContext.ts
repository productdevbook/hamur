import { inject, InjectionToken } from '@angular/core'
import type { Signal } from '@angular/core'
import type { ColorPickerModel } from '@hamur/ui-core'
import type { ColorPickerActions } from '@hamur/ui-dom'

/** What the color picker shares with the parts that compose other components. */
export interface ColorPickerRootContext {
  model: Signal<ColorPickerModel>
  /** The Root's `disabled` or its Field's, read without making the picker's instance. */
  disabled: Signal<boolean>
  actions: ColorPickerActions
}

export const COLOR_PICKER = new InjectionToken<ColorPickerRootContext>('BaseUiColorPicker')

export function injectColorPickerRootContext(): ColorPickerRootContext
export function injectColorPickerRootContext(optional: true): ColorPickerRootContext | null
export function injectColorPickerRootContext(optional = false) {
  const context = inject(COLOR_PICKER, { optional: true })
  if (context === null && !optional) {
    throw new Error(
      'Base UI: ColorPickerRootContext is missing. ColorPicker parts must be placed within <ColorPicker.Root>.',
    )
  }
  return context
}
