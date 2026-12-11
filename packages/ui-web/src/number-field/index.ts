import {
  isNumberFieldScrubCursorShown,
  numberFieldPrimitive,
  numberFieldTags,
} from '@hamur/ui-dom/number-field'
import type { NumberFieldView } from '@hamur/ui-dom/number-field'
import { defineControl } from '../internals/form'
import { authorNamed } from '../internals/labels'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { textControl } from '../internals/text'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

const parts = defineControl(numberFieldPrimitive, numberFieldTags, {
  parts: {
    increment: authorNamed,
    decrement: authorNamed,
    control: {
      bind(element, instance, part) {
        const input = element as HTMLInputElement
        // Written by property once, the value no longer follows the `value` attribute the part
        // writes, which would move the caret of a focused input to its start.
        const shown = input.value
        input.value = shown
        return textControl.bind!(element, instance, part)
      },
    },
    scrubAreaCursor: {
      bind(element, instance) {
        const area =
          element.parentElement?.closest(`${ELEMENT_PREFIX}-number-field-scrub-area`) ?? null
        return instance.watch((tracker) => {
          const shown = isNumberFieldScrubCursorShown(
            instance.view(tracker).state as NumberFieldView,
            area,
          )
          element.toggleAttribute('hidden', !shown)
        })
      },
    },
  },
})

/** A numeric input with increment and decrement buttons and a scrub area: `<hamur-number-field>`. */
export const NumberField: {
  Root: typeof parts.Root
  Group: typeof parts.Group
  Input: typeof parts.Control
  Increment: typeof parts.Increment
  Decrement: typeof parts.Decrement
  ScrubArea: typeof parts.ScrubArea
  ScrubAreaCursor: typeof parts.ScrubAreaCursor
} = {
  Root: parts.Root,
  Group: parts.Group,
  Input: parts.Control,
  Increment: parts.Increment,
  Decrement: parts.Decrement,
  ScrubArea: parts.ScrubArea,
  ScrubAreaCursor: parts.ScrubAreaCursor,
}
