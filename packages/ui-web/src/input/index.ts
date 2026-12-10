import { inputPrimitive, inputTags } from '@hamur/ui-core/input'
import { defineControl } from '../internals/form'

/** A native input that works with Field: `<hamur-input>` around your `<input>`. */
export const Input = defineControl(inputPrimitive, inputTags).Root
