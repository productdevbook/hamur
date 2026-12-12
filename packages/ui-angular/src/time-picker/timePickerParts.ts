import type { TimePickerOptionView } from '@hamur/ui-dom/time-picker-primitive'
import type { PartHooks } from '../internals/primitive'
import { injectPicker } from '../date-picker/pickerParts'

interface Owner {
  [member: string]: any
}

/** A part of the List or the Columns: the Root of the time picker it is placed in. */
export const injectTimePickerPart = (_owner?: object): PartHooks => ({ root: injectPicker() })

/** An option: keyed by its value, so the listbox finds its tab stop. */
export function injectTimePickerOption(owner: Owner): PartHooks {
  return {
    root: injectPicker(),
    props: () => {
      const option = owner.option() as TimePickerOptionView | undefined
      return { key: option?.key, option }
    },
  }
}
