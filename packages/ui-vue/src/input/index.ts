import { inputPrimitive, inputTags } from '@hamur/ui-core/input'
import { createParts } from '../primitive'
import { nativeFormControl } from '../primitive-form'

const parts = createParts(inputPrimitive, inputTags, nativeFormControl)

/** A native input element that automatically works with Field. Renders an `<input>` element. */
export const Input = parts.Root
