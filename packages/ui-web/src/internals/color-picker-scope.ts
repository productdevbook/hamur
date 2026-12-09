import type { ColorPickerModel } from '@hamur/ui-core'
import { contextOf, followContext } from './form'
import type { Provided } from './form'
import { parentOf } from './primitive'

/** What a `<hamur-color-picker>` provides to the parts inside it, across the portal of its popup. */
export const PICKER_SCOPE = 'color-picker-scope'

export interface PickerScope {
  readonly model: ColorPickerModel
  readonly actions: unknown
}

/** The picker around `host`, its popup's moved portal included. */
export function pickerScope(host: Element): Provided | undefined {
  for (let node = parentOf(host); node; node = parentOf(node)) {
    const found = contextOf(node, PICKER_SCOPE, true)
    if (found) return found
  }
  return undefined
}

/** Calls `listener` when the picker around `host` changes, or once one is provided around it. */
export function followPicker(host: Element, listener: () => void) {
  const found = pickerScope(host)
  return found ? found.subscribe(listener) : followContext(host, PICKER_SCOPE, listener)
}
