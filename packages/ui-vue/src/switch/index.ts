import { switchPrimitive, switchTags } from '@hamur/ui-dom/switch'
import { createParts } from '../primitive'
import { formControl } from '../primitive-form'

const parts = createParts(switchPrimitive, switchTags, formControl)

export const Switch = { Root: parts.Root, Thumb: parts.Thumb }
